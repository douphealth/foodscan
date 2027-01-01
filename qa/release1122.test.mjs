/* 112.0.2: the first two minutes on a phone. Numbers typed by hand, Back, the plain sentence on the card, the first screen, the scan screen without a camera. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, read } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const load = f => import(pathToFileURL(path.join(ROOT, f)).href), G = await load('assets/fs-digits-v119.mjs'), K = await load('assets/fs-card-v119.js'), { WORDS } = await load('assets/fs-words-v119.mjs'), css = read('assets/fs-v119.css');
const six = f => { for (const m of read(f).matchAll(/\b[us]\('((?:[^'\\]|\\.)+)',/g)) { const w = WORDS[m[1]]; assert.ok(Array.isArray(w) && w.length === 4 && w.every(Boolean), f + ': words for: ' + m[1]); } };

test('digits: groups and hyphens are a number, words are not', () => {
  assert.equal(G.typed(' 3017 6204-22003 '), '3017620422003'); assert.equal(G.typed('3 017620 422003'), '3017620422003'); for (const v of ['', 'yogurt', '100%', '7up', null, undefined, '3.5']) assert.equal(G.typed(v), '', String(v));
  for (const d of ['3017620422003', '5200040119112', '5449000000996', '20724696', '036000291452']) assert.equal(G.wrongDigits(d), '', d);
  assert.match(G.wrongDigits('5200040119113'), /One of the digits looks wrong/); assert.match(G.wrongDigits('30176204220'), /Digits so far: 11\. A barcode has 8, 12, 13 or 14/); assert.match(G.wrongDigits(''), /Type the numbers/); six('assets/fs-digits-v119.mjs');
});
test('every field that takes a barcode asks the same rule', () => {
  for (const f of ['fs-home-v119.js', 'fs-search-v119.js', 'fs-scan-v119.js', 'fs-product-v119.js']) assert.match(read('assets/' + f), /from '\.\/fs-digits-v119\.mjs'/, f);
  for (const f of ['fs-home-v119.js', 'fs-search-v119.js']) assert.doesNotMatch(read('assets/' + f), /\\d\{12,14\}/, f + ' has no second rule');
  const p = read('assets/fs-product-v119.js'), m = p.slice(p.indexOf('function missing(e)')); assert.ok(m.indexOf('if (!codeOk(code))') < m.indexOf('n:again'), 'a wrong number is corrected, not asked again'); assert.match(m, /id="redo"[^>]*value="\$\{code\}"/);
  const s = read('assets/fs-search-v119.js'); assert.match(s, /if \(!typed\(input\.value\)\) go\(input\.value\)/, 'no jump while a number is being typed'); assert.ok(s.indexOf('if (d.length > 5)') < s.indexOf('await get(v, more'), 'no question to the source for half a barcode');
});
test('Back: every entry has a number, nobody wipes it, a sheet closes first', () => {
  const a = read('assets/fs-app-v119.js'); assert.match(a, /history\.replaceState\(\{ \.\.\.history\.state, fs: k \}, ''\)/); assert.match(a, /if \(n < here && document\.body\.classList\.contains\('has-sheet'\)\) \{ closeSheet\(\); stay = true; history\.forward\(\); return; \}/); assert.match(a, /if \(y\) settle\(y, c\.signal\)/);
  for (const f of ['fs-search-v119.js', 'fs-list-v119.js']) assert.doesNotMatch(read('assets/' + f), /history\.replaceState\(null/, f);
  const s = read('assets/fs-search-v119.js'); assert.match(s, /const who = \(\) => \[country, anyMust\(\), lang\(\)\]\.join\(\)/, 'another country, language or allergy asks again'); assert.match(s, /flag: rowLine\(p\)/, 'warnings are worked out when the rows are drawn, also for kept ones');
});
test('the card says in plain words what moves the letter, and only what the calculation says', () => {
  const an = (n, p = []) => ({ negative: { points: 9, items: n.map(([id, points]) => ({ id, points })) }, positive: { points: 2, items: p.map(([id, points]) => ({ id, points })) } });
  assert.equal(K.plainWhy({ grade: 'E', anatomy: an([['energy', 6], ['sugars', 15], ['saturated_fat', 10], ['salt', 0]]) }), 'Pulled down by: sugar and saturated fat');
  assert.equal(K.plainWhy({ grade: 'D', anatomy: an([['salt', 14], ['energy', 2]]) }), 'Pulled down by: salt', 'what weighs less than half of the first is not named');
  assert.equal(K.plainWhy({ grade: 'A', anatomy: an([['energy', 4]], [['fiber', 5], ['proteins', 4], ['fruits_vegetables_legumes', 0]]) }), 'Lifted by: fibre and protein'); assert.equal(K.plainWhy({ grade: 'B', anatomy: an([['energy', 1]]) }), 'Very little pulls it down');
  assert.equal(K.plainWhy({ grade: 'C', anatomy: null }), ''); assert.equal(K.plainWhy({ grade: null }), ''); assert.equal(K.plainWhy({ grade: 'E', anatomy: an([['energy_from_saturated_fat', 8], ['saturated_fat_ratio', 9]]) }), 'Pulled down by: saturated fat', 'said once');
  const pod = x => String(K.pointsPod(x, false)?.__raw ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), t = pod({ grade: 'E', score: 31, anatomy: an([['sugars', 15]]) }); assert.match(t, /Pulled down by: sugar 31 points, fewer is better/); assert.doesNotMatch(t, /against/); assert.match(String(K.pointsPod({ grade: 'E', score: 31, anatomy: an([['sugars', 15]]) }, false).__raw), /data-act="n:why"/, 'the points are one tap away');
  assert.match(pod({ grade: 'C', score: 7, anatomy: null }), /7 points fewer is better/);
});
test('a long amount and its word fit one tile', () => {
  const t = (salt, basis = 'g') => String(K.tiles({ basis, nutrition: { sugars: 1, saturatedFat: 1, salt, kcal: 1 } }).__raw).split('<button').find(x => x.includes('data-arg="salt"')); assert.match(t(0.48), /is-tight/); assert.doesNotMatch(t(1), /is-tight/); assert.match(css, /\.gc-tile\.is-tight em\{font-size:\.875rem\}/);
});
test('phone: the search field stands above the bar, the round button leaves the numbers of a food free', () => {
  const h = read('assets/fs-home-v119.js');
  assert.match(h, /class="welcome-actions"[\s\S]+?href="#\/scan"[\s\S]+?id="hq"/);
  assert.match(css, /@media \(max-height:480px\) and \(orientation:landscape\)\{\.f-shelf\{height:calc\(100vh - \d+px\)/);
  assert.doesNotMatch(css, /\.welcome-actions[^{]*\{[^}]*display:none/);
  assert.match(css, /body:is\(\[data-route=product\],\[data-route=fresh\],\[data-route=compare\],\[data-route=demo\]\) \.n-dock \.n-dock__scan>span\{[^}]*box-shadow:none\}/); assert.match(css, /@media \(max-width:899px\)\{\.no-cam \.d-panel\{flex:1 1 auto;max-height:none\}\}/);
});
test('scan without a camera says what can be done; the sources are one tap away', () => {
  assert.match(read('assets/fs-scan-v119.js'), /classList\.contains\('no-cam'\) \? u\('Type the numbers, choose a photo/); for (const f of ['fs-home-v119.js', 'fs-me-v119.js']) assert.match(read('assets/' + f), /href="\/credits\/"/, f);
  for (const w of ['Type the numbers, choose a photo of the barcode, or search by name.', 'Where the data comes from', 'Check the numbers']) assert.equal(WORDS[w]?.length, 4, w);
});
