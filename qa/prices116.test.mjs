/* 116: more barcodes with a fresh price, and sooner.
 *  - prices tied to a barcode by the product's own name (assets/gr-link-v116, src/worker/namelink.js): daily files first, a match at scan time for a barcode no file knows;
 *  - "not this one", on the device (?no=) and, from three households, for everyone;
 *  - quick=1 never waits for the paid web search;
 *  - the product screen asks for the price together with the food and says "looking" until somebody has looked. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read, loadWorker, makeEnv, withNetwork, compare, peek, json, fakeD1, signedRemote, fakeOpenPrices } from './helpers.mjs';

const DIR = 'assets/gr-link-v116/', file = f => JSON.parse(read(DIR + f)), N = f => `n-${String(f).padStart(2, '0')}.json`, shard = c => N(Number(c.padStart(14, '0').slice(-6)) % 64);
const offline = { FOODSCAN_PRICE_DATA_URL: 'off', FS_SHOP_LIVE: '0' }, built = file('b-index.json').snapshot;
const all = Object.assign({}, ...Array.from({ length: 64 }, (_, i) => file(N(i)).items));
/* the bundled prices carry the date of their snapshot; the clock of these tests stands on the day after it, so they stay true next month */
const DAY = Date.parse(built + 'T09:00:00Z') + 864e5, RealDate = Date;
const onDay = async fn => { globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(DAY); } static now() { return DAY; } }; try { return await fn(); } finally { globalThis.Date = RealDate; } };
const sure = Object.entries(all).filter(([, x]) => x.g === 's' && x.p.length >= 3), code13 = c => c.replace(/^0+(?=\d{13}$)/, '');
const SURE = sure.find(([c, x]) => /^052/.test(c) && /ΦΑΓΕ|ΔΕΛΤΑ|ΜΕΒΓΑΛ|MISKO|ΟΛΥΜΠΟΣ/.test(x.n)) || sure[0];

test('the server runs exactly the linker of the daily job', () => {
  assert.match(execFileSync(process.execPath, [path.join(ROOT, 'tools/namelink-worker.mjs'), '--check'], { encoding: 'utf8' }), /^OK/);
});
test('the bundled files are complete, dated and small enough for one scan', () => {
  const names = fs.readdirSync(path.join(ROOT, DIR)); assert.equal(names.length, 193); for (const f of names) { assert.ok(fs.statSync(path.join(ROOT, DIR, f)).size < 250000, f); const d = file(f); assert.equal(d.v, 116); assert.match(d.snapshot, /^\d{4}-\d{2}-\d{2}$/); }
  assert.ok(sure.length > 300, 'sure links: ' + sure.length); for (const [c, x] of Object.entries(all)) { assert.match(c, /^\d{14}$/); if (x.g === 's') { assert.match(x.i, /^[0-9a-f]{32}$/); assert.ok(x.p.every(p => p[1] > 0 && p[2] <= built)); } else assert.ok(x.k.length >= 1 && x.k.length <= 4 && x.k.every(k => k[6] > 0), c); }
  const pairs = JSON.parse(read('price-refresh/refresh/data/name-links-rejected.json')).pairs; for (const p of pairs) assert.notEqual(all[p.ean.padStart(14, '0')]?.i, p.pk_id, 'a refused pair came back: ' + p.ean);
});
test('a barcode tied by name shows that product\'s own dated chain prices, names it, and they can be the cheapest', () => onDay(async () => {
  const [c, x] = SURE, r = (await compare(code13(c), { market: 'GR', env: makeEnv(offline) })).body;
  assert.equal(r.named?.id, x.i, JSON.stringify(r.named)); assert.equal(r.named.name, x.n); const own = r.offers.filter(o => o.match === 'auto-name'); assert.ok(own.length >= 3); assert.ok(own.every(o => o.source && o.date && x.p.some(p => p[1] === o.price && p[2] === o.date)), 'copied, never computed');
  assert.ok(r.summary.currentOffers >= 3); assert.equal(r.candidates.length, 0); assert.match(r.limitations.join(' '), /name match/);
  const list = (await peek([code13(c)], { market: 'GR', env: makeEnv(offline) })).body.items[0]; assert.equal(list.best?.price, r.summary.lowestCurrentPrice, 'a list shows the same price');
}));
test('"not this one" takes the price and the question away for this shopper, in lists too', () => onDay(async () => {
  const [c, x] = SURE, code = code13(c), worker = await loadWorker(), env = makeEnv(offline), get = u => withNetwork([], async () => (await worker.fetch(new Request('https://food-scan.test' + u, { headers: { 'CF-Connecting-IP': '198.51.100.9' } }), env, { waitUntil() {} })).json());
  const r = await get(`/api/prices/compare?barcode=${code}&market=GR&fresh=1&no=${x.i}`); assert.equal(r.named, null); assert.ok(!r.offers.some(o => o.match === 'auto-name')); assert.ok(!r.candidates.some(k => k.id === x.i));
  const l = await get(`/api/prices/peek?codes=${code}&market=GR&no=${code}`); assert.ok(!l.items[0].best, 'not in the list either');
}));
test('three households that say "not this one" switch the link off for everyone; two do not', () => onDay(async () => {
  const db = fakeD1('prices_db.sql'), env = makeEnv({ ...offline, FOODSCAN_PRICES_DB: db }), worker = await loadWorker(), [c, x] = SURE, code = code13(c);
  const no = ip => withNetwork([], async () => { const r = await worker.fetch(new Request('https://food-scan.test/api/prices/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://food-scan.test', 'CF-Connecting-IP': ip }, body: JSON.stringify({ barcode: code, pk: x.i, vote: -1 }) }), env, { waitUntil() {} }); return { s: r.status, b: await r.json() }; });
  for (const ip of ['10.1.1.1', '10.2.1.1']) assert.equal((await no(ip)).s, 200); assert.equal((await compare(code, { market: 'GR', env })).body.named?.id, x.i);
  assert.equal((await no('10.3.1.1')).s, 200); assert.equal((await compare(code, { market: 'GR', env })).body.named, null);
}));
test('a shop that sells this very barcode at a far price refuses the link: the product is asked about, not shown', () => onDay(async () => {
  const src = read('src/worker/prices.js'), body = src.slice(src.indexOf('function fsNamedUse('), src.indexOf('/** Name links that several shoppers refused'));
  const use = new Function('fsPriceMedian', body + 'return fsNamedUse;')(a => a.sort((x, y) => x - y)[a.length >> 1]);
  const named = { id: 'a'.repeat(32), name: 'X', items: [{ id: 'pk:1', price: 2 }, { id: 'pk:2', price: 2.1 }], pack: null, candidates: [{ id: 'a'.repeat(32), name: 'X', likely: true }] }, shop = price => ({ items: [{ id: 'bz:1', price, freshness: 'current' }], providers: { posokanei: {} } });
  const far = shop(6); use(far, 'k', structuredClone(named)); assert.equal(far.named, undefined); assert.equal(far.items.length, 1); assert.equal(far.candidates.length, 1); assert.ok(!far.candidates[0].likely);
  const near = shop(2.2); use(near, 'k', structuredClone(named)); assert.equal(near.named.id, named.id); assert.equal(near.items.length, 3);
  for (const k of ['confirmed', 'community']) { const o = { ...shop(2.2), [k]: {} }; use(o, 'k', structuredClone(named)); assert.equal(o.named, undefined, k + ' wins'); } const linked = { items: [], providers: { posokanei: { linked: true } } }; use(linked, 'k', structuredClone(named)); assert.equal(linked.named, undefined, 'a reviewed link wins');
}));
test('a barcode no file knows is matched at scan time from its Open Food Facts name, and may then be confirmed', () => onDay(async () => {
  const code = '5449000000996'; assert.equal(all[code.padStart(14, '0')], undefined);
  const extra = [[/world\.openfoodfacts\.org/, () => json({ status: 1, code, product: { code, product_name: 'Coca-Cola Original Taste', brands: 'Coca-Cola', quantity: '330 ml', product_quantity: 330, product_quantity_unit: 'ml' } })]];
  const r = (await compare(code, { market: 'GR', env: makeEnv(offline), extra })).body, k = r.candidates[0]; assert.ok(k?.likely, JSON.stringify(r.candidates)); assert.match(k.name, /COCA.COLA/); assert.ok(!/zero|light/i.test(k.name)); assert.ok(k.price > 0.5 && k.price < 2 && k.retailer); assert.equal(r.offers.length, 0, 'its price is not this barcode\'s before the yes');
  const worker = await loadWorker(), yes = await withNetwork(extra, async () => (await worker.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${code}&market=GR&fresh=1&pk=${k.id}`, { headers: { 'CF-Connecting-IP': '198.51.100.21' } }), makeEnv(offline), { waitUntil() {} })).json());
  assert.equal(yes.confirmed?.id, k.id); assert.ok(yes.offers.some(o => o.match === 'user-confirmed'), 'after the yes the chains answer');
}));
test('a newer signed file wins over the bundled one; a nearly empty one never does', () => onDay(async () => {
  const [c, x] = SURE, name = shard(c), mine = file(name), later = new RealDate(DAY).toISOString(), today = later.slice(0, 10), base = 'https://data.test/prices';
  const run = async data => { const s = signedRemote(base, { [name]: data }, { built: later }); return (await compare(code13(c), { market: 'GR', env: makeEnv({ ...s.env, FS_SHOP_LIVE: '0' }), extra: s.handlers, fresh: true })).body; };
  const fresh = structuredClone(mine); fresh.built = later; fresh.items[c].p = fresh.items[c].p.map(p => [p[0], Math.round((p[1] + 0.11) * 100) / 100, today, 0]);
  /* one worker keeps a file for half an hour: each case needs its own copy of the worker */
  const src = path.join(ROOT, '_worker.js'); const once = async data => { const tag = Math.random().toString(36).slice(2), tmp = path.join(ROOT, `_w116-${tag}.mjs`); fs.copyFileSync(src, tmp); try { const w = (await import('file://' + tmp.replace(/\\/g, '/'))).default, s = signedRemote(base, { [name]: data }, { built: later }); return await withNetwork(s.handlers, async () => (await w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${code13(c)}&market=GR&fresh=1`, { headers: { 'CF-Connecting-IP': '198.51.100.30' } }), makeEnv({ ...s.env, FS_SHOP_LIVE: '0' }), { waitUntil() {} })).json()); } finally { fs.rmSync(tmp); } };
  const a = await once(fresh); assert.ok(a.offers.some(o => o.match === 'auto-name' && o.date === today), 'today\'s prices'); const b = await once({ ...fresh, items: {} }); assert.equal(b.named?.id, x.i, 'the bundled copy stays');
}));
test('quick=1 leaves at once while the web search goes on, and the follow-up waits for it', async () => {
  const db = fakeD1('prices_db.sql'), env = makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off', FOODSCAN_PRICES_DB: db, WEBCLAW_API_KEY: 'test-key' }), worker = await loadWorker(), pending = []; let searches = 0;
  const ask = async qs => { const t = Date.now(), r = await worker.fetch(new Request('https://quick116.test/api/prices/compare?barcode=5201360521210&market=GR' + qs, { headers: { 'CF-Connecting-IP': '198.51.100.9' } }), env, { waitUntil: p => pending.push(p) }); return { body: await r.json(), ms: Date.now() - t }; };
  await withNetwork([...fakeOpenPrices([]).handlers, [/webclaw/, async () => { searches++; await new Promise(r => setTimeout(r, 1800)); return json({ results: [] }); }], [/./, async () => new Response('no', { status: 404 })]], async () => {
    const first = await ask('&quick=1'); assert.ok(first.ms < 1300, 'answered in ' + first.ms + ' ms'); assert.equal(searches, 1, 'the search was started'); assert.equal(first.body.providers.webSearch.reason, 'pending');
    const then = await ask('&deep=1'); assert.ok(then.ms > 300, 'the follow-up waited for it: ' + then.ms); assert.notEqual(then.body.providers.webSearch.reason, 'pending'); await Promise.allSettled(pending);
  });
});
test('the product screen asks for the price with the food, says it is looking, and only then that there is none', () => {
  const p = read('assets/fs-product-v119.js'); assert.ok(p.indexOf('? priceOf(code) : null') > 0 && p.indexOf('? priceOf(code) : null') < p.indexOf('await first(code)'), 'before the food is known'); assert.ok(!/requestIdleCallback/.test(p), 'not put off to an idle moment');
  assert.match(p, /own && st\.asking \? html`<span class="n-price__w">/); assert.match(p, /st\.asking = !!\(r\.webPending \|\| r\.livePending\)/);
  for (const w of ['Looking for the price…', 'Price of: {n}', 'Not this one', 'Is it this one?', 'Yes, this one', 'No']) assert.match(read('assets/fs-words-v119.mjs'), new RegExp(`["']${w.replace(/[?{}]/g, '\\$&')}["']: \\[`), w);
});
test('the device keeps a refusal, sends it, and a later yes removes it', async () => {
  const store = new Map(), ls = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size; } };
  const keep = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
  try { const c = await import('../prices/price-client-v83.mjs?t116'), id = 'b'.repeat(32), code = '5201004023360'; c.setRefused(code, id); assert.equal(c.refusedFor(code), id); const asked = []; await withNetwork([[/compare/, u => { asked.push(u); return json({}, 500); }], [/openfoodfacts/, () => json({ items: [] })]], () => c.getPrices(code, { market: 'GR' })); assert.ok(asked[0].includes('&no=' + id), asked[0]);
    c.setConfirmed(code, { id, name: 'x' }); assert.equal(c.refusedFor(code), ''); assert.equal(c.confirmedFor(code).id, id); } finally { if (keep) Object.defineProperty(globalThis, 'localStorage', keep); else delete globalThis.localStorage; }
});
test('the daily job rebuilds the files, and keeps the previous ones when it cannot', () => {
  const j = read('price-refresh/refresh/scripts/refresh-prices.mjs'); assert.match(j, /build-name-index\.mjs/); assert.match(j, /keepNames\('no observatory snapshot'\)/); assert.match(read('.github/workflows/refresh-prices.yml'), /namelink\.test\.mjs/);
});
