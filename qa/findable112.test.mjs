/* 112: the better choice must be something a person can really buy: the same sort first, then a recorded price or many look-ups; and one plain sentence with a simple swap when nothing is left. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.toNamespacedPath(path.join(ROOT, f)), read = f => fs.readFileSync(at(f), 'utf8'), mod = f => import(pathToFileURL(path.join(ROOT, f)).href);
const store = new Map(); globalThis.localStorage ??= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.document ||= { getElementById: () => null, querySelector: () => null, documentElement: { lang: 'en', dataset: {} }, addEventListener() {} }; globalThis.addEventListener ||= () => {}; globalThis.dispatchEvent ||= () => true; globalThis.CustomEvent ||= class { constructor(t, o) { this.type = t; this.detail = o?.detail; } }; globalThis.matchMedia ||= () => ({ matches: false }); globalThis.location ||= { hash: '', pathname: '/', origin: 'http://x' };
let book = 'ok', asked = [];
globalThis.fetch = async u => { const p = new URL(String(u), 'http://x').pathname; asked.push(p); if (p.startsWith('/assets/find-') && book !== 'ok') return new Response('', { status: book === 'gone' ? 404 : 503 }); if (p.startsWith('/assets/') && fs.existsSync(at(p))) return new Response(fs.readFileSync(at(p)), { status: 200, headers: { 'content-type': 'application/json' } }); return new Response('{"error":{"code":"rate_limited"}}', { status: p.startsWith('/assets/') ? 404 : 429, headers: { 'content-type': 'application/json' } }); };
const F = await mod('assets/fs-findable-v119.mjs'), B = await mod('assets/fs-better-v119.js'), ST = await mod('assets/fs-store-v119.mjs'), I = await mod('assets/chunk-6K6QREZY-v119.js'), UI = await mod('assets/fs-ui-v119.js');
const n = (kcal, fat, saturatedFat, carbohydrates, sugars, fiber, protein, salt) => ({ kcal, fat, saturatedFat, carbohydrates, sugars, fiber, protein, salt }), full = { allergens: [], traces: [], labels: [], additives: [], analysis: [], ingredients: '', quantity: '', countries: [], provenance: 'off', fetchedAt: Date.now() };
const food = (barcode, name, brand, basis, categories, nutrition, more) => ({ ...full, barcode, name, brand, basis, categories, nutrition, ...more });
const nutella = food('3017620422003', 'Nutella', 'Ferrero', 'g', ['en:breakfasts', 'en:spreads', 'en:sweet-spreads', 'en:hazelnut-spreads', 'en:chocolate-spreads', 'en:cocoa-and-hazelnuts-spreads'], n(539, 30.9, 10.6, 57.5, 56.3, 0, 6.3, 0.107));
const cola = food('5449000000996', 'Coca-Cola Original Taste', 'Coca-Cola', 'ml', ['en:beverages', 'en:carbonated-drinks', 'en:sodas', 'en:colas'], n(42, 0, 0, 10.6, 10.6, 0, 0, 0));
const at_home = (country, more) => { ST.setMe({ needs: [] }); ST.setProfile({ ...ST.profile(), country, avoids: [], diet: 'none', ...more }); };
const found = JSON.parse(read(F.bookPath('greece'))), known = c => found.foods[String(c).replace(/^0+/, '')];
const all = r => (r.offers.length ? r.offers : r.instead);

test('the list of what is easy to find: dated, small, only barcodes and counts, no price and no shop name in it', async () => {
  const z = await import('node:zlib'); assert.ok(z.gzipSync(read(F.bookPath('greece'))).length < 20000); assert.equal(found.schema, 1); assert.match(found.built, /^\d{4}-\d\d-\d\d$/); assert.ok(found.source && found.licence);
  const l = Object.entries(found.foods); assert.ok(l.length > 800); for (const [c, e] of l) { assert.match(c, /^\d{7,14}$/); assert.equal(e.length, 4); assert.ok(e[0] === 0 || /^\d{4}-\d\d$/.test(e[1]), c); assert.ok(e.every(x => typeof x === 'number' || /^(\d{4}-\d\d)?$/.test(x)), c); }
  assert.ok(l.filter(([, e]) => e[0] > 0).length > 500); assert.ok(found.pure.some(c => found.foods[c]?.[0] > 0), 'at least one nut butter with only nuts has a recorded price');
});
test('Nutella in Greece: never the food nobody can find; what is offered has a recorded price or is looked up here', async () => {
  at_home('greece'); const r = await B.choice(nutella, { max: 5 }), l = all(r); assert.ok(l.length, JSON.stringify(r)); assert.ok(l.every(o => !/vegalina|worship/i.test(o.product.name + o.product.brand)));
  for (const o of l) { const k = known(o.product.barcode); assert.ok(k && (k[0] > 0 || k[3] || k[2] >= 100), o.product.name); } assert.ok(known(l[0].product.barcode)[0] > 0, 'the first one has a recorded price');
});
test('Nutella for a child: one plain sentence and a nut butter with only nuts; never counted as a better one of its kind', async () => {
  at_home('greece'); ST.setMe({ needs: ['child'] }); const r = await B.choice(nutella, { max: 3 }); assert.equal(r.offers.length, 0); assert.equal(r.state, 'nothing'); assert.ok(r.instead.length); const o = r.instead[0]; assert.equal(o.step, 'kind'); assert.ok(o.pure && found.pure.includes(o.product.barcode)); assert.ok('AB'.includes(o.grade)); assert.ok(o.product.nutrition.sugars <= 9);
  assert.equal(B.choiceLine(o), 'No clearly better one of this kind. Try only nuts:'); assert.equal((await B.better(nutella)).length, 0); ST.setMe({ needs: [] });
});
test('cola gives cola, in every country with files, and only easy ones', async () => {
  for (const country of ['greece', 'united-kingdom', 'germany', 'france', 'spain', 'italy', 'united-states']) { at_home(country); const r = await B.choice(cola, { max: 3 }); assert.ok(r.offers.every(o => o.tier >= 0.5), country); if (r.offers.length) { const p = r.offers[0].product; assert.equal(F.like(cola, p, 'soda'), 2, country + ' ' + p.name); } }
});
test('sorts inside a kind', () => {
  const f = (name, categories = [], brand = '') => ({ name, categories, brand }), L = F.like; assert.equal(L(f('Smooth Orange Juice'), f('Lemon Juice'), 'juice'), 0); assert.equal(L(f('Χυμός πορτοκάλι'), f('Portokali'), 'juice'), 2); assert.equal(L(f('Orange juice'), f('Orange, apple, carrot'), 'juice'), 0); assert.equal(L(f('Orange juice'), f('Avocado mint'), 'juice'), 0);
  assert.equal(L(f('Smoked ham'), f('Turkey fillet'), 'cold-cut'), 1.5); assert.equal(L(f('Σοκολατούχο γάλα'), f('Strawberry milk'), 'choc-drink'), 0); assert.equal(L(f('Pesto alla genovese'), f('Tomato and basil sauce'), 'pasta-sauce'), 0); assert.equal(L(f('Pizza Margherita'), f('Bake rolls pizza'), 'pizza'), 0); assert.equal(L(f('Vanilla ice cream'), f('Creme caramel'), 'ice-cream'), 0);
  assert.equal(L(f('Mayonnaise', [], "Hellmann's"), f('Real Mayonnaise', [], 'hellmann-s'), 'mayonnaise'), 0, 'one jar with two records'); assert.equal(L(f('Mayonnaise', [], "Hellmann's"), f('Light Mayonnaise', [], 'hellmann-s'), 'mayonnaise'), 1);
});
test('how easy to find: a recorded price before look-ups, few look-ups never', () => {
  const b = { foods: { 5200000000001: [2, '2026-11', 0, 0], 5200000000002: [0, '', 30, 1], 40000000003: [0, '', 300, 0], 40000000004: [0, '', 12, 0] }, pure: [] }, t = c => F.findable({ barcode: c }, 'greece', b).tier; assert.deepEqual(['5200000000001', '5200000000002', '40000000003', '40000000004', '5299999999999'].map(t), [3, 2, 1, 0, 0]); assert.equal(t('040000000003'), 1, 'zeros in front of a barcode');
  const uk = (barcode, scans) => F.findable({ barcode, scans }, 'united-kingdom').tier; assert.equal(uk('5000112633320', 39), 2); assert.equal(uk('5000112633320', 3), 0); assert.equal(uk('8006380226001', 30), 0); assert.equal(uk('8006380226001', 60), 1); assert.equal(F.findable({ barcode: '5200000000001' }, 'greece', null), null); assert.equal(F.findable({ barcode: '1' }, 'sweden'), null);
  assert.equal(F.tierOf({ brand: '' }, { tier: 1 }), 0, 'no maker on record and hardly known'); assert.equal(F.tierOf({ brand: '' }, { tier: 3 }), 1.5);
});
test('the list is missing on the server: the choice still works as before; it cannot be read: "could not check now", never "nothing better"', async () => {
  const W = `fs-find-worker-v119.mjs`, fresh = async q => (await import(pathToFileURL(path.join(ROOT, 'assets', W)).href + '?' + q)).choices({ base: cola, country: 'greece', baseGrade: 'E' }); book = 'gone'; const a = await fresh('a'); assert.ok(a.offers.length); book = 'busy'; const b = await fresh('b'); assert.equal(b.state, 'unavailable'); assert.equal(b.offers.length, 0); book = 'ok';
});
test('nuts to avoid: no nut butter and nothing with nuts in place of the chocolate spread', async () => {
  at_home('greece', { avoids: ['nuts', 'peanuts'] }); const r = await B.choice(nutella, { max: 3 }); assert.equal(r.instead.length, 0); assert.ok(r.offers.every(o => o.product.ingredients.length > 8)); at_home('greece');
});
test('the words: Greek beside English, and all of them in the other four languages', async () => {
  const w = read('assets/fs-words-v119.mjs'), t = read('assets/fs-better-v119.js'); for (const k of ['We checked {n} foods of its kind: none is clearly better and easy to find.', 'No clearly better one of this kind that is easy to find.', 'No clearly better one of this kind.', 'Try only nuts', 'Try another kind', 'Same letter, a little better']) { assert.ok(t.includes(`u('${k}', '`), k); assert.ok(w.includes(JSON.stringify(k) + ':'), k); }
  await I.f('el'); await UI.loadWords(); assert.equal(B.choiceLine({ instead: true, step: 'kind', pure: true }), 'Δεν υπάρχει σαφώς καλύτερο του είδους. Δοκίμασε μόνο ξηρό καρπό:'); assert.equal(B.choiceLine({ step: 'clear' }), 'Καλύτερη επιλογή'); assert.doesNotMatch(Object.values(['a', 'b']).join() + B.whyNone({ state: 'nothing', looked: 0 }), /υγιειν|ασφαλ/); await I.f('en');
});
test('a change of kind is never put in by itself: basket and list read only `offers`; the shared text names no swap', () => {
  assert.doesNotMatch(read('assets/fs-basket-v119.js') + read('assets/fs-list-v119.js'), /\.instead/); assert.match(read('assets/fs-product-v119.js'), /st\.alt && !st\.alt\.instead/); assert.doesNotMatch(read('index.html') + read('sw.js').match(/const PRECACHE = \[[^\]]*\]/)[0], /find-r2026/);
});
