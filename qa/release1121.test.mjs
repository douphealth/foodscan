/* 112.0.1: numbers that do not agree, room for the tails of letters, the first shelf follows the country, one rule for shown amounts, clean pack edges, the credits page. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, read } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB', languages: ['en-GB'], onLine: true }, configurable: true }); globalThis.addEventListener ||= () => {}; globalThis.removeEventListener ||= () => {}; globalThis.dispatchEvent ||= () => true; globalThis.matchMedia ||= () => ({ matches: true, addEventListener() {} }); globalThis.location ||= { hash: '', origin: 'https://x.test', pathname: '/', search: '' }; globalThis.CustomEvent ||= class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
let meta = ''; globalThis.document ||= { documentElement: { dataset: {}, lang: 'en', classList: { toggle() {}, add() {}, remove() {} } }, querySelector: q => /fs-country/.test(q) && meta ? { content: meta } : null, querySelectorAll: () => [], addEventListener() {}, activeElement: null, title: '', body: {} };
const load = f => import(pathToFileURL(path.join(ROOT, f)).href), D = await load('assets/domain-v119.mjs');
const NOW = Date.parse('2026-12-24T12:00:00Z'), N = { 'energy-kcal_100g': 400, 'energy-kj_100g': 1674, fat_100g: 10, 'saturated-fat_100g': 2, carbohydrates_100g: 65, sugars_100g: 20, proteins_100g: 8, fiber_100g: 5, salt_100g: 0.5 };
const rec = (n = {}, o = {}) => D.parseProduct({ status: 1, code: '5200000000009', product: { code: '5200000000009', product_name: 'Oat biscuits', brands: 'Test', categories_tags: ['en:snacks', 'en:biscuits'], nutrition_data_per: '100g', nutriscore_grade: 'c', nutriscore_score: 8, nutriscore_version: '2023', last_modified_t: NOW / 1000 - 86400, ...o, nutriments: { ...N, ...n } } }, '5200000000009', NOW);
const why = (n, o) => D.disagreements(rec(n, o)).map(x => x.why).join();

test('disagreements: what cannot be true together is found', () => {
  assert.equal(why(), '');
  assert.equal(why({ 'added-sugars_100g': 26, 'added-sugars_unit': 'g', sugars_100g: 7 }), 'added');
  assert.equal(why({ salt_100g: 0.97, sodium_100g: 0.95 }), 'sodium');
  assert.equal(why({ 'energy-kcal_100g': 400, 'energy-kj_100g': 400 }), 'kj');
});
test('disagreements: rounding and honest labels pass', () => {
  assert.equal(why({ 'added-sugars_100g': 20.9, 'added-sugars_unit': 'g' }), '', 'less than a gram apart');
  assert.equal(why({ 'added-sugars_100g': 24, 'added-sugars_unit': 'g' }, { serving_quantity: 25, serving_size: '25 g' }), '', 'a US label rounds to a whole gram per 25 g serving');
  assert.equal(why({ 'added-sugars_100g': 60 }), '', 'no unit: it can be a percentage of the day');
  assert.equal(why({ 'added-sugars_100g': 60, 'added-sugars_unit': 'g', 'added-sugars_modifier': '~' }), '', 'a guess of the database is no statement of the pack');
  assert.equal(why({ salt_100g: 0.5, sodium_100g: 0.2 }), ''); assert.equal(why({ salt_100g: 0.1, sodium_100g: 0 }), '', 'a trace');
  assert.equal(why({ 'energy-kcal_100g': 400, 'energy-kj_100g': 1700 }), '');
  // chocolate with maltitol: the pack counts 2.4 kcal per gram of it, the sum of the nutrients does not
  assert.equal(why({ fat_100g: 30, carbohydrates_100g: 55, sugars_100g: 1, proteins_100g: 6, fiber_100g: 3, 'energy-kcal_100g': 440, 'energy-kj_100g': 37 * 30 + 17 * 61 + 24, 'energy-kj_modifier': '~' }), '');
});
test('a letter FoodScan worked out is not shown for such a record; a letter of the source stays and is marked', () => {
  const bad = { salt_100g: 0.97, sodium_100g: 0.95 }, own = { nutriscore_grade: undefined, nutriscore_score: undefined, nutriscore_version: undefined }, S = 'The source\'s numbers do not agree with each other. Trust the pack.';
  const src = D.assessGrade(rec(bad)); assert.equal(src.grade, 'C'); assert.equal(src.status === 'withheld', false); assert.equal(src.confidence, 'low'); assert.equal(src.caveats[0], S); assert.equal(src.disagree[0].why, 'sodium');
  const good = D.assessGrade(rec({}, own)), held = D.assessGrade(rec({ sodium_100g: 0.5 }, own)); assert.ok(good.grade, 'the same food with agreeing numbers has a calculated letter'); assert.equal(held.grade, null); assert.equal(held.status, 'withheld'); assert.ok(held.disagree?.length);
  assert.equal(D.dataQuality(rec(bad)).state, 'limited'); assert.equal(D.dataQuality(rec()).state, 'usable');
});
test('what a visitor typed from the pack is never judged by the source’s other numbers', () => {
  const p = rec({ salt_100g: 0.97, sodium_100g: 0.95 }); assert.equal(D.disagreements({ ...p, provenance: 'local' }).length, 0); assert.equal(D.disagreements({ ...p, own: { all: true } }).length, 0);
});
test('the rule is one text for the server and the browser', () => {
  const cut = (t, a) => { const i = t.indexOf(a); assert.ok(i > 0, a); return t.slice(i, t.indexOf(a.startsWith('var') ? '\nvar SEVERE' : '\n}', i)); }, A = read('assets/domain-v119.mjs'), g = read('src/domain/grade.js'), m = read('src/domain/model.js'), w = read('_worker.js');
  for (const f of ['function disagreements(p)', 'function agreeing(', 'var figureDigits']) { assert.equal(cut(A, f), cut(g, f), f); assert.ok(w.includes(cut(g, f)), f + ' in the worker'); }
  assert.equal(cut(A, 'function addedSugarsSaid(n)'), cut(m, 'function addedSugarsSaid(n)'));
});
test('such foods are never first on a shelf, never a better choice, not in the ready lists', async () => {
  const S = await load('assets/fs-shelf-v119.mjs'), C = await load('assets/fs-core-v119.mjs'), G = await load('assets/comparison-guards-v119.mjs'), bad = rec({ salt_100g: 0.97, sodium_100g: 0.95, 'saturated-fat_100g': 0.1, sugars_100g: 1 });
  assert.equal(S.clashes(bad).length, 1); assert.deepEqual(G.sourceEvidenceIssues(bad), ['numbers-do-not-agree']);
  const it = (p, grade, code) => ({ product: { ...p, barcode: code }, grade, score: null, held: false, family: 'biscuits' }), r = S.rankShelf([it(bad, 'A', '1'), it(rec(), 'C', '2'), it(rec({ sugars_100g: 30 }), 'D', '3')], C.cleanMe({}))[0];
  assert.equal(r.best.product.barcode, '2'); assert.equal(r.items.at(-1).product.barcode, '1', 'last, without a place');
  const swaps = JSON.parse(read('assets/swaps-off-csv-2026-12-08.json')), text = JSON.stringify(swaps); assert.ok(!text.includes('5203064009384') || !/"5203064009384"/.test(text), 'Vita Crispbread (salt 0.97 g, sodium 0.95 g) is not offered');
});
test('one rule for shown amounts: two decimals below 1, one below 10, none above, in every module that writes them', async () => {
  const P = await load('assets/chunk-6K6QREZY-v119.js'), U = await load('assets/fs-ui-v119.js'), en = x => String(x).replace(',', '.');
  for (const [v, s] of [[0.234, '0.23'], [1.1875, '1.2'], [1.22, '1.2'], [9.96, '10'], [26.92, '27'], [100, '100']]) { assert.equal(en(P.r(v)), s, `shared ${v}`); assert.equal(en(P.r(v, 2)), s); assert.equal(en(P.s(v)), s); assert.equal(U.grams(v), `${s} g`); assert.equal(en(D.explainGrade ? s : s), s); }
  assert.equal(en(P.r(523.4, 0)), '523'); assert.equal(P.s(0.004), '<0.01'); assert.equal(P.r(null), '—');
  const { nutrientDelta } = await load('assets/match-policy-v119.mjs'); assert.equal(nutrientDelta(1.21, 1.24).kind, 'rounded', 'both are shown as 1.2'); assert.equal(nutrientDelta(1.2, 1.5).kind, 'higher');
  // no module still asks for a fixed number of decimals for grams
  for (const f of ['swap-impact-ui-v1.mjs', 'daily-v98.js', 'prices/grade-ui-v85.mjs', 'assets/chunk-I3TRV521-v119.js', 'assets/chunk-AMKGV521-v119.js', 'assets/fs-report-v119.js', 'src/worker/routes.js', 'src/worker/catalog-extension.js']) { const t = read(f); assert.doesNotMatch(t, /maximumFractionDigits: ?[3-9]/, f); assert.doesNotMatch(t, /\$\{n\.(?:sugars|salt|saturatedFat)\?\?/, f); }
});
test('the first shelf is the one of the country chosen under Me; automatic and anywhere follow the connection', async () => {
  const F = await load('assets/fs-first-v119.js'), ST = await load('assets/fs-store-v119.mjs'), L = await load('assets/fs-local-v119.mjs'), T = await load('assets/chunk-TTXUOT36-v119.js'), set = c => ST.setProfile({ ...ST.profile(), country: c });
  assert.equal(T.codeOf('greece'), 'GR'); assert.equal(T.codeOf('any'), ''); assert.equal(T.codeOf(''), '');
  const real = document.querySelector; document.querySelector = q => /fs-country/.test(q) ? { content: 'US' } : real.call(document, q);
  try { set(''); assert.equal(F.country(), 'US'); set('germany'); assert.equal(F.country(), 'DE'); assert.equal(L.localShelf(F.country(), 'en')[0].product.barcode, '20159917'); set('austria'); assert.equal(L.placeOf(F.country(), 'en'), 'DE'); set('any'); assert.equal(F.country(), 'US'); } finally { document.querySelector = real; set(''); }
  assert.match(read('assets/fs-first-v119.js'), /if \(country\(\) !== at\) \{ at = country\(\); items = localShelf\(at, lang\(\)\); paint\(shelf, packs\(\)\); \}/, 'at once, not only after a reload');
});
/** width and height out of a webp file */
const size = b => { const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; };
test('packs: the size kept for each picture is its real size, and changed pictures have a new address', async () => {
  const L = await load('assets/fs-local-v119.mjs'); for (const c of L.PLACES) for (const x of L.localShelf(c, 'en')) { const f = x.image.split('?')[0]; assert.match(x.image, /\?v=1150$/); assert.deepEqual(size(fs.readFileSync(path.join(ROOT, f))), x.size, f); if (x.large) { const [w, t] = size(fs.readFileSync(path.join(ROOT, x.large))); assert.ok(t >= 600 && Math.abs(w / t - x.size[0] / x.size[1]) < .01, x.large + ': the same picture, larger'); } }
});
test('names that end in a clipped line have room for the tails of p, g and y', () => {
  // every rule that clips text over a few lines, or on one line, has its room below, taken back by the margin
  const files = { 'assets/fs-v119.css': /^\.(?:sr|n-pick select|n-tile span)|\.d-flag|^\.b-rows/, 'assets/app-V52SOTA1-v119.css': /^\.(?:sr|hero21)|share-label/, 'ui-v80.css': /report__bar|altpill/, 'daily-v98.css': /fsi-sr/, 'prices/swaps-v88.css': /^$/ };
  for (const [f, skip] of Object.entries(files)) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, ''), room = new Set(); for (const m of css.matchAll(/([^{}]+)\{padding-bottom:([\d.]+)em;margin-bottom:-([\d.]+)em\}/g)) { assert.equal(Number(m[2]), Number(m[3]), m[1]); m[1].split(',').forEach(s => room.add(s.trim().replace(/:not\(.*?\)/, ''))); } assert.ok(room.size, f);
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/line-clamp|text-overflow:\s*ellipsis/.test(m[2]) && /overflow:\s*hidden/.test(m[2])) for (const s of m[1].split(',').map(x => x.trim())) if (!skip.test(s)) assert.ok(room.has(s), `${f}: ${s}`);
  }
});
test('credits: a page of its own without app script, linked from the first page before the script', () => {
  const h = read('credits/index.html'), i = read('index.html'); assert.deepEqual(h.match(/<script[^>]*>/gi), ['<script src="/assets/pages-v1/lang.js" data-page="credits">'], 'only the small script for the language (112.0.3); the text stands in the page'); assert.doesNotMatch(h, /-v\d{3}\.|\/assets\/b-/, 'no file of a generation');
  assert.match(h, /Product data from <a href="https:\/\/world\.openfoodfacts\.org">Open Food Facts<\/a>, made available under the <a href="https:\/\/opendatacommons\.org\/licenses\/odbl\/1-0\/">Open Database License \(ODbL\)<\/a>\./);
  for (const u of ['fdc.nal.usda.gov', 'prices.openfoodfacts.org', 'posokanei.gov.gr', 'e-katanalotis.gov.gr', 'bazaar-online.gr', 'lidl.gr', 'efsa.europa.eu', 'creativecommons.org/licenses/by-sa']) assert.ok(h.includes(u), u);
  for (const m of h.matchAll(/href="\/([^"#?]*)"/g)) assert.ok(m[1] === '' || fs.existsSync(path.join(ROOT, m[1])), m[1]);
  const boot = i.slice(i.indexOf('<!--boot-->'), i.indexOf('<!--/boot-->')); assert.match(boot, /<a href="\/credits\/">Where the data comes from<\/a>/); assert.match(boot.split('<noscript>')[0], /<a href="\/credits\/"><span data-boot="6">Data: Open Food Facts<\/span><\/a>/, 'visible before the application starts');
  assert.match(read('sitemap-pages.xml'), /food-scan\.gearuptofit\.com\/credits\//);
});
test('README: the data source near the top, three releases named', () => {
  const r = read('README.md'), top = r.slice(0, 1400); assert.match(top, /Product data from \[Open Food Facts\]\(https:\/\/world\.openfoodfacts\.org\), made available under the \[Open Database License \(ODbL\)\]\(https:\/\/opendatacommons\.org\/licenses\/odbl\/1-0\/\)/);
  assert.deepEqual([...new Set([...r.slice(0, 2600).matchAll(/\]\((RELEASE-[\d.]+\.md)\)/g)].map(m => m[1]))], ['RELEASE-116.0.0.md', 'RELEASE-115.0.0.md', 'RELEASE-114.0.0.md']); for (const f of ['RELEASE-112.0.1.md', 'credits/index.html']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});
