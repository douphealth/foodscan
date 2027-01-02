/* 112.0.3: the search forgives typing mistakes, no white boxes for pictures, larger text, /challenge/ and /credits/ in the six languages, names of fresh foods, numbers in the language of the app. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url'; import { ROOT, read } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const load = f => import(pathToFileURL(path.join(ROOT, f)).href), S = await load('assets/fs-spell-v119.mjs'), L = await load('assets/search-light-v119.mjs'), U = await load('assets/fs-ui-v119.js'), C = await load('assets/chunk-6K6QREZY-v119.js'), F = await load('assets/fs-foods-v119.mjs'), { WORDS } = await load('assets/fs-words-v119.mjs'), css = read('assets/fs-v119.css');
const six = f => { for (const m of read(f).matchAll(/\b[us]\('((?:[^'\\]|\\.)+)',/g)) { const w = WORDS[m[1]]; assert.ok(Array.isArray(w) && w.length === 4 && w.every(Boolean), f + ': words for: ' + m[1]); } };
const LANGS = ['el', 'fr', 'de', 'es', 'it'], text = x => String(x?.__raw ?? x);

/* ---- 1. search ---- */
const n = { sugars_100g: 4, 'saturated-fat_100g': 1, salt_100g: 0.1, 'energy-kcal_100g': 90, carbohydrates_100g: 5, fat_100g: 2, proteins_100g: 8 }, r = (code, name, brand, cats) => ({ code, product_name: name, brands: brand, nutriscore_grade: 'b', categories_tags: cats, nutriments: n, countries_tags: ['en:greece'], unique_scans_n: 30, image_front_small_url: 'front_en.3.200.jpg' });
const many = (from, k, name, brand, cats) => Array.from({ length: k }, (_, i) => r(String(from + i), `${name} ${i + 1}`, brand, cats)), shop = L.openSearch(JSON.parse(JSON.stringify(L.packSearch([...many(5201000000000, 9, 'Γιαούρτι στραγγιστό', 'ΦΑΓΕ', ['en:yogurts']), ...many(3017620420000, 4, 'Nutella', 'Ferrero', ['en:spreads']), ...many(5449000000000, 5, 'Coca-Cola Zero', 'Coca-Cola', ['en:colas']), ...many(7622210000000, 4, 'Σοκολάτα γάλακτος', 'ΙΟΝ', ['en:chocolates'])], { market: 'greece', exportedAt: '2026-12-25' }))));
test('search: the four words of the report find what was meant, and the answer says which words it used', () => {
  for (const [q, used, first] of [['γιαουτρι', 'γιαούρτι', /Γιαούρτι/], ['yoghrt', '', /Γιαούρτι/], ['nuttela', '', /Nutella/], ['coca kola', '', /Coca-Cola/], ['σοκολτα', 'σοκολάτα', /Σοκολάτα/]]) { const a = shop.search(q); assert.ok(a.total >= 4, q + ' finds ' + a.total); assert.match(a.products[0].name, first, q); if (used) assert.equal(a.used, used, q); }
});
test('search: accents do not count, a right word is never corrected, the original spelling can be asked for', () => {
  for (const q of ['γιαουρτι', 'ΓΙΑΟΥΡΤΙ', 'γιαούρτι', 'nutella', 'coca cola']) { const a = shop.search(q); assert.ok(a.total >= 4, q); assert.ok(!a.used, q + ' stays as it is'); }
  const a = shop.search('γιαουτρι', { exact: true }); assert.equal(a.total, 0); assert.ok(!a.used); assert.equal(shop.search('zzyzxq').total, 0, 'nothing is invented for a word that is none');
});
test('search: how many wrong letters are forgiven, and never in numbers', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 12].map(S.reach), [0, 0, 1, 1, 2, 2]); assert.equal(S.mendText('γιαουτρι'), 'γιαούρτι'); assert.equal(S.mendText('7821'), ''); assert.equal(S.mendText('xqzvwk'), '');
  for (const [q, w] of [['joghrt', /jogh?urt/i], ['choclate', /chocolate/i], ['brochet', null]]) { const m = S.mendText(q); if (w) assert.match(m, w, q); }
});
test('search: only asked when next to nothing was found, no letter waits for it, and the page says what it did', () => {
  assert.equal(S.FEW, 3); assert.equal(S.worth({ cost: 1, hits: 40 }, 2), true); assert.equal(S.worth({ cost: 1, hits: 5 }, 2), false); assert.equal(S.worth({ cost: 2, hits: 400 }, 2), false);
  const s = read('assets/fs-search-v119.js'); assert.match(s, /Showing results for “\{q\}”\./); assert.match(s, /data-act="s:exact"|'s:exact'/); assert.match(s, /Did you mean “\{q\}”\?/); six('assets/fs-search-v119.js');
  assert.doesNotMatch(read('assets/fs-spell-v119.mjs'), /fetch\(|document\.|setTimeout/, 'pure: no request, no page');
});

test('search: when the source does not answer, the reason is in the language of the app', async () => {
  const keys = [...new Set([...read('assets/chunk-BIWX2LG4-v119.js').matchAll(/\bc\("((?:[^"\\]|\\.)+)"/g)].map(m => JSON.parse('"' + m[1] + '"')))]; assert.ok(keys.length > 8);
  for (const l of LANGS) { assert.equal(await C.f(l), l); assert.deepEqual(keys.filter(k => C.d(k) === k), [], l); } await C.f('en');
});

/* ---- 2. pictures ---- */
test('pictures: no white place before the picture is there, a smaller file before the drawing', () => {
  const rule = css.match(/\.n-ph\{[^}]*\}/)[0]; assert.match(rule, /background:var\(--soft\)/); assert.match(css, /\.n-ph img\{position:relative;z-index:1;opacity:0\}\.n-ph\.is-in\{background:#fff/); assert.ok(css.indexOf('.n-ph.is-in{background:#fff') > 0 && !/\.n-ph img\{[^}]*background:#fff/.test(css), 'white only behind a picture that has come');
  assert.match(css, /@media \(prefers-reduced-motion:no-preference\)\{\.n-ph img\{transition:opacity/);
  const at = 'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.633'; assert.equal(U.smaller(at + '.400.jpg'), at + '.200.jpg'); assert.equal(U.smaller(at + '.200.jpg'), at + '.100.jpg'); assert.equal(U.smaller(at + '.100.jpg'), ''); assert.equal(U.smaller('https://images.openfoodfacts.org/images/products/301/762/042/2003/12.400.jpg').endsWith('/12.100.jpg'), true); assert.equal(U.smaller('https://example.org/a.400.jpg'), '');
  const h = text(U.photo({ image: at + '.200.jpg' }, 'n-ph--xl', { large: true })); assert.match(h, /class="n-ph n-ph--xl "/); assert.match(h, /front_en\.633\.400\.jpg/); assert.match(text(U.photo({ image: '' })), /is-none/);
});

/* ---- 3. larger text ---- */
test('larger text keeps the search above the shelf in reading and visual order', () => {
  const h = read('assets/fs-home-v119.js');
  const [before, after] = h.slice(h.indexOf('export const welcome')).split('id="hq"');
  assert.match(before, /\$\{large\(\) \? '' : shelf\(items\)\}/); assert.match(after, /\$\{large\(\) \? shelf\(items\) : ''\}/);
  assert.match(css, /@media \(max-width:719px\)\{html\[data-big\] \.welcome\{grid-template-areas:"text" "acts" "shelf"/);
  assert.doesNotMatch(h, /getBoundingClientRect|\.before\(f\)|\.after\(f\)/);
  assert.match(css, /html\[data-big\] \.welcome-actions \.n-find\{flex-basis:100%\}/);
  assert.match(css, /@media \(max-width:15em\)\{\.n-shelf\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.n-dock a,html\[data-big\] \.n-dock a\{font-size:min\([\d.]+rem,[\d.]+vw\)/);
  for (const f of ['assets/app-V52SOTA1-v119.css', 'challenge/challenge.css']) assert.match(read(f), /\.skip\{[^}]*transform:translateY\(-1\d\d%\)/, f + ': a hidden link stays hidden at any size');
});

/* ---- 4. /challenge/ and /credits/ ---- */
const words = Object.fromEntries(await Promise.all(['challenge', 'credits'].flatMap(p => LANGS.map(async l => [p + '-' + l, (await load(`assets/pages-v1/${p}-${l}.mjs`)).default]))));
const marks = h => [...h.matchAll(/data-t(?:-label|-hint)?="([^"]+)"/g)].map(m => m[1]);
test('pages: every marked sentence, title and description stands in all five languages, and nothing else', () => {
  for (const p of ['challenge', 'credits']) {
    const h = read(p + '/index.html'), said = p === 'challenge' ? [...read('challenge/challenge.js').matchAll(/\bt\((?:'((?:[^'\\]|\\.)+)'|"([^"]+)")/g)].map(m => m[1] || m[2]).concat([...read('challenge/challenge.js').matchAll(/title:'([^']+)',tip:'([^']+)'/g)].flatMap(m => [m[1], m[2]])) : [], want = [...new Set(['title', 'description', ...marks(h), ...said])].sort();
    assert.ok(want.length > (p === 'challenge' ? 150 : 20)); for (const l of LANGS) { const w = words[p + '-' + l]; assert.deepEqual(Object.keys(w).sort(), want, p + ' ' + l); for (const [k, v] of Object.entries(w)) { assert.ok(v.trim(), k); assert.deepEqual([...v.matchAll(/\{\w+\}/g)].map(m => m[0]).sort(), [...k.matchAll(/\{\w+\}/g)].map(m => m[0]).sort(), `${p} ${l}: ${k}`); assert.doesNotMatch(v.replace(/<\d\/>|<(\d)>[^<]*<\/\1>/g, ''), /[<>]/, 'no markup in the words: ' + k); } }
    assert.match(h, /<html lang="en"/); assert.match(h, new RegExp(`<script src="/assets/pages-v1/lang\\.js" data-page="${p}"></script>`));
  }
});
test('pages: links and drawings inside a sentence are used once each, in every language', () => {
  const childrenAt = (h, at) => { let deep = 0, kids = 0; for (const t of h.slice(at).matchAll(/<(\/?)(\w+)[^>]*?(\/?)>/g)) { if (t[1]) { if (--deep < 0) return kids; } else { if (!deep) kids++; if (!t[3] && !/^(?:img|input|br)$/.test(t[2])) deep++; } } };
  for (const p of ['challenge', 'credits']) { const h = read(p + '/index.html'); for (const m of h.matchAll(/<(\w+) data-t="([^"]+)"[^>]*>/g)) { const kids = childrenAt(h, m.index + m[0].length); for (const l of LANGS) { const holes = [...words[p + '-' + l][m[2]].matchAll(/<(\d)(?:\/)?>/g)].map(x => Number(x[1])).sort((a, b) => a - b); assert.deepEqual(holes, Array.from({ length: kids }, (_, i) => i), `${p} ${l} ${m[2]}`); } } }
});
test('pages: the licence sentence and the sources stay in every language', () => {
  for (const l of LANGS) { const w = words['credits-' + l]; assert.match(w.products1, /Open Food Facts/); assert.match(w.products1, /Open Database License \(ODbL\)/); assert.match(w.photos, /CC BY-SA/); assert.match(w.fresh, /FoodData Central/); assert.match(words['challenge-' + l].source, /Open Food Facts[\s\S]*Open Database License \(ODbL\)/); }
});
const language = (profile, langs) => { const page = { style: {}, lang: 'en' }, ctx = { window: {}, localStorage: { getItem: () => profile }, navigator: { languages: langs }, document: { documentElement: page, currentScript: { dataset: { page: 'credits' }, src: 'https://x.test/assets/pages-v1/lang.js' }, readyState: 'loading', addEventListener() {} }, setTimeout: () => 0, clearTimeout() {}, URL, Promise }, asked = []; ctx.globalThis = ctx; vm.runInNewContext(read('assets/pages-v1/lang.js').replace('import(new URL', 'ask(new URL'), Object.assign(ctx, { ask: u => { asked.push(u); return new Promise(() => {}); } })); return [asked[0]?.replace('https://x.test/assets/pages-v1/', '') || '', page.style.visibility || 'shown']; };
test('pages: the language chosen in the app, else the browser; English asks for nothing and never waits', () => {
  assert.deepEqual(language('{"language":"de"}', ['el-GR']), ['credits-de.mjs', 'hidden']); assert.deepEqual(language(null, ['el-GR', 'en']), ['credits-el.mjs', 'hidden']); assert.deepEqual(language('{"language":""}', ['pt-PT', 'it']), ['credits-it.mjs', 'hidden']); assert.deepEqual(language('{"language":"en"}', ['el']), ['', 'shown']); assert.deepEqual(language('broken', ['ja']), ['', 'shown']);
  assert.match(read('assets/pages-v1/lang.js'), /setTimeout\(show, 1500\)/, 'the page never stays hidden');
});
test('pages: the challenge assets exist (cached on demand when opened), and its number field accepts hyphens', () => {
  const sw = read('sw.js'), h = read('challenge/index.html');
  for (const u of [...h.matchAll(/(?:href|src)="(\/challenge\/[^"]+\?v=\d+)"/g)].map(m => m[1])) assert.ok(fs.existsSync(path.join(ROOT, u.split('?')[0])), u);
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/pages-v1/lang.js')));
  assert.match(sw, /caches\.open\(CACHE_KEY\)\.then\(c => c\.put\(request, copy\)\)/, 'challenge assets cache on first visit');
  const re = new RegExp('^(?:' + h.match(/pattern="([^"]+)"/)[1] + ')$', 'v'); assert.ok(re.test('3017-6204 22003')); assert.ok(!re.test('abc'));
});

/* ---- 5. fresh foods ---- */
test('fresh foods: name and portion in all six languages, found by them, never the English one by accident', () => {
  for (const f of F.FOODS) { for (const k of [f.en, f.len]) { const w = WORDS[k]; assert.ok(Array.isArray(w) && w.length === 4 && w.every(Boolean), f.id + ': ' + k); } }
  const i = ['fr', 'de', 'es', 'it'], id = (l, q) => F.findFoods(q, 4, f => WORDS[f.en][i.indexOf(l)])[0]?.id; assert.equal(id('de', 'apfel'), 'apple'); assert.equal(id('fr', 'pomme'), 'apple'); assert.equal(id('es', 'manzana'), 'apple'); assert.equal(id('it', 'mela'), 'apple'); assert.ok(F.FOODS.filter(f => WORDS[f.en][1] === f.en).length <= 12, 'German has its own words');
});

/* ---- 6. numbers ---- */
test('numbers: a comma in five languages, a dot in English, on every screen that shows one', async () => {
  const E = await load('assets/domain-v119.mjs');
  for (const [l, want] of [['el', '0,11'], ['fr', '0,11'], ['de', '0,11'], ['es', '0,11'], ['it', '0,11'], ['en', '0.11']]) {
    assert.equal(await C.f(l), l); assert.equal(C.r(0.11), want, l + ' chunk'); assert.equal(U.num(0.11, 2), want, l + ' fs-ui'); assert.match(U.grams(0.11), new RegExp('^' + want.replace('.', '\\.')), l + ' grams'); if (E.figure) assert.equal(E.figure(0.11), want, l + ' engine');
    assert.equal(globalThis.__fsAmount('1.5 L'), l === 'en' ? '1.5 L' : '1,5 L', l); assert.equal(globalThis.__fsAmount('2,5 kg'), l === 'en' ? '2.5 kg' : '2,5 kg', l); assert.equal(globalThis.__fsAmount('1.000 g'), '1.000 g', 'a thousand stays');
  }
  for (const f of ['fs-report-v119.js', 'chunk-I3TRV521-v119.js', 'chunk-2OB4V521-v119.js', 'chunk-AHTU2MHF-v119.js', 'chunk-AMKGV521-v119.js', 'domain-v119.mjs']) assert.match(read('assets/' + f), /__fsLocale|__fsAmount/, f);
  const challenge = read('challenge/challenge.js'); assert.match(challenge, /toLocaleString\(page\?\.locale/); assert.doesNotMatch(challenge, /toLocaleString\('en'|toFixed\(/);
});
