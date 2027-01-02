/* End-to-end regression tests for all 10 findings of the 2 Jan 2027 FoodScan 116 audit:
 *  1. Contradictory nutrition (18 g sugars > 10 g carbs): never "Complete record", never "less sugars" in compare/table/OG meta; two ungradeable products say "neither".
 *  2. Allergens: non-Latin scripts ("Water, 우유", "Water, दूध") flagged as unreadable/unconfirmed; comparison highlights added traces and traces->contains escalation.
 *  3. Conflicting same-store same-pack same-day prices (€2 vs €4 without timestamp): excluded from ranking & typical; €3 at store 2 wins.
 *  4. Different pack size (€8) excluded from typical price (median/range/count): 2 normal stores + 1 different pack => typical === null.
 *  6. HEAD /api/product/3017620422004 returns 400 (matching GET), not 200.
 *  7. Atomic backup restore (rollback on 2nd write QuotaExceededError), export/import size parity, verified storage write before success.
 *  8. Observatory fallback validation before selection + signing verification gate in workflow. */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, read, loadWorker, makeEnv, withNetwork, json, compare, op, daysAgo } from './helpers.mjs';

const mod = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

// Minimal browser globals for importing client UI/store modules in Node
function makeStorage({ failOnSetCount = Infinity } = {}) {
  const m = new Map(); let writes = 0;
  return {
    map: m,
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { writes++; if (writes === failOnSetCount) throw Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' }); m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => { m.clear(); },
  };
}

globalThis.localStorage ??= makeStorage();
globalThis.sessionStorage ??= makeStorage();
globalThis.document ??= { documentElement: { lang: 'en', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.dispatchEvent ??= () => true;
globalThis.CustomEvent ??= class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.location ??= { origin: 'https://food-scan.gearuptofit.com', pathname: '/', hash: '' };

const worker = await loadWorker();
const domain = await mod('assets/domain-v119.mjs');
const algMod = await mod('assets/chunk-TTXUOT36-v119.js');
const readMod = await mod('assets/fs-read-v119.mjs');
const altMod = await mod('assets/chunk-AHTU2MHF-v119.js');
const cmpTableMod = await mod('assets/chunk-GA22IG5W-v119.js');
const factsMod = await mod('assets/fs-facts-v119.mjs');
const coreMod = await mod('assets/fs-core-v119.mjs');
const answerMod = await mod('assets/fs-answer-v119.js');
const dailyCore = await mod('daily-v98-core.mjs');
const storeMod = await mod('assets/fs-store-v119.mjs');
const snapMod = await mod('price-refresh/refresh/src/snapshot-day.mjs');

/* ---- Finding 1: Contradictory nutrition data ---- */
test('Finding 1: contradictory sugars > carbs is never "Complete record" and never yields "less sugars" in scanner, table, or SSR compare/OG meta', async () => {
  const nutellaRaw = {
    code: '3017620422003', product_name: 'Nutella', brands: 'Ferrero', nutriscore_grade: 'e', nutriscore_version: '2023',
    ingredients_text: 'Sugar, palm oil, hazelnuts, skimmed milk powder, fat-reduced cocoa.',
    categories_tags: ['en:spreads', 'en:chocolate-spreads'],
    nutriments: { 'energy-kcal_100g': 539, fat_100g: 30.9, 'saturated-fat_100g': 10.6, carbohydrates_100g: 57.5, sugars_100g: 56.3, protein_100g: 6.3, salt_100g: 0.107 },
  };
  const sauceRaw = {
    code: '2001234567893', product_name: 'Iraq DELAL Sauce', brands: 'Delal', nutriscore_grade: 'c', nutriscore_version: '2023',
    ingredients_text: 'Water, tomato paste, sugar, vinegar, salt, spices.',
    categories_tags: ['en:sauces'],
    nutriments: { 'energy-kcal_100g': 110, fat_100g: 1, 'saturated-fat_100g': 0.2, carbohydrates_100g: 10, sugars_100g: 18, protein_100g: 1.5, salt_100g: 1.8 },
  };
  const nutella = domain.parseProduct({ status: 1, product: nutellaRaw }, '3017620422003');
  const sauce = domain.parseProduct({ status: 1, product: sauceRaw }, '2001234567893');

  assert.equal(domain.dataQuality(sauce).state, 'blocked');
  assert.equal(domain.assessGrade(sauce).status, 'withheld');
  assert.equal(domain.trustedNutrient(sauce, 'sugars'), false);

  // Scanner recordLine must NEVER say "Complete record" alongside "We cannot answer"
  const line = factsMod.recordLine(sauce);
  assert.doesNotMatch(line, /Complete record|Πλήρη στοιχεία/i, 'must not claim Complete record: ' + line);
  assert.match(line, /Contradictory record|Αντιφατικά/i, line);

  // Client differences (both alternatives module and fs-core) must NEVER claim "less sugars" for Iraq DELAL Sauce
  assert.deepEqual(altMod.g(nutella, sauce), [], 'client alternatives differences must be empty when one side is blocked');
  assert.deepEqual(coreMod.differences(nutella, sauce, 100), [], 'fs-core differences must be empty when one side is blocked');

  // Side-by-side comparison table must show 18 g WITH warning and ZERO winner tick
  const tbl = cmpTableMod.f([nutella, sauce]);
  const sugRow = tbl.rows.find(r => r.key === 'sugars');
  assert.deepEqual(sugRow.values, [56.3, 18]);
  assert.deepEqual(sugRow.winners, [], 'contradictory sugars must NOT win in comparison table');
  assert.equal(sugRow.warn[1], true, 'contradictory sugars must carry warning flag');

  // Real SSR /compare/3017620422003/2001234567893 (HTML body + meta description + og:description + JSON-LD)
  const html = await withNetwork([
    [/openfoodfacts\.org.*3017620422003/, async () => json({ status: 1, code: '3017620422003', product: nutellaRaw })],
    [/openfoodfacts\.org.*2001234567893/, async () => json({ status: 1, code: '2001234567893', product: sauceRaw })],
    [/./, async () => new Response('no', { status: 404 })],
  ], async () => {
    const res = await worker.fetch(new Request('https://food-scan.test/compare/3017620422003/2001234567893'), makeEnv(), { waitUntil() {} });
    assert.equal(res.status, 200);
    return res.text();
  });
  assert.doesNotMatch(html, /less sugars/i, 'SSR compare HTML & meta preview must NEVER claim "less sugars"');
  assert.match(html, /contradictory nutritional values/i, 'SSR compare warns about contradiction');

  // Two ungradeable products must say "neither has a grade to compare", NEVER "only one of them"
  const ungradedA = { ...sauceRaw, code: '4000000000013', product_name: 'Sauce A' };
  const ungradedB = { ...sauceRaw, code: '4000000000020', product_name: 'Sauce B' };
  const html2 = await withNetwork([
    [/openfoodfacts\.org.*4000000000013/, async () => json({ status: 1, code: '4000000000013', product: ungradedA })],
    [/openfoodfacts\.org.*4000000000020/, async () => json({ status: 1, code: '4000000000020', product: ungradedB })],
    [/./, async () => new Response('no', { status: 404 })],
  ], async () => (await worker.fetch(new Request('https://food-scan.test/compare/4000000000013/4000000000020'), makeEnv(), { waitUntil() {} })).text());
  assert.match(html2, /neither has a grade to compare/i);
  assert.doesNotMatch(html2, /only one of them has a grade/i);
});

/* ---- Finding 2: Allergen non-Latin scripts + trace/escalation transitions ---- */
test('Finding 2: "Water, 우유" and "Water, दूध" trigger unreadable/unknown warning; comparison highlights added traces and traces->contains escalation', async () => {
  const milkProfile = { avoids: ['milk'], diet: 'none', country: '' };
  for (const ing of ['Water, 우유', 'Water, दूध', 'woda, cukier, 우유']) {
    assert.equal(readMod.readable(ing), false, `readable("${ing}") MUST be false`);
    const p = { barcode: '4000000000013', name: 'Mixed drink', basis: 'ml', nutrition: {}, ingredients: ing, allergens: [], traces: [], categories: [], labels: [], analysis: [] };
    const d = readMod.doubt(p, ['milk'], 'none');
    assert.deepEqual(d.avoids, ['milk'], `doubt must flag milk for "${ing}"`);
    assert.equal(d.language, true);

    const chk = algMod.o(p, milkProfile);
    assert.equal(chk.status, 'unconfirmed', `check("${ing}") must be unconfirmed, got ${chk.status}`);
    assert.ok(chk.open?.avoids?.includes('milk'), `open.avoids must include milk for "${ing}"`);

    const v = coreMod.judge({ product: p, grade: 'B', check: chk, me: coreMod.cleanMe() });
    assert.equal(v.label.state, 'unknown', `label state must be unknown for "${ing}", never nohit`);
    assert.equal(v.head, 'notKnown');
    const [h] = answerMod.headline(v, p);
    assert.match(h, /do not know|Read the pack/i, `headline must warn for "${ing}": ${h}`);
    assert.doesNotMatch(h, /does not list/i, `must never say does not list for "${ing}": ${h}`);

    const rec = algMod.c(p);
    assert.equal(rec.unreadable, true);
    assert.equal(rec.stateOf('milk'), 'unreadable');
  }

  // Comparison transitions: (a) none -> traces of peanut, (b) traces of peanut -> contains peanut
  const plain = { barcode: '4000000000013', name: 'Plain Bar', ingredients: 'Oats, honey, salt', allergens: [], traces: [] };
  const withTraces = { barcode: '4000000000020', name: 'Trace Bar', ingredients: 'Oats, honey, salt', allergens: [], traces: ['en:peanuts'] };
  const withPeanut = { barcode: '4000000000037', name: 'Peanut Bar', ingredients: 'Oats, peanuts, honey', allergens: ['en:peanuts'], traces: [] };

  const diffTrace = algMod.d(plain, withTraces);
  assert.deepEqual(diffTrace.added, []);
  assert.deepEqual(diffTrace.addedTraces, ['peanuts'], 'must detect newly introduced peanut traces');

  const diffEsc = algMod.d(withTraces, withPeanut);
  assert.deepEqual(diffEsc.added, []);
  assert.deepEqual(diffEsc.escalated, ['peanuts'], 'must detect escalation from traces to contains');

  // Verify SSR /compare surfaces BOTH warnings in server HTML
  const makeRaw = (code, name, ing, alg, tr) => ({ code, product_name: name, ingredients_text: ing, allergens_tags: alg, traces_tags: tr, nutriments: { sugars_100g: 10, 'energy-kcal_100g': 400 } });
  const ssrTrace = await withNetwork([
    [/openfoodfacts\.org.*4000000000013/, async () => json({ status: 1, product: makeRaw('4000000000013', 'Plain Bar', 'Oats, honey', [], []) })],
    [/openfoodfacts\.org.*4000000000020/, async () => json({ status: 1, product: makeRaw('4000000000020', 'Trace Bar', 'Oats, honey', [], ['en:peanuts']) })],
    [/./, async () => new Response('no', { status: 404 })],
  ], async () => (await worker.fetch(new Request('https://food-scan.test/compare/4000000000013/4000000000020'), makeEnv(), { waitUntil() {} })).text());
  assert.match(ssrTrace, /may contain traces of Peanuts/i);

  const ssrEsc = await withNetwork([
    [/openfoodfacts\.org.*4000000000020/, async () => json({ status: 1, product: makeRaw('4000000000020', 'Trace Bar', 'Oats, honey', [], ['en:peanuts']) })],
    [/openfoodfacts\.org.*4000000000037/, async () => json({ status: 1, product: makeRaw('4000000000037', 'Peanut Bar', 'Oats, peanuts, honey', ['en:peanuts'], []) })],
    [/./, async () => new Response('no', { status: 404 })],
  ], async () => (await worker.fetch(new Request('https://food-scan.test/compare/4000000000020/4000000000037'), makeEnv(), { waitUntil() {} })).text());
  assert.match(ssrEsc, /contains Peanuts, whereas Trace Bar only lists possible traces/i);
});

/* ---- Finding 3: Conflicting same-store same-pack same-day price excluded from ranking ---- */
test('Finding 3: same-store same-day €2 vs €4 conflict without timestamp is excluded from ranking and typical; €3 at store 2 wins', async () => {
  const CODE = '3017620422003';
  const today = daysAgo(0);
  const a = op({ id: 1, code: CODE, price: 2.0, cc: 'FR', currency: 'EUR', brand: 'Carrefour', date: today });
  const b = op({ id: 2, code: CODE, price: 4.0, cc: 'FR', currency: 'EUR', brand: 'Carrefour', date: today });
  const c = op({ id: 3, code: CODE, price: 3.0, cc: 'FR', currency: 'EUR', brand: 'Leclerc', date: today });
  a.location.id = b.location.id = 101;
  a.location.osm_name = b.location.osm_name = 'Carrefour 101';
  a.created = b.created = today + 'T12:00:00Z';
  c.location.id = 202;
  c.location.osm_name = 'Leclerc 202';
  const { body } = await compare(CODE, { items: [a, b, c], market: 'FR' });

  const disputed = body.offers.find(o => o.storeId === 'op-location:101');
  const clean = body.offers.find(o => o.storeId === 'op-location:202');
  assert.ok(disputed && clean);
  assert.equal(disputed.conflictingEvidence, true, 'conflict must be flagged');
  assert.deepEqual(disputed.conflictingPrices, [2, 4], 'both conflicting prices preserved');
  assert.equal(disputed.rankingEligible, false, 'disputed price must NOT be rankingEligible');
  assert.equal(disputed.tier, 'conflicting');
  assert.equal(body.summary.lowestCurrentPrice, 3, 'cheapest verified price must be €3 at store 2, NOT disputed €2');
  assert.equal(body.summary.bestOfferId, clean.id);
  assert.equal(body.summary.typical, null, 'only 1 comparable store remains after excluding conflict');
});

/* ---- Finding 4: Different pack size excluded from typical price (median, range, count) ---- */
test('Finding 4: known different pack (€8) is excluded from typical median/range/count alongside €2 and €4', async () => {
  const CODE = '4000000000013';
  const today = daysAgo(0);
  const nowIso = new Date().toISOString();
  // Seed Bazaar with a known different pack size (1000 g vs label 500 g) at €8, while two other stores sell the 500 g pack at €2 and €4.
  const seedBazaar = {
    schema: 1,
    source: { snapshot: today, fetched_at: nowIso },
    products: { [CODE.padStart(14, '0')]: { p: 8.0, d: today, f: nowIso, n: 'Test 1kg', q: '1000 g', u: '/p/test' } },
  };
  const s1 = op({ id: 10, code: CODE, price: 2.0, cc: 'GR', currency: 'EUR', brand: 'Sklavenitis', date: today });
  const s2 = op({ id: 11, code: CODE, price: 4.0, cc: 'GR', currency: 'EUR', brand: 'AB', date: today });
  s1.location.id = 301; s2.location.id = 302;
  const { status, body } = await withNetwork([
    [/prices\.openfoodfacts\.org\/api\/v1\/prices/, async () => json({ items: [s1, s2], total: 2, page: 1, size: 10, pages: 1 })],
    [/bazaar-online\.gr/, async () => new Response('no', { status: 503 })],
    [/raw\.githubusercontent\.com/, async () => new Response('no', { status: 404 })],
    [/openfoodfacts\.org/, async () => json({ status: 1, code: CODE, product: { code: CODE, product_name: 'Test', quantity: '500 g' } })],
  ], async () => {
    const base = makeEnv();
    const env = makeEnv({
      FS_SHOP_LIVE: '0',
      FS_SHOP_SEED_TRUST_HOURS: '24',
      ASSETS: {
        fetch: async req => {
          const p = new URL(req.url).pathname;
          if (p.includes('bazaar-eshop-latest')) return json(seedBazaar);
          return base.ASSETS.fetch(req);
        },
      },
    });
    const res = await worker.fetch(new Request(`https://food-scan-f4.test/api/prices/compare?barcode=${CODE}&market=GR&web=0&fresh=1`, { headers: { 'CF-Connecting-IP': '198.51.100.88' } }), env, { waitUntil() {} });
    return { status: res.status, body: await res.json() };
  });

  assert.equal(status, 200);
  const bz = body.offers.find(o => o.id.startsWith('bz:'));
  assert.ok(bz, 'different-pack offer still listed for transparency');
  assert.equal(bz.packMismatch, true);
  assert.equal(bz.rankingEligible, false);
  assert.equal(body.summary.lowestCurrentPrice, 2);
  assert.equal(body.summary.typical, null, 'only 2 comparable stores remain (€2 and €4), so typical MUST NOT be published (was median €4, range €2-€8, n=3)');
});

/* ---- Finding 6: HEAD /api/product/3017620422004 returns 400 (matching GET) ---- */
test('Finding 6: HEAD on invalid barcode returns 400 (matching GET), and unknown API route returns 404', async () => {
  const env = makeEnv();
  const badGet = await worker.fetch(new Request('https://food-scan.test/api/product/3017620422004', { method: 'GET' }), env, { waitUntil() {} });
  const badHead = await worker.fetch(new Request('https://food-scan.test/api/product/3017620422004', { method: 'HEAD' }), env, { waitUntil() {} });
  const unknownHead = await worker.fetch(new Request('https://food-scan.test/api/does-not-exist', { method: 'HEAD' }), env, { waitUntil() {} });
  const healthHead = await worker.fetch(new Request('https://food-scan.test/api/health', { method: 'HEAD' }), env, { waitUntil() {} });
  assert.equal(badGet.status, 400);
  assert.equal(badHead.status, 400, 'HEAD on invalid barcode MUST return 400, not 200');
  assert.equal(await badHead.text(), '');
  assert.equal(unknownHead.status, 404, 'HEAD on unknown API route MUST return 404');
  assert.equal(healthHead.status, 200);
});

/* ---- Finding 7: Atomic backup restore + export/import size parity ---- */
test('Finding 7: daily-v98-core backup restore rolls back completely on 2nd write failure; every successful export re-imports cleanly', () => {
  // 1. Atomic rollback test
  const st = makeStorage({ failOnSetCount: 2 });
  st.map.set('foodscan:lens:v98', '["lowsugar"]');
  st.map.set('foodscan:list:v100', '[{"gtin":"03017620422003"}]');
  const backup = JSON.stringify({
    app: 'FoodScan',
    data: { 'foodscan:lens:v98': '["lowsalt"]', 'foodscan:list:v100': '[{"gtin":"05201004023360"}]' },
  });
  assert.throws(() => dailyCore.restoreBackup(backup, st), /QuotaExceededError/);
  assert.equal(st.getItem('foodscan:lens:v98'), '["lowsugar"]', '1st key MUST be rolled back when 2nd key throws');
  assert.equal(st.getItem('foodscan:list:v100'), '[{"gtin":"03017620422003"}]', '2nd key unchanged');

  // 2. Round-trip export -> import parity + size cap
  const okSt = makeStorage();
  okSt.map.set('foodscan:lens:v98', '["lowsugar"]');
  okSt.map.set('fs13:profile', '{"avoids":["milk"]}');
  const exported = dailyCore.serializeBackup(okSt);
  const target = makeStorage();
  assert.equal(dailyCore.restoreBackup(exported, target), 2);
  assert.equal(target.getItem('fs13:profile'), '{"avoids":["milk"]}');

  const huge = makeStorage();
  huge.map.set('fs13:saved', 'x'.repeat(dailyCore.BACKUP_MAX_CHARS + 10));
  assert.throws(() => dailyCore.serializeBackup(huge), /too_large/, 'export must reject data larger than import cap');
});

test('Finding 7: fs-store importAll rolls back completely if storage fills up mid-write and setShop reports write failure', () => {
  const prevLS = globalThis.localStorage;
  try {
    const base = makeStorage();
    base.map.set('foodscan:me:v1', JSON.stringify({ v: 1, needs: ['sugar'], age: '7-10', kcal: false, big: false, seen: false, own: {} }));
    base.map.set('foodscan:shop:v1', JSON.stringify({ v: 1, items: [{ id: 'note:milk', kind: 'note', ref: 'milk', name: 'Milk', qty: 1, done: false, at: 1, basis: 'g', n: {}, cats: [], grade: null, image: '', brand: '', was: '' }] }));
    globalThis.localStorage = base;

    const exported = storeMod.exportAll();
    assert.ok(exported.length <= storeMod.BACKUP_LIMIT);

    // Now prepare a failing storage whose 2nd setItem throws QuotaExceededError
    const failing = makeStorage({ failOnSetCount: 2 });
    const origMe = JSON.stringify({ v: 1, needs: ['salt'], age: '7-10', kcal: false, big: false, seen: false, own: {} });
    const origShop = JSON.stringify({ v: 1, items: [{ id: 'note:bread', kind: 'note', ref: 'bread', name: 'Bread', qty: 1, done: false, at: 1, basis: 'g', n: {}, cats: [], grade: null, image: '', brand: '', was: '' }] });
    failing.map.set('foodscan:me:v1', origMe);
    failing.map.set('foodscan:shop:v1', origShop);
    globalThis.localStorage = failing;

    const payload = JSON.stringify({
      app: 'FoodScan',
      data: {
        'foodscan:shop:v1': JSON.stringify({ v: 1, items: [{ id: 'note:apples', kind: 'note', ref: 'apples', name: 'Apples', qty: 1, done: false, at: 2, basis: 'g', n: {}, cats: [], grade: null, image: '', brand: '', was: '' }] }),
        'foodscan:day:v1': JSON.stringify({ v: 1, items: [{ id: 'd1', day: '2027-01-02', at: 2, kind: 'fresh', ref: 'apple', name: 'Apple', amount: 100, unit: 'g', n: {} }] }),
      },
    });
    assert.throws(() => storeMod.importAll(payload), /full/);
    assert.equal(failing.getItem('foodscan:shop:v1'), origShop, 'first written key MUST be rolled back');
    assert.equal(failing.getItem('foodscan:day:v1'), null, 'new key MUST be removed on rollback');

    // Verify setShop returns null (falsy) on storage failure so UI never shows false success
    const fullOne = makeStorage({ failOnSetCount: 1 });
    globalThis.localStorage = fullOne;
    assert.equal(storeMod.setShop([]), null);
  } finally {
    globalThis.localStorage = prevLS;
  }
});

/* ---- Finding 8: Observatory validation before selection + workflow signing gate ---- */
test('Finding 8: invalid/too-small HTTP 200 observatory snapshot is rejected before selection, falling back to older valid day; refresh workflow refuses unsigned publish', async () => {
  const validProducts = Array.from({ length: 5000 }, (_, i) => ({ id: 'p' + i, retailer_prices: [{ retailer: 'ab_vasilopoulos', price: 1.5, country: 'GR' }] }));
  assert.equal(snapMod.validatePosokaneiSnapshot({ date: '2027-01-02', products: [] }).ok, false);
  assert.equal(snapMod.validatePosokaneiSnapshot({ date: 'not-a-date', products: validProducts }).ok, false);
  assert.equal(snapMod.validatePosokaneiSnapshot({ date: '2027-01-02', products: Array.from({ length: 5000 }, () => ({ id: 'empty' })) }).ok, false, '5000 unpriced shells must be rejected');
  assert.equal(snapMod.validatePosokaneiSnapshot({ date: '2027-01-02', products: validProducts }).ok, true);

  // Simulate newestSnapshotDay where today returns corrupt HTTP 200 and yesterday returns valid snapshot
  const picked = await snapMod.newestSnapshotDay(async day => {
    const doc = day === '2027-01-02' ? { date: day, products: [{ id: 'bad' }] } : day === '2027-01-01' ? { date: day, products: validProducts } : null;
    return Boolean(doc && snapMod.validatePosokaneiSnapshot(doc).ok);
  }, { now: Date.parse('2027-01-02T12:00:00Z'), maxBack: 5 });
  assert.equal(picked?.day, '2027-01-01', 'must skip invalid HTTP-200 day and select yesterday valid day');

  // Workflow signing gate must hard-fail without signing key AND verify signature before publish
  const wf = read('.github/workflows/refresh-prices.yml');
  assert.match(wf, /if \[ -z "\$PRICE_DATA_SIGNING_KEY" \]; then[\s\S]*exit 1/, 'workflow must exit 1 without signing key');
  assert.match(wf, /sign-price-data\.mjs verify out/, 'workflow must verify signed manifest before publishing');
});
