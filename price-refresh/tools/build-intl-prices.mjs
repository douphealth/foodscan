#!/usr/bin/env node
/** Daily international price shards (out/intl/<cc>/00..63.json), signed alongside the rest of prices-data.
 *
 *  Sources (evidence-only, native currency only — NEVER converted):
 *    1. Posokanei Eurozone markets (CY, BE, PT, ES, BG, IT, FR, DE): native EUR observations already inside work/pk.json,
 *       linked to barcodes via reviewed/exact links (out/seeds/posokanei-latest.json) and sure name links (out/n-*.json).
 *       Non-EUR countries inside Posokanei (RO, PL) are skipped because Posokanei converts their prices into EUR.
 *    2. Croatia Konzum mandated daily price lists (https://www.konzum.hr/cjenici, NN 132/2026 art. 5):
 *       official daily CSVs with exact EAN barcodes and EUR retail prices across a sample of stores (modal price + range).
 *       Carries forward prev/intl/hr if Konzum is unreachable.
 *
 *  Usage:
 *    node tools/build-intl-prices.mjs --out out/intl [--pk work/pk.json] [--seeds out/seeds] [--links-dir out] [--prev prev/intl] [--no-hr]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { unshard } from './lib/shard-seeds.mjs';

export const INTL_SHARDS = 64;
export const shardOf = key14 => String(Number(key14.slice(-6)) % INTL_SHARDS).padStart(2, '0');
export const key14 = c => String(c || '').replace(/\D/g, '').padStart(14, '0');
const validEan = s => /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(s) && !/^0+$/.test(s);
const round2 = n => Math.round(n * 100) / 100;
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'chain';
const UA = 'FoodScanRefresh/116 (+https://food-scan.gearuptofit.com/how/; daily mandated price feeds)';

// Native EUR markets present in posokanei.gov.gr (RO/RON and PL/PLN are excluded because Posokanei converts them to EUR).
export const POSOKANEI_EUR_MARKETS = new Set(['CY', 'BE', 'PT', 'ES', 'BG', 'IT', 'FR', 'DE']);

export function parseDecimal(raw) {
  const s = String(raw || '').trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 10000 ? round2(n) : null;
}

/** Parse one Croatian Konzum NN 132/2026 semicolon CSV into Map<key14, { price, regular, sale }>. */
export function parseKonzumCsv(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.length < 2) return new Map();
  const sep = lines[0].includes(';') ? ';' : ',';
  const cols = lines[0].split(sep).map(h => h.trim().toUpperCase());
  const col = (...names) => cols.findIndex(h => names.some(n => h.includes(n)));
  const iEan = col('EAN BARKOD', 'EAN', 'BARKOD');
  const iPrice = col('MALOPRODAJNA CIJENA');
  const iPromo = col('POSEBAN OBLIK');
  const iBase = col('BAZNA CIJENA', 'SIDRENA');
  const iUnit = col('JEDINICA MJERE');
  if (iEan < 0 || iPrice < 0) return new Map();
  const out = new Map();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]; if (!line) continue;
    const f = line.split(sep);
    const rawEan = String(f[iEan] || '').replace(/\D/g, '');
    if (!validEan(rawEan)) continue;
    const unit = iUnit >= 0 ? String(f[iUnit] || '').trim().toLowerCase() : 'ko';
    // Only packaged per-item prices (ko/kom/l/kg on EAN-barcoded packs; skip weighed loose items where unit=kg/l with no net pack)
    if (unit && !/^(?:ko|kom|komad|pcs|pak)/.test(unit)) continue;
    const retail = parseDecimal(f[iPrice]);
    if (!retail) continue;
    const promoRaw = iPromo >= 0 ? String(f[iPromo] || '').trim() : '';
    const promoNum = parseDecimal(promoRaw);
    const baseNum = iBase >= 0 ? parseDecimal(f[iBase]) : null;
    let price = retail, regular = null, sale = 0;
    if (promoNum && promoNum < retail) { price = promoNum; regular = retail; sale = 1; }
    else if (promoRaw && !/^(?:NE|NO|FALSE|0|-)$/i.test(promoRaw)) { sale = 1; if (baseNum && baseNum > retail) regular = baseNum; }
    out.set(key14(rawEan), { price, regular, sale });
  }
  return out;
}

/** Aggregate multiple Konzum store CSV maps into modal price + min/max range per barcode. */
export function aggregateKonzumStores(storeMaps, date) {
  const byCode = new Map();
  for (const m of storeMaps) {
    for (const [k, v] of m) {
      let a = byCode.get(k); if (!a) { a = []; byCode.set(k, a); }
      a.push(v);
    }
  }
  const products = {};
  for (const [k, list] of byCode) {
    const counts = new Map();
    let minP = Infinity, maxP = 0, anySale = 0, regMax = 0;
    for (const x of list) {
      counts.set(x.price, (counts.get(x.price) || 0) + 1);
      if (x.price < minP) minP = x.price;
      if (x.price > maxP) maxP = x.price;
      if (x.sale) anySale = 1;
      if (x.regular && x.regular > regMax) regMax = x.regular;
    }
    const modal = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const hasSpread = maxP - minP >= 0.01;
    // Row format: [retailerId, retailerLabel, price, date, sale, regularPrice, priceMax, storesN, match]
    const price = hasSpread ? minP : modal;
    const regular = !hasSpread && regMax > price ? regMax : null;
    products[k] = [['konzum', 'Konzum', price, date, anySale, regular, hasSpread ? maxP : null, list.length, 'barcode']];
  }
  return products;
}

/** Build per-country EUR maps from Posokanei non-GR observations + barcode links (Map<pkId, Array<{ean, match}>>). */
export function buildPosokaneiEu(pkProducts, idToBarcodes, snapshot) {
  const byCountry = new Map();
  const minDate = new Date(Date.parse(snapshot + 'T00:00:00Z') - 30 * 86400000).toISOString().slice(0, 10);
  for (const p of pkProducts || []) {
    const links = idToBarcodes.get(p?.id);
    if (!links?.length) continue;
    for (const r of p.retailer_prices || []) {
      const cc = String(r.country || '').toUpperCase();
      if (!POSOKANEI_EUR_MARKETS.has(cc)) continue;
      const price = Number(r.price), date = String(r.last_updated || '').slice(0, 10);
      if (!(price >= 0.01 && price <= 10000) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < minDate) continue;
      const label = String(r.retailer_display_name || r.retailer || '').trim();
      const rId = slug(r.retailer || label);
      if (!label) continue;
      let countryMap = byCountry.get(cc);
      if (!countryMap) { countryMap = {}; byCountry.set(cc, countryMap); }
      for (const { ean, match } of links) {
        const k = key14(ean);
        const list = countryMap[k] || (countryMap[k] = []);
        if (!list.some(x => x[0] === rId)) list.push([rId, label, round2(price), date, r.is_discount === true ? 1 : 0, null, null, null, match]);
      }
    }
  }
  return byCountry;
}

/** Write 64 shards for one country to `<outDir>/<cc>/00..63.json`. */
export function writeCountryShards(outDir, country, { currency, snapshot, built, source, products }) {
  const cc = country.toLowerCase(), dir = path.join(outDir, cc);
  fs.mkdirSync(dir, { recursive: true });
  const buckets = Array.from({ length: INTL_SHARDS }, () => ({}));
  let count = 0;
  for (const [k, rows] of Object.entries(products)) {
    if (!rows?.length) continue;
    buckets[Number(shardOf(k))][k] = rows;
    count++;
  }
  buckets.forEach((b, i) => {
    const file = path.join(dir, String(i).padStart(2, '0') + '.json');
    fs.writeFileSync(file, JSON.stringify({ v: 1, built, snapshot, country, currency, source, products: b }));
  });
  return { country, currency, snapshot, barcodes: count, source: source.id };
}

async function fetchKonzumHr(maxStores = 12) {
  const res = await fetch('https://www.konzum.hr/cjenici', { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('konzum index HTTP ' + res.status);
  const html = await res.text();
  const urls = [...new Set([...html.matchAll(/href="(https:\/\/[^"]+\.CSV)"/gi)].map(m => m[1]))];
  if (!urls.length) throw new Error('konzum: no CSV links found');
  // Extract snapshot date from filename YYYYMMDD-...
  const dm = urls[0].match(/\/(20\d{2})(\d{2})(\d{2})-/);
  const date = dm ? `${dm[1]}-${dm[2]}-${dm[3]}` : new Date().toISOString().slice(0, 10);
  // Evenly sample up to maxStores across the list (mix of Super/Maxi/Mali formats)
  const step = Math.max(1, Math.floor(urls.length / maxStores));
  const picks = [];
  for (let i = 0; i < urls.length && picks.length < maxStores; i += step) picks.push(urls[i]);
  const maps = [];
  for (const u of picks) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
      const m = parseKonzumCsv(await r.text());
      if (m.size > 500) maps.push(m);
    } catch {}
  }
  if (!maps.length) throw new Error('konzum: 0 CSV files fetched');
  return { date, stores: maps.length, products: aggregateKonzumStores(maps, date) };
}

function loadPkLinks(seedsDir, linksDir) {
  const idToBarcodes = new Map();
  const add = (id, ean, match) => {
    if (!id || !ean) return;
    const list = idToBarcodes.get(id) || [];
    if (!list.some(x => x.ean === ean)) { list.push({ ean, match }); idToBarcodes.set(id, list); }
  };
  if (seedsDir && fs.existsSync(path.join(seedsDir, 'posokanei-latest.json'))) {
    const doc = JSON.parse(fs.readFileSync(path.join(seedsDir, 'posokanei-latest.json'), 'utf8'));
    const products = doc.sharded ? unshard(seedsDir, 'posokanei-latest.json').products : (doc.products || {});
    for (const [ean, p] of Object.entries(products)) if (p?.id) add(p.id, ean, p.m === 'a' ? 'auto-exact' : 'reviewed');
  }
  if (linksDir && fs.existsSync(linksDir)) {
    for (const f of fs.readdirSync(linksDir)) {
      if (!/^n-\d\d\.json$/.test(f)) continue;
      const doc = JSON.parse(fs.readFileSync(path.join(linksDir, f), 'utf8'));
      for (const [ean, x] of Object.entries(doc.items || {})) if (x?.g === 's' && x.i) add(x.i, ean, 'auto-name');
    }
  }
  return idToBarcodes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (n, d = null) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
  const flag = n => process.argv.includes('--' + n);
  const out = path.resolve(arg('out', 'out/intl')), prev = arg('prev') ? path.resolve(arg('prev')) : null;
  const pkPath = arg('pk'), seedsDir = arg('seeds'), linksDir = arg('links-dir');
  const built = new Date().toISOString(), summary = {};
  fs.mkdirSync(out, { recursive: true });

  // 1. Posokanei Eurozone markets
  if (pkPath && fs.existsSync(pkPath)) {
    try {
      const buf = fs.readFileSync(pkPath);
      const pk = JSON.parse((buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf).toString('utf8'));
      const snapshot = String(pk.date || '').slice(0, 10) || built.slice(0, 10);
      const idToBarcodes = loadPkLinks(seedsDir, linksDir);
      const byCountry = buildPosokaneiEu(pk.products || [], idToBarcodes, snapshot);
      for (const [cc, products] of byCountry) {
        if (Object.keys(products).length < 5) continue;
        summary[cc] = writeCountryShards(out, cc, {
          currency: 'EUR', snapshot, built, products,
          source: { id: 'posokanei-eu', label: 'Παρατηρητήριο Τιμών · EU chains', kind: 'official', url: 'https://posokanei.gov.gr/', license: 'Public-sector data (Law 4727/2020); native EUR observations' },
        });
      }
      console.error('[intl] posokanei EU:', Object.entries(summary).map(([c, s]) => `${c}:${s.barcodes}`).join(', ') || 'none');
    } catch (e) { console.error('[intl] posokanei EU skipped:', String(e.message || e)); }
  }

  // 2. Croatia Konzum mandated daily CSVs (NN 132/2026)
  if (!flag('no-hr')) {
    try {
      const hr = await fetchKonzumHr(Number(arg('hr-stores', 12)));
      summary.HR = writeCountryShards(out, 'HR', {
        currency: 'EUR', snapshot: hr.date, built, products: hr.products,
        source: { id: 'hr-konzum', label: 'Konzum cjenici (konzum.hr)', kind: 'licensed', url: 'https://www.konzum.hr/cjenici', license: 'Pravilnik o načinu objave cjenika proizvoda, NN 132/2026 (art. 5)' },
      });
      console.error(`[intl] HR Konzum: ${summary.HR.barcodes} barcodes from ${hr.stores} stores (${hr.date})`);
    } catch (e) {
      console.error('[intl] HR Konzum failed:', String(e.message || e));
      if (prev && fs.existsSync(path.join(prev, 'hr'))) {
        fs.cpSync(path.join(prev, 'hr'), path.join(out, 'hr'), { recursive: true });
        summary.HR = { country: 'HR', carried: true };
        console.error('[intl] HR Konzum carried forward from prev');
      }
    }
  }

  // Carry forward any previous country folder that wasn't rebuilt today
  if (prev && fs.existsSync(prev)) {
    for (const d of fs.readdirSync(prev)) {
      if (!/^[a-z]{2}$/.test(d)) continue;
      if (!fs.existsSync(path.join(out, d))) {
        fs.cpSync(path.join(prev, d), path.join(out, d), { recursive: true });
        summary[d.toUpperCase()] = { country: d.toUpperCase(), carried: true };
      }
    }
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ v: 1, built, countries: summary }, null, 1));
}
