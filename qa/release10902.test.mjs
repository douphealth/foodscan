/* 109.0.2: the allergen check said "nothing found" for lists that do name the allergen in a word it does not know (Hungarian "búzaliszt", "Wholewheat flour", "eggs", "σησαμιού"),
 * and a food whose record does not answer was still called "good for every day". */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, withNetwork, json, read } from './helpers.mjs';

const gen = `v${Math.max(...fs.readdirSync(path.join(ROOT, 'assets')).map(f => Number(f.match(/^domain-v(\d+)\.mjs$/)?.[1]) || 0))}`;
const asset = f => import(pathToFileURL(path.join(ROOT, 'assets', f)).href);
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
const T = await asset(`chunk-TTXUOT36-${gen}.js`), core = await asset(`fs-core-${gen}.mjs`), second = await asset(`fs-read-${gen}.mjs`), L = await asset(`chunk-6K6QREZY-${gen}.js`), ST = await asset(`fs-store-${gen}.mjs`);
const food = (ingredients, more = {}) => ({ barcode: '1', name: 'x', basis: 'g', ingredients, allergens: [], traces: [], categories: [], labels: [], additives: [], analysis: [], nutrition: { sugars: 1, salt: 0.1, saturatedFat: 0.1 }, ...more });
const ask = (t, k, more) => T.o(food(t, more), { avoids: [k], diet: 'none', country: 'greece' });
const KEYS = T.g.map(o => o.key);

test('109.0.2: a list that names it in a word the check does not know is "not known", never "nothing found", and never a new "contains"', () => {
  for (const [t, k] of [['cukor, búzaliszt, növényi zsírok', 'gluten'], ['Făină de grâu, zahăr', 'gluten'], ['Hvetemel, vann, salt', 'gluten'], ['Wholewheat flour 60%, water', 'gluten'], ['αλεύρι, ζάχαρη', 'gluten'], ['NEPO, BYNH KPIΘAPIOY, ΜΑΓΙΑ', 'gluten'], ['durum semolina, fresh eggs 19%', 'eggs'], ['ζάχαρη. Μπορεί να περιέχει σινάπι', 'mustard'], ['potatoes, sodium metabisulphite', 'sulphites'], ['turkey, soybeans protein', 'soy'], ['Sardines 70%, sunflower oil', 'fish'], ['ρεβίθια, πάστα σησαμιού', 'sesame'], ['cukr, mléko', 'milk'], ['Νερό. Χωρίς συντηρητικά, περιέχει γλουτένη', 'gluten']]) { const r = ask(t, k); assert.equal(r.status, 'unconfirmed', k + ': ' + t); assert.deepEqual(r.open.avoids, [k]); assert.deepEqual(r.conflicts, []); assert.ok(r.notes[0].length > 20); }
  assert.equal(ask('pšenični gluten, voda', 'gluten', { labels: ['en:no-gluten'] }).status, 'unconfirmed', 'a gluten-free label does not hide a list that names gluten');
});
test('109.0.2: plain lists keep their answer', () => {
  for (const [t, k, more] of [['Αλεύρι ρυζιού, αλάτι', 'gluten'], ['ρύζι, άμυλο αραβοσίτου', 'gluten'], ['Buckwheat', 'gluten'], ['Lemon', 'gluten'], ['garden peas', 'milk'], ['Ζάχαρη, νερό. Χωρίς γλουτένη', 'gluten'], ['cocoa butter, sugar', 'milk'], ['coconut milk, water', 'milk'], ['Mel, vann', 'gluten', { labels: ['en:gluten-free'] }], ['rice, salt, gluten-free', 'gluten', { labels: ['en:no-gluten'] }]]) assert.equal(ask(t, k, more).status, 'clear', k + ': ' + t);
  assert.equal(ask('wheat flour', 'gluten').status, 'conflict'); assert.equal(ask('', 'gluten').status, 'unconfirmed'); assert.equal(T.o(food('cukor'), { avoids: [], diet: 'none' }).status, 'none', 'nothing changes for people without a setting');
});
test('109.0.2: only "clear" can change, and only to "not known", over the whole Greek catalogue and every setting', async () => {
  const { all } = await import('../tools/none-to-unknown.mjs'), foods = await all(ROOT), { doubt } = second; assert.ok(foods.length > 12000);
  for (const p of foods) for (const k of KEYS) { const r = T.o(p, { avoids: [k], diet: 'none', country: 'greece' }); if (r.status === 'clear') assert.deepEqual(doubt(p, [k]).avoids, [], p.barcode + ' ' + k); else if (r.open) assert.deepEqual(r.conflicts, []); }
});
test('109.0.2: with a setting that is open or contained the first line says no "how often, how much", in six languages', async () => {
  const doc = globalThis.document, reg = globalThis.customElements; globalThis.document = undefined;
  try {
    const { headline } = await asset(`fs-product-${gen}.js`), ui = await asset(`fs-ui-${gen}.js`), { cleanMe, judge } = core, seen = new Set();
    for (const language of ['en', 'fr', 'de', 'es', 'it', 'el']) { await L.f(language); await ui.loadWords(); assert.equal(ui.lang(), language); const advice = ['A', 'B', 'C', 'D', 'E'].map(ui.GRADE_WORD);
      for (const k of [...KEYS, 'vegan', 'vegetarian']) { const diet = KEYS.includes(k) ? 'none' : k, avoids = diet === 'none' ? [k] : []; ST.setProfile({ avoids, diet, country: 'greece' });
        for (const grade of ['A', 'B', 'C', 'D', 'E', null]) for (const [t, more] of [['cukor, voda', {}], ['', {}], ['sugar', { traces: ['en:' + k] }], ['sugar', { allergens: ['en:' + k] }]]) for (const needs of [[], ['salt', 'sugar'], ['child']]) {
          const p = food(t, more), me = cleanMe({ needs }), v = judge({ product: p, grade, check: T.o(p, { avoids, diet, country: 'greece' }), me }); if (v.label.state === 'nohit') continue;
          const [h, sub] = headline(v, p, me); assert.ok(!advice.includes(h), language + ' ' + k + ' ' + h); if (v.label.state === 'unknown') { assert.equal(v.head, 'notKnown'); assert.ok(sub.includes(ui.s('Its record is not complete. Read the package.', 'Τα στοιχεία του δεν είναι πλήρη. Διάβασε τη συσκευασία.'))); if (diet === 'none') assert.ok(h.includes(ui.ALLERGEN(k)), h); if (language !== 'en') assert.doesNotMatch(h + sub, /Not known|Its record/); seen.add(language + h); } } } }
    assert.ok(seen.size >= 6 * 17, String(seen.size));
  } finally { globalThis.document = doc; globalThis.customElements = reg; }
});
test('109.0.2: the list does not count such foods as "every day"; shares of a day and the good sound are gone beside them', () => {
  const list = read(`assets/fs-list-${gen}.js`), page = read(`assets/fs-product-${gen}.js`);
  assert.match(list, /v = trolley\(free\)/); assert.doesNotMatch(list.split('zones = [[')[1].split(']];')[0], /left\.filter/);
  assert.match(page, /beep\(v\.head === 'notKnown' \? null : a\.grade/); for (const w of ['of a day’s limit', 'of a day’s salt', 'of a day’s saturated fat']) assert.ok(page.split('\n').find(l => l.includes(w)).includes('limits.open'), w);
});
test('109.0.2: the server page says "not known" for the same foods, and runs the same text as the app', async () => {
  const src = read('src/domain/second-look.js').replace(/\r\n/g, '\n'); assert.ok(src.includes(read(`assets/fs-read-${gen}.mjs`).replace(/\r\n/g, '\n').replace(/^export /gm, '')));
  const w = (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + '?r10902=1')).default, code = '4000000000013';
  const page = async text => withNetwork([[/^https:\/\/world\.openfoodfacts\.org\//, async () => json({ status: 1, code, product: { code, product_name: 'Test', brands: 'Test', lang: 'hu', ingredients_text: text, countries_tags: ['en:greece'], categories_tags: ['en:sauces'], nutriments: { 'energy-kcal_100g': 350, sugars_100g: 3, salt_100g: 0.1 } } })], [/./, async () => new Response('no', { status: 404 })]], async () => (await w.fetch(new Request(`https://food-scan.test/p/${code}?t=${encodeURIComponent(text)}`), makeEnv(), { waitUntil() {} })).text());
  const a = await page('cukor, búzaliszt, só'); assert.match(a, /allergens are not known\. Always read the pack/); assert.doesNotMatch(a, /None listed and none found/);
});
test('109.0.2: the offline copy has the new file, and the version is the same everywhere', () => {
  const sw = read('sw.js'); assert.match(sw, /const CACHE = 'foodscan-109\.0\.2'/); assert.ok(sw.includes(`/assets/fs-read-${gen}.mjs`)); assert.doesNotMatch(sw.split('const PRECACHE')[1], /v115/);
  for (const f of ['index.html', 'how/index.html', 'demo/index.html', 'prices/index.html', 'prices/native-v83.js', 'src/worker/core.js', `assets/fs-app-${gen}.js`]) assert.match(read(f), /109\.0\.2/, f);
});
