/* 113: the same app in every country. Search asks for the foods sold there, better choices and the search on the phone exist for 28 countries, list prices for every country with recorded
 * prices, and a pause of the Greek price archive no longer empties or stops the daily prices. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';
import { ROOT, read, json, makeEnv, withNetwork, signedRemote } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB', languages: ['en-GB'], onLine: true }, configurable: true }); globalThis.addEventListener ||= () => {}; globalThis.removeEventListener ||= () => {}; globalThis.dispatchEvent ||= () => true; globalThis.matchMedia ||= () => ({ matches: true, addEventListener() {} }); globalThis.location ||= { hash: '', origin: 'https://x.test', pathname: '/', search: '' };
globalThis.document ||= { documentElement: { dataset: {}, lang: 'en', classList: { toggle() {}, add() {}, remove() {} } }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, activeElement: null, title: '', body: {} };
const imp = f => import(pathToFileURL(path.join(ROOT, f)).href), L = await imp('assets/fs-lands-v119.mjs'), CH = await imp('assets/choices-v119.mjs'), F = await imp('assets/fs-findable-v119.mjs'), R = await imp('assets/better-rules-v119.mjs'), ST = await imp('assets/fs-store-v119.mjs'), NEW = L.MARKETS.slice(7, 28);   // the eleven of 114 are in after11400
let ip = 1; const ean = n => { const d = String(n).padStart(12, '0'), s = [...d].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0); return d + (10 - s % 10) % 10; };   // with its check digit
const hit = (code, country) => ({ code: String(code), product_name: 'Food ' + code, brands: ['X'], categories: ['en:breads'], countries: ['en:' + country], nutriscore_grade: 'b', unique_scans_n: 5 });
/** the search service: local foods for a question with a country, others without one */
async function search(q, { local = 12, count = 40, cf, down = false } = {}) {
  const w = (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + '?s=' + Math.random())).default, asked = [];   // its own copy: a refusal makes the worker wait before it asks again
  const request = new Request('https://food-scan.test/api/search?' + q, { headers: { 'CF-Connecting-IP': '198.51.100.' + (ip++ % 250 + 1) } }); if (cf) Object.defineProperty(request, 'cf', { value: { country: cf } });
  return withNetwork([[/^https:\/\/search\.openfoodfacts\.org\//, u => { const p = new URL(u).searchParams, m = /^(.*?) countries:"en:([a-z-]+)"$/.exec(p.get('q')); asked.push({ q: p.get('q'), page: p.get('page'), langs: p.get('langs') }); if (!m) return down ? json({}, 503) : json({ hits: Array.from({ length: 12 }, (_, i) => hit(ean(300000000000 + i), 'france')), count: 500 }); return json({ hits: Array.from({ length: local }, (_, i) => hit(i ? ean(870000000000 + i) : ean(300000000003), m[2])), count }); }], [/./, () => json({}, 503)]],
    async () => { const r = await w.fetch(request, makeEnv(), { waitUntil() {} }); return { status: r.status, body: await r.json(), asked }; });
}

test('search: the foods sold in the country, with its language, page by page', async () => {
  const a = await search('q=chocolade&country=netherlands'); assert.equal(a.status, 200); assert.equal(a.asked.length, 1, 'enough local foods: one question'); assert.equal(a.asked[0].q, 'chocolade countries:"en:netherlands"'); assert.equal(a.body.country, 'netherlands'); assert.equal(a.body.hasMore, true); assert.ok(a.body.products.every(p => p.countries_tags.includes('en:netherlands')));
  const b = await search('q=chleb&country=poland&page=2'); assert.equal(b.asked[0].page, '2'); assert.match(b.asked[0].langs, /,pl$/); assert.equal(b.body.page, 2); assert.equal((await search('q=brod&country=norway')).asked[0].langs.split(',').includes('nb'), true);
});
test('search: few foods there, then the ones of the world follow, each once; when the second question is refused the first answer stands', async () => {
  const a = await search('q=halloumi&country=cyprus', { local: 3, count: 3 }); assert.equal(a.asked.length, 2); assert.equal(a.asked[1].q, 'halloumi'); assert.equal(a.body.sold, 3); assert.equal(a.body.products.length, 14, 'three of the country, and the eleven that are not among them'); assert.equal(new Set(a.body.products.map(p => p.code)).size, 14); assert.ok(a.body.products.slice(0, 3).every(p => p.countries_tags[0] === 'en:cyprus'));
  const b = await search('q=kefir&country=malta', { local: 2, count: 2, down: true }); assert.equal(b.status, 200); assert.equal(b.body.products.length, 2);
});
test('search: the country of the network when none is sent, "any" for the world, an unknown one or page is refused', async () => {
  assert.equal((await search('q=milk', { cf: 'SE' })).body.country, 'sweden'); const any = await search('q=milk&country=any', { cf: 'SE' }); assert.equal(any.asked[0].q, 'milk'); assert.equal(any.body.country, null);
  assert.equal((await search('q=milk&country=atlantis')).status, 400); assert.equal((await search('q=milk&country=france" OR code:"1')).status, 400); assert.equal((await search('q=milk&country=france&page=99')).status, 400);
});
test('the app sends the country and the page, and hears that there is more', async () => {
  const { e: find } = await imp('assets/chunk-BIWX2LG4-v119.js'), real = globalThis.fetch, asked = []; globalThis.fetch = async u => { asked.push(String(u)); return json({ products: [], hasMore: true, page: 3 }); };
  try { const r = await find('melk', { country: 'netherlands', live: true, page: 3 }); assert.equal(r.hasMore, true); assert.match(asked[0], /[?&]country=netherlands&page=3/); await find('melk', { country: '', live: true }); assert.match(asked[1], /[?&]country=any$/); } finally { globalThis.fetch = real; }
});

test('39 countries have their files: dated, small enough, with photos; the first seven are untouched', () => {
  assert.equal(L.MARKETS.length, 39); assert.deepEqual(L.MARKETS.slice(0, 7), ['greece', 'united-states', 'united-kingdom', 'germany', 'france', 'spain', 'italy']);
  for (const m of L.MARKETS) { const dir = path.join(ROOT, 'assets/choices-' + CH.REVISION, m), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))); assert.equal(index.market, m); assert.match(index.exportedAt, NEW.includes(m) || L.MARKETS.indexOf(m) > 27 ? /^2026-12-28$/ : /^2026-12-(?:08|24)$/); assert.deepEqual(fs.readdirSync(dir).filter(f => f !== 'index.json').map(f => f.slice(0, -5)).sort(), Object.keys(index.groups).sort(), m); if (!NEW.includes(m)) continue;
    let rows = 0, photos = 0, home = 0; for (const g of Object.keys(index.groups)) { const b = fs.readFileSync(path.join(dir, g + '.json')), f = JSON.parse(b); assert.equal(f.rows.length, index.groups[g]); assert.ok(zlib.gzipSync(b).length < 40000, m + ' ' + g); for (const r of f.rows) { rows++; if (r[15]) photos++; if (CH.homeOf(r[0], m) === 1) home++; assert.ok('ABCD'.includes(r[3])); } }
    assert.ok(rows > 1500, `${m} ${rows}`); assert.ok(photos / rows > 0.75, m + ' photos'); assert.ok(home / rows > 0.3, m + ' own barcodes ' + home / rows); const s = fs.readFileSync(path.join(ROOT, `assets/search-${CH.REVISION}/${m}.json`)); assert.ok(JSON.parse(s).rows.length > 4000, m); assert.ok(zlib.gzipSync(s).length < 400000, m); }
});
test('better choices and search answer in every new country, with foods of that country, in its own words', async () => {
  const real = globalThis.fetch; globalThis.fetch = async u => { const f = path.join(ROOT, String(u).split('?')[0]); return fs.existsSync(f) ? new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 }); };
  try { const W = await imp('assets/fs-find-worker-v119.mjs'), cookie = { barcode: '29168484', name: 'Chocolate chip cookie', brand: 'M', basis: 'g', categories: ['en:snacks', 'en:sweet-snacks', 'en:biscuits-and-cakes', 'en:biscuits'], countries: [], grade: 'E', nutrition: { kcal: 494, fat: 24, saturatedFat: 12.5, carbohydrates: 62, sugars: 31, fiber: 2, protein: 6, salt: 0.58 } };
    const milk = { netherlands: 'melk', belgium: 'lait', switzerland: 'Milch', austria: 'Milch', ireland: 'milk', canada: 'lait', australia: 'milk', 'new-zealand': 'milk', poland: 'mleko', portugal: 'leite', brazil: 'leite', mexico: 'leche', norway: 'melk', sweden: 'mjölk', denmark: 'mælk', finland: 'maito', 'czech-republic': 'mléko', romania: 'lapte', hungary: 'tej', croatia: 'mlijeko', india: 'milk' };
    for (const country of NEW) { const r = await W.choices({ base: cookie, country, baseGrade: 'E', watch: [] }); assert.ok(['better', 'small-step'].includes(r.state), country + ' ' + r.state); assert.ok(r.offers.every(o => 'ABCD'.includes(o.grade) && o.tier > 0), country); const s = await W.search({ country, q: milk[country] }); assert.ok(s.total > 40, `${country} ${s.total}`); assert.ok(s.products.slice(0, 5).some(p => p.group === 'milk'), country); }
  } finally { globalThis.fetch = real; }
});
test('one table for the countries: nothing keeps a list of its own; a country without files says so', () => {
  assert.equal(F.findable({ barcode: '8710000000000', scans: 2 }, 'netherlands').tier, 2); assert.equal(F.findable({ barcode: '8710000000000', scans: 1 }, 'netherlands').tier, 0); assert.equal(F.findable({ barcode: '1' }, 'malta'), null); assert.equal(CH.homeOf('5901234123457', 'poland'), 1); assert.equal(CH.homeOf('5901234123457', 'malta'), 0);
  for (const f of ['choices-v119.mjs', 'fs-findable-v119.mjs', 'fs-find-v119.mjs', 'fs-better-v119.js']) assert.doesNotMatch(read('assets/' + f), /'united-kingdom', '|'united-kingdom': \d/, f);
});
test("a shop's own brand is offered where that shop is, also in a second country", () => {
  const sold = (brand, country) => R.soldIn({ brand, countries: ['en:' + country] }, country).ok; assert.equal(sold('Tesco', 'ireland'), true); assert.equal(sold('Tesco', 'germany'), false); assert.equal(sold('Hacendado', 'portugal'), true); assert.equal(sold('Hacendado', 'germany'), false); assert.equal(sold('Great Value', 'canada'), true); assert.equal(sold('Pirkka', 'finland'), true); assert.equal(sold('Pirkka', 'sweden'), false); assert.equal(R.shopOf('Tesco'), 'united-kingdom');
});

test('prices in lists: asked for the country of the visitor, remembered per country, in its own money; none when the country is not known', async () => {
  const B = await imp('assets/fs-better-v119.js'), real = globalThis.fetch, asked = []; globalThis.fetch = async u => { const m = new URL(u, 'https://x.test').searchParams.get('market'); asked.push(m); return json({ items: [{ code: '5449000000996', currency: { SE: 'SEK', US: 'USD' }[m], best: { price: m === 'SE' ? 19.9 : 2.5, retailer: 'Shop ' + m, date: '2026-12-30' } }] }); };
  try { ST.setProfile({ country: 'sweden', avoids: [], diet: 'none' }); const a = await B.peek(['5449000000996']); assert.deepEqual([a['5449000000996'].price, a['5449000000996'].currency], [19.9, 'SEK']); await B.peek(['5449000000996']); assert.deepEqual(asked, ['SE'], 'remembered');
    ST.setProfile({ country: 'united-states', avoids: [], diet: 'none' }); assert.equal((await B.peek(['5449000000996']))['5449000000996'].currency, 'USD'); ST.setProfile({ country: 'any', avoids: [], diet: 'none' }); assert.deepEqual(await B.peek(['5449000000996']), {}); assert.deepEqual(asked, ['SE', 'US']);
    ST.setProfile({ country: 'france', avoids: [], diet: 'none' }); let down = true; globalThis.fetch = async () => json({ items: [down ? { code: '3017620422003', status: 'temporarily_unavailable' } : { code: '3017620422003', currency: 'EUR', best: { price: 4.39, retailer: 'Monoprix', date: '2026-12-14' } }] }); assert.deepEqual(await B.peek(['3017620422003']), {}); down = false; assert.equal((await B.peek(['3017620422003']))['3017620422003'].price, 4.39, 'a source that was busy is asked again'); } finally { globalThis.fetch = real; }
  assert.match(read('assets/fs-list-v119.js'), /money\(sum, cur\)/); assert.match(read('assets/fs-basket-v119.js'), /money\(x\.price\.price, x\.price\.currency\)/); assert.doesNotMatch(read('assets/fs-list-v119.js'), /inGreece/);
});

/* ---- the daily prices ---- */
const D = await imp('price-refresh/refresh/src/snapshot-day.mjs');
test('the archive stopped on 18 November: after 45 days the snapshot that is known is still found, so 3 January 2027 stops nothing', async () => {
  const only = async d => d === '2026-11-18', tried = []; assert.equal(await D.newestSnapshotDay(only, { now: Date.parse('2027-01-10T10:00:00Z') }), null, 'this is what stopped every price'); const p = await D.newestSnapshotDay(async d => { tried.push(d); return only(d); }, { now: Date.parse('2027-02-01T10:00:00Z'), known: '2026-11-18' }); assert.equal(p.day, '2026-11-18'); assert.equal(p.ageDays, 75); assert.equal(p.stale, true); assert.equal(tried.at(-1), '2026-11-18'); assert.equal(await D.newestSnapshotDay(async () => false, { now: Date.parse('2027-02-01T10:00:00Z'), known: '2026-11-18' }), null);
});
test('a seed is judged by its prices, not by its products', () => {
  const seed = (n, priced) => ({ products: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { prices: i < priced ? [{ price: 1 }] : [], chains: i < priced ? { ab: { price: 1 } } : {} }])) }), real = JSON.parse(read('price-refresh/data/seeds/posokanei-latest.json')), empty = structuredClone(real); assert.ok(D.pricedProducts(real) > 1000);
  for (const p of Object.values(empty.products)) for (const k of Object.keys(p)) if (p[k] && typeof p[k] === 'object') p[k] = Array.isArray(p[k]) ? [] : {}; assert.equal(D.pricedProducts(empty), 0, 'what was published from 19 December'); assert.equal(D.fullestSeed([empty, real]), real); assert.equal(D.fullestSeed([null, seed(3, 0), real]), real);
  const src = read('price-refresh/refresh/scripts/refresh-prices.mjs'); assert.match(src, /'--now', pkStale \? pkDate : today/); assert.match(src, /is carried forward/); assert.match(read('price-refresh/tools/build-price-data.mjs'), /PK_DAY/);
});
test('an empty file of the observatory on the server never hides the full one of the release', async () => {
  const p0 = JSON.parse(read('assets/gr-obs-v82/p-0.json')), id = Object.keys(p0.items)[0], shard = String(parseInt(id.slice(0, 6), 16) % 64).padStart(2, '0'), URLX = 'https://data.test/prices', built = new Date().toISOString();
  const ask = async items => { const remote = signedRemote(URLX, { [`o-${shard}.json`]: { v: 82, built, items } }, { built }), w = (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + '?x=' + Math.random())).default; return withNetwork([...remote.handlers, [/./, () => json({}, 404)]], async () => { const r = await w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=5203735000320&market=GR&fresh=1&pk=${id}`, { headers: { 'CF-Connecting-IP': '203.0.113.77' } }), makeEnv(remote.env), { waitUntil() {} }); return (await r.json()).confirmed; }); };
  const a = await ask({}); assert.equal(a.id, id); assert.equal(a.status, 'ok', 'it answered not_found for every food'); assert.ok(a.offers > 0);
});
test('the check after a deployment says which price source has stopped', () => { const v = read('price-refresh/tools/verify-deploy.mjs'); assert.match(v, /ageDays > 7/); assert.match(v, /warning\(s\)/); assert.match(v, /confirmed/); });
test('the builder of the country files is in the repository and names its source', () => { const t = read('tools/build-choices.mjs'); assert.match(t, /openfoodfacts-ds/); assert.match(t, /browsers keep it for a year/); });
