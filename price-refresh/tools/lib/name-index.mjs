/* FoodScan 116 · the day's observatory prices by barcode (n-NN.json) and by name (b-NNN.json, b-index.json). Pure: no I/O.
 *
 *   n-00..63.json  {v:116, built, snapshot, items:{<14-digit barcode>: {g:'s', i, n, q, p} | {k:[...]}}}
 *       g 's'  the observatory product the barcode's own names agree with (refresh/src/namelink.mjs): i its id, n its name, q its pack,
 *              p its dated prices per chain, copied: one small file answers the scan, no second look-up.
 *       k      up to 4 products of the same brand to ask about ("is it this one?"): [id, name, chains, date, similarity, pack, lowest price, its chain, 1 = likely]
 *   b-index.json   the brands, how common each word is, and which company number sells which brand;
 *   b-000..127.json every observatory product of those brands, read once for matching. They serve a barcode FoodScan has never listed
 *                  (Nutella, Coca-Cola with a foreign barcode ...): the scan brings its name, the server finds the product and its prices.
 * A barcode that already has a reviewed, exact or price-anchored link is left alone. */
import { catalogue, companies, link, packRow, nameShard, NAME_SHARDS, BRAND_SHARDS } from '../../refresh/src/namelink.mjs';
import { CHAIN_MAP, quarantineOutliers } from '../../refresh/src/posokanei.mjs';

const key14 = c => String(c).replace(/\D/g, '').padStart(14, '0');
const before = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);
const round2 = n => Math.round(n * 100) / 100;

/** The chain prices of one observatory product, by the rules of the linked prices: at most 30 days before the snapshot, no outlier far below the other chains. */
export function chainRows(p, snapshot, now) {
  const rows = (p.retailer_prices || []).filter(r => r.country === 'GR' && CHAIN_MAP[r.retailer] && r.price >= 0.01 && r.price <= 10000 && /^\d{4}-\d{2}-\d{2}/.test(String(r.last_updated || '')))
    .map(r => ({ retailer_id: CHAIN_MAP[r.retailer][0], price: round2(r.price), observed_at: String(r.last_updated).slice(0, 10), discount_type: r.is_discount === true ? 'SALE' : '' }))
    .filter(r => r.observed_at >= before(snapshot, 30) && r.observed_at <= before(now, -1));
  return quarantineOutliers(rows).keep.map(r => [r.retailer_id, r.price, r.observed_at, r.discount_type ? 1 : 0]);
}
const packOf = p => { const u = String(p.unit || '').toLowerCase(), q = Number(p.unit_quantity); return ['kg', 'l', 'pcs'].includes(u) && q > 0 ? [u, q] : null; };

/** off: [[code, name, brands, quantity, , , , , , generic name]] (tools/extract-off.mjs); shops: {bz, ek, li} seeds ({products}); web: optional {products} from gr-web-v93; linked: barcode -> observatory id. */
export function buildNameIndex({ products, off, shops, web = null, linked, rejected = [], now, snapshot, built }) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(snapshot) && snapshot < now ? snapshot : now;
  const cat = catalogue(products), firms = companies(cat, Object.entries(linked)), raw = new Map(products.map(p => [p.id, p])), rowsOf = new Map();
  const rows = id => { if (!rowsOf.has(id)) rowsOf.set(id, chainRows(raw.get(id), day, now)); return rowsOf.get(id); };
  const have = new Set(Object.keys(linked).map(key14)), no = new Set(rejected.map(r => key14(r.ean) + '|' + r.pk_id));
  const recs = new Map(), rec = c => { const k = key14(c); if (!recs.has(k)) recs.set(k, { code: k, names: [], brand: '', quantity: '', price: null }); return recs.get(k); };
  for (const r of off) { const t = r[1] || r[9]; if (!t && !r[2]) continue; const x = rec(r[0]); if (t) x.names.push({ t, src: 'off' }); x.brand = String(r[2] || ''); x.quantity = String(r[3] || ''); }
  for (const src of ['bz', 'ek', 'li']) for (const [c, p] of Object.entries(shops[src]?.products || {})) { if (!p?.n) continue; const x = rec(c); x.names.push({ t: p.n, src }); if (src === 'bz' && p.p > 0) x.price = { chain: 'bazaar', amount: p.o || p.p }; }
  for (const [c, e] of Object.entries(web?.products || {})) {
    const o = Array.isArray(e?.o) ? e.o.find(x => x?.n) : null;
    if (!o) continue;
    const x = rec(c);
    x.names.push({ t: String(o.n), src: 'web' });
    if (!x.quantity && o.k) x.quantity = String(o.k);
  }
  const n = Array.from({ length: NAME_SHARDS }, () => ({})), stats = { barcodes: 0, sure: 0, likely: 0, asked: 0, products: cat.list.length };
  for (const [code, r] of recs) {
    if (have.has(code) || !r.names.length) continue; stats.barcodes++;
    const x = link(cat, r, firms, { skip: e => no.has(code + '|' + e.id) || !rows(e.id).length }); if (!x.id) continue;
    let item = null;
    if (x.grade === 's') { const p = raw.get(x.id); item = { g: 's', i: x.id, n: x.name.slice(0, 120), q: packOf(p), p: rows(x.id) }; stats.sure++; }
    else if (x.top.length) {
      item = { k: x.top.map((t, i) => { const pr = rows(t.id).slice().sort((a, b) => a[1] - b[1])[0]; return [t.id, t.name.slice(0, 90), new Set(rows(t.id).map(q => q[0])).size, pr[2], Math.round(t.score * 100), packOf(raw.get(t.id)), pr[1], pr[0], !i && x.grade === 'l' && t.id === x.id ? 1 : 0]; }) };
      if (item.k[0][8]) stats.likely++; else stats.asked++;
    }
    if (item) n[Number(code.slice(-6)) % NAME_SHARDS][code] = item;
  }
  const b = Array.from({ length: BRAND_SHARDS }, () => []), keys = new Set(), wordShards = new Map();
  for (const e of cat.list) {
    const pr = rows(e.id); if (!pr.length) continue;
    keys.add(e.key);
    const sh = nameShard(e.key);
    b[sh].push(packRow(e, pr, packOf(raw.get(e.id))));
    for (const w of new Set([...e.ideas, ...e.cat])) {
      if (w.length < 3) continue;
      let m = wordShards.get(w); if (!m) { m = new Map(); wordShards.set(w, m); }
      m.set(sh, (m.get(sh) || 0) + 1);
    }
  }
  // Compact inverted word -> top shard IDs map so /api/prices/search can answer brand-less queries in <= 6 shard reads
  const words = {};
  for (const [w, m] of wordShards) {
    const total = [...m.values()].reduce((a, c) => a + c, 0);
    if (w[0] !== '#' && total < 2) continue;
    words[w] = [...m.entries()].sort((a, c) => c[1] - a[1] || a[0] - c[0]).slice(0, 10).map(x => x[0]);
  }
  const firmOut = {}; for (const [c, m] of firms) firmOut[c] = Object.fromEntries([...m].filter(([k]) => keys.has(k)));
  const head = { v: 116, built, snapshot };
  return { stats, files: {
    'b-index.json': { ...head, n: cat.list.length, keys: [...keys].sort(), df: Object.fromEntries([...cat.df].filter(([, c]) => c >= 4)), firms: firmOut, words },
    ...Object.fromEntries(b.map((items, i) => [`b-${String(i).padStart(3, '0')}.json`, { ...head, items }])),
    ...Object.fromEntries(n.map((items, i) => [`n-${String(i).padStart(2, '0')}.json`, { ...head, items }])) } };
}
