/* 109.0.0: the rules behind the new screens (answer, better choice, list, day), saved data of 108.8, words, shell files and the health numbers. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, read, bundleDir, inBundle } from './helpers.mjs';
const load = f => import(pathToFileURL(path.join(ROOT, f)).href);
const C = await load('assets/fs-core-v119.mjs'), F = await load('assets/fs-foods-v119.mjs'), { WORDS } = await load('assets/fs-words-v119.mjs');
const nu = (o = {}) => ({ kcal: 100, protein: 5, carbohydrates: 10, sugars: 3, fat: 2, saturatedFat: 1, salt: 0.2, fiber: 1, ...o });
const P = (o = {}) => ({ barcode: '5200000000001', name: 'Test food', brand: 'Brand', basis: 'g', categories: [], additives: [], nutrition: nu(), ...o });
const me = (...needs) => C.cleanMe({ needs });
const NEW = fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^fs-.*-v119\.(m?js|css)$/.test(f));

test('health limits: the published numbers, for adults and by age for children', () => {
  assert.deepEqual(C.limitsFor(me()), { salt: 5, sugar: 50, plants: 400, fiber: 25, sat: 20, protein: 50, kcal: 2000, child: false });
  const kid = age => C.limitsFor(C.cleanMe({ needs: ['child'], age }));
  assert.deepEqual([kid('2-3').salt, kid('4-6').salt, kid('7-10').salt], [1.1 * 2.5, 1.3 * 2.5, 1.7 * 2.5]);
  assert.deepEqual([kid('2-3').sugar, kid('4-6').sugar, kid('7-10').sugar], [null, 19, 24]);
  assert.deepEqual([kid('4-6').plants, kid('7-10').plants, kid('7-10').fiber], [250, 350, 21]);
});
test('low / medium / high: per 100 g, per 100 ml and per portion', () => {
  const b = (basis, key, v, x = {}) => C.bandOf({ basis, nutrition: { [key]: v }, ...x }, key);
  assert.equal(b('g', 'salt', 0.3), 'low'); assert.equal(b('g', 'salt', 0.31), 'medium'); assert.equal(b('g', 'salt', 1.5), 'medium'); assert.equal(b('g', 'salt', 1.51), 'high');
  assert.equal(b('g', 'sugars', 22.6), 'high'); assert.equal(b('ml', 'sugars', 11.3), 'high'); assert.equal(b('ml', 'sugars', 10.6, { servingAmount: 330, servingUnit: 'ml' }), 'high', 'a can of cola holds 35 g');
  assert.equal(b('g', 'salt', null), 'unknown'); assert.equal(b('g', 'salt', -1), 'unknown');
});
test('the answer: an allergen always wins over a good grade, and no answer ever says safe', () => {
  const v = C.judge({ product: P(), grade: 'A', check: { status: 'conflict', conflicts: [{ key: 'gluten', kind: 'allergen', via: 'declared' }] }, me: me() });
  assert.equal(v.tone, 'stop'); assert.equal(v.head, 'stopAllergen'); assert.deepEqual(v.points, []);
  const t = C.judge({ product: P(), grade: 'A', check: { status: 'conflict', conflicts: [{ key: 'milk', kind: 'allergen', via: 'traces' }] }, me: me() }); assert.equal(t.head, 'traces'); assert.equal(t.tone, 'care');
  assert.equal(C.judge({ product: P(), grade: 'A', check: { status: 'unknown', conflicts: [] }, me: me() }).label.state, 'unknown');
  for (const f of NEW.filter(f => /js$/.test(f))) assert.doesNotMatch(read('assets/' + f), /\bis safe\b|safe for you|safe to eat|ασφαλές για|είναι ασφαλές/i, f);
});
test('the answer follows the person: salt for blood pressure, sugar for diabetes, protein for muscle', () => {
  const salty = P({ nutrition: nu({ salt: 2 }) });
  assert.equal(C.judge({ product: salty, grade: 'B', me: me() }).head, 'gradeB'); const v = C.judge({ product: salty, grade: 'B', me: me('salt') }); assert.equal(v.head, 'careSalt'); assert.equal(v.points[0].key, 'salt'); assert.equal(v.vars.good, true);
  assert.equal(C.judge({ product: P({ nutrition: nu({ sugars: 30, carbohydrates: 40 }) }), grade: 'C', me: me('sugar') }).head, 'careSugar');
  assert.ok(C.judge({ product: P(), grade: 'A', me: me('sugar') }).points.some(x => x.key === 'carbohydrates'), 'carbohydrates are always shown');
  assert.equal(C.judge({ product: P({ nutrition: nu({ protein: 20 }) }), grade: 'B', me: me('muscle') }).points[0].key, 'protein');
});
test('unknown stays unknown', () => {
  assert.equal(C.judge({ product: P(), grade: null, me: me() }).head, 'noGrade'); assert.equal(C.judge({ product: P(), grade: null, held: true, me: me() }).head, 'held');
  assert.equal(C.judge({ product: P({ nutrition: nu({ salt: null }) }), grade: 'A', me: me('salt') }).points[0].band, 'unknown');
  assert.equal(C.contents({ sugars: null }, 100).cubes, null); assert.equal(C.dayTotals([C.eatPack(P({ nutrition: nu({ salt: null }) }), 100, { day: '2026-12-23', at: 1 })]).miss.salt, 1);
});
test('a better choice is offered only when it is better for this person', () => {
  const base = P({ nutrition: nu({ salt: 1.2, sugars: 20 }) }), cand = P({ barcode: '5200000000002', nutrition: nu({ salt: 0.4, sugars: 5 }) }), s = o => C.swapScore({ base, baseGrade: 'D', cand, grade: 'B', me: me(), ...o });
  assert.ok(s() > 0); assert.equal(s({ grade: 'E' }), null, 'never a lower letter'); assert.equal(s({ grade: 'D' }), null, 'the same letter is not better');
  assert.equal(s({ check: { status: 'unknown' } }), null, 'an unclear record is never offered to somebody with an allergy');
  assert.equal(s({ me: me('salt'), cand: P({ nutrition: nu({ salt: 1.6 }) }) }), null, 'never more salt for blood pressure'); assert.equal(s({ cand: P({ basis: 'ml' }) }), null); assert.equal(s({ cand: P({ name: 'Молоко' }) }), null);
  assert.ok(s({ baseGrade: 'A', grade: 'B', fits: true }) !== null); assert.equal(s({ baseGrade: 'A', grade: 'C', fits: true }), null);
});
test('gluten: a replacement needs the package’s own gluten-free claim and an ingredient list', () => { const t = read('assets/fs-better-v119.js'); assert.match(t, /gluten-free\|no-gluten/); assert.match(t, /if \(\(clash \|\| silent\(base\)\) && !names\(product, \{ avoids: avoided\(\) \}\)\) return null;/); });
test('differences tell both sides', () => { const d = C.differences(P({ nutrition: nu({ kcal: 280, sugars: 50, carbohydrates: 60, protein: 5 }) }), P({ nutrition: nu({ kcal: 150, sugars: 5, fat: 10, saturatedFat: 4 }) }), 100); assert.equal(d[0].key, 'sugar'); assert.ok(d[0].better); assert.ok(d.some(x => x.key === 'sat' && !x.better)); });
test('portions: the pack’s own first, no two that are nearly the same', () => {
  const l = C.portions(P({ servingAmount: 85, servingUnit: 'g', quantity: '500 g', categories: ['en:pastas'], nutrition: nu({ kcal: 350 }) })); assert.deepEqual(l.map(x => x.amount), [85, 100, 500].concat([]).slice(0, l.length)); assert.equal(l[0].kind, 'serving');
  assert.equal(C.packAmount('6 x 330 ml').count, 6); assert.equal(C.packAmount('1,5 l').amount, 1500);
});
test('the list: 108.8 swap list and price basket come across once, with names and amounts', () => {
  const l = C.listFromOld([{ code: '5200000000001', name: 'Oats', brand: 'X', grade: 'A', forName: 'Sugar flakes', at: 5 }], [{ barcode: '5200000000009', name: 'Milk', quantity: 3 }, { barcode: 'bad' }], 9);
  assert.equal(l.length, 2); assert.equal(l.find(i => i.ref === '5200000000009').qty, 3); assert.equal(l.find(i => i.ref === '5200000000001').was, 'Sugar flakes');
  const t = C.trolley([...l, C.cleanItem({ kind: 'fresh', ref: 'apple', name: 'Apple' }), C.cleanItem({ kind: 'note', ref: 'x', name: 'x' })]); assert.deepEqual([t.n, t.good, t.known, t.g.none], [3, 2, 2, 1]);
  assert.equal(C.addItem(C.addItem([], { kind: 'pack', ref: '1' }), { kind: 'pack', ref: '1' }).length, 1); assert.equal(C.cleanItem({ kind: 'pack', ref: '1', image: 'javascript:alert(1)' }).image, '');
});
test('the day: both older diaries are read, bad rows are skipped', () => {
  const o = C.fromOldDiaries([{ id: 1, day: '2026-12-20', at: 1, barcode: '5200000000001', name: 'A', amount: 50, unit: 'g', nutrients: { salt: 1 } }, null, {}], [{ at: 7, day: '2026-12-21', barcode: '5200000000002', name: 'B', grams: 200, salt: 0.5, sugars: 10 }]);
  assert.equal(o.length, 2); assert.equal(o[0].n.salt, 1); assert.equal(o[1].n.salt, 1); assert.equal(o[1].n.sugars, 20); assert.deepEqual(C.needsFromLens(['lowsalt', 'lowsugar', 'zzz']), ['salt', 'sugar']);
});
test('the day: pulses count once, potatoes do not count, empty days are not failures', () => {
  const eat = (id, a, day = '2026-12-23') => C.eatFresh(F.foodOf(id), a, { day, at: 1, name: id });
  assert.equal(C.dayTotals([eat('lentils', 400)]).portions, 1); assert.equal(C.dayTotals([eat('apple', 160)]).portions, 2); assert.equal(C.dayTotals([eat('potato', 300)]).portions, 0);
  const w = C.week([eat('apple', 160)], '2026-12-23'); assert.equal(w.noted, 1); assert.equal(w.portions, 2, 'the average is over noted days'); assert.equal(C.shiftDay('2026-03-29', 1), '2026-03-30');
  assert.doesNotMatch(read('assets/fs-day-v119.js'), /streak|σερί|you failed|απέτυχες/i); assert.equal(C.cleanMe({}).kcal, false, 'calories are hidden until asked for');
});
test('fresh foods: every one has numbers, a source record, both names and an amount; the allergy check knows them', () => {
  assert.ok(F.FOODS.length >= 60); for (const f of F.FOODS) { assert.ok(f.el && f.en && f.lel && f.len && f.amount > 0, f.id); assert.match(F.fdcURL(f), /^https:\/\/fdc\.nal\.usda\.gov\//); assert.ok(C.finite(f.n.kcal) && f.n.kcal <= 905, f.id); const n = f.n; if (C.finite(n.sugars) && C.finite(n.carbohydrates)) assert.ok(n.sugars <= n.carbohydrates + 0.6, f.id + ' sugars'); if (C.finite(n.saturatedFat)) assert.ok(n.saturatedFat <= n.fat + 0.1, f.id + ' fat'); }
  assert.deepEqual(F.clash(F.foodOf('egg'), { avoids: ['eggs'], diet: 'none' }), ['eggs']); assert.ok(F.clash(F.foodOf('egg'), { avoids: [], diet: 'vegan' }).length); assert.equal(F.clash(F.foodOf('apple'), { avoids: ['milk', 'gluten'], diet: 'vegan' }).length, 0);
});
test('suggestions respect allergies, diets and small children', () => {
  const g = (avoids, diet = 'none', m = me()) => F.notFor({ avoids, diet }, m); assert.deepEqual(g([]), []); assert.ok(g(['fish']).includes('fish')); assert.ok(g([], 'vegetarian').includes('fish')); assert.ok(g(['nuts']).includes('nuts')); assert.ok(g([], 'none', C.cleanMe({ needs: ['child'], age: '4-6' })).includes('nuts'));
  for (const [a, bad] of [['milk', 'yogurt'], ['eggs', 'egg'], ['gluten', 'wholebread'], ['fish', 'seabass'], ['nuts', 'walnuts']]) assert.ok(!F.quickFor({ avoids: [a], diet: 'none' }, me()).some(f => f.id === bad), a);
  const w = { pulse: 3, fish: 0, nuts: 0 }, t = C.dayTotals([C.eatFresh(F.foodOf('apple'), 500, { day: '2026-12-23', at: 1, name: 'a' })]); assert.equal(C.nextStep(t, w, C.limitsFor(me()), me(), ['fish']), 'fine'); assert.equal(C.nextStep(t, w, C.limitsFor(me()), me()), 'fish');
});
test('words: every sentence exists in French, German, Spanish and Italian with the same blanks', () => {
  const want = new Set(); for (const f of NEW.filter(f => /js$/.test(f) && !/words|know|fs-local/.test(f))) for (const m of read('assets/' + f).matchAll(/(?<![\w$.])(?:[su]\(|\[)\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g)) if (/[Α-ωά-ώ]/.test(m[2]) && !/[Α-ω]/.test(m[1])) { want.add(m[1].replace(/\\'/g, "'")); assert.deepEqual((m[1].match(/\{\w+\}/g) || []).map(x => x.toLowerCase()).sort(), (m[2].match(/\{\w+\}/g) || []).map(x => x.toLowerCase()).sort(), m[1]); /* {W} is {w} at the start of a sentence */ }
  assert.ok(want.size > 400); const slots = x => (x.match(/\{\w+\}/g) || []).sort().join(); for (const k of want) { assert.equal(WORDS[k]?.length, 4, k); for (const x of WORDS[k]) assert.equal(slots(x), slots(k), k); }
});
test('shell: one stylesheet, one script, nothing written as a style attribute, everything precached exists', async () => {
  const h = read('index.html'); assert.equal((h.match(/rel="stylesheet"/g) || []).length, 1); assert.ok(bundleDir(), 'the page loads the bundle'); assert.match(h, /<link rel="canonical" href="https:\/\/food-scan\.gearuptofit\.com\//);
  for (const f of NEW.filter(f => /js$/.test(f))) assert.doesNotMatch(read('assets/' + f), /<[a-z][^>`]*\sstyle="/, f + ' (the site’s CSP blocks style attributes)');
  const sw = read('sw.js'); for (const f of NEW) assert.ok(sw.includes(`'/assets/${f}'`) || await inBundle('assets/' + f), f + ' works offline');
});
test('the daily outcome count is the same as before: no id, not under Do Not Track, once', () => { const t = read('assets/fs-product-v119.js'), i = t.indexOf('function outcome('); const f = t.slice(i, i + 1600); assert.match(f, /doNotTrack === '1'/); assert.match(f, /globalPrivacyControl === true/); assert.match(f, /\{ barcode: code, grade, price, photo:/); assert.match(read('prices/native-v83.js'), /__fsCounted/); });

test('a Greek search for food without gluten asks the database in words it knows; other searches are untouched', async () => {
  const { searchWords, GLUTEN_FREE } = await import('../assets/fs-core-v119.mjs');
  assert.equal(searchWords('μακαρόνια χωρίς γλουτένη'), 'gluten free pasta'); assert.equal(searchWords(' Ψωμί  χωρίς γλουτένη '), 'gluten free bread');
  for (const v of ['γιαούρτι', 'χωρίς γλουτένη', 'σοκολάτα χωρίς γλουτένη', 'gluten free pasta', '']) assert.equal(searchWords(v), v);
  assert.ok(GLUTEN_FREE.every(x => x.length === 3 && x[1] && x[2]));
});

test('the privacy sentence says that lookups leave the device', async () => {
  const t = read('assets/fs-me-v119.js'); assert.match(t, /we send only its barcode or the words you type/); assert.match(t, /στέλνουμε μόνο τον κωδικό του ή τις λέξεις που γράφεις/); assert.doesNotMatch(t, /nothing about your foods/);
});

test('shop links, live prices and guides go to the same addresses as 108.8.0, and stay near the top', async () => {
  const L = await load('assets/fs-links-v119.mjs'), old = read('assets/chunk-I3TRV521-v119.js'), oa = Function('return ' + /oa = (\{ "united-kingdom"[\s\S]*?\})(?:, ga)/.exec(old)[1])();
  assert.deepEqual({ ...L.AMAZON }, oa); assert.match(L.amazonURL({ name: 'A b', brand: 'C, D' }, 'greece'), /^https:\/\/www\.amazon\.de\/s\?k=C%20A%20b$/); assert.match(L.amazonURL({ name: 'x' }, ''), /amazon\.com\/s\?k=x&tag=papalex-20$/);
  const { liveSearchURL } = await load('prices/market-v83.mjs'); for (const c of ['3017620422003', '0049000028911', '96385074', '00012345678905']) assert.equal(L.liveURL(c), liveSearchURL(c));
  const { a: urls } = await load('assets/chunk-LGF5RK5L-v119.js'); for (const [k, g] of Object.entries(L.GUIDES)) assert.equal(g[0], urls[k], k);
  assert.equal(L.guidesFor({ barcode: '3017620422003' })[0], 'nutella'); assert.ok(L.guidesFor({ labels: ['en:vegan'] }).includes('vegan'));
  const p = read('assets/fs-product-v119.js'), h = read('assets/fs-home-v119.js'), m = read('assets/fs-me-v119.js'); assert.ok(p.indexOf('data-price></p>') < p.indexOf('data-shelf></div>')); assert.ok(p.indexOf('n-pro__share') < p.indexOf('class="n-say"'));
  assert.match(read('assets/fs-links-v119.mjs'), /rel="noopener noreferrer sponsored"/); assert.match(h, /guideLines\(\['nutella', 'scanner', 'calculators', 'plan'\]\)/); assert.match(h, /data-act="me:save"/); assert.match(m, /data-act="me:save"/);
});

test('the day never asks for lentils or fish on the day it was eaten', () => {
  const l = C.eatFresh(F.foodOf('lentils'), 200, { day: '2026-12-23', at: 1, name: 'l' }), a = C.eatFresh(F.foodOf('apple'), 400, { day: '2026-12-23', at: 2, name: 'a' }), lim = C.limitsFor(me());
  assert.equal(C.nextStep(C.dayTotals([l, a]), { pulse: 1, fish: 2 }, lim), 'fine'); assert.equal(C.nextStep(C.dayTotals([a]), { pulse: 1, fish: 2 }, lim), 'pulse');
});

test('the comparison lab stays on the compare page and in the full report, and out of the first load', () => {
  const app = read('assets/fs-app-v119.js'), html = read('index.html'); assert.equal((app.match(/import\('\.\/fs-lab-v119\.mjs'\)/g) || []).length, 2);
  assert.ok(!/fs-lab|swap-impact|daily-v98/.test(html)); assert.match(read('assets/fs-lab-v119.mjs'), /mountImpact/);
});

test('credit to Open Food Facts, with both licences as links, sits where the data is shown', () => {
  const l = read('assets/fs-links-v119.mjs'); for (const u of ['https://world.openfoodfacts.org', 'https://opendatacommons.org/licenses/odbl/1.0/', 'https://creativecommons.org/licenses/by-sa/3.0/']) assert.ok(l.includes(u), u);
  for (const f of ['product', 'search', 'home', 'list', 'day']) assert.match(read('assets/fs-' + f + '-v119.js'), /\bcredit\(/, f); assert.match(read('assets/fs-lab-v119.mjs'), /credit\(/);
  assert.match(read('assets/fs-product-v119.js'), /credit\(p\.barcode\)/, 'one food links to its own page'); assert.match(read('assets/fs-report-v119.js'), /ODbL · CC BY-SA 3\.0/);
  for (const f of ['challenge/index.html', 'prices/prices-v83.js']) assert.ok(read(f).includes('opendatacommons.org/licenses/odbl'), f);
});

test('what the person watches comes first, and a high value is never hidden', () => {
  const spread = P({ nutrition: nu({ sugars: 56.3, saturatedFat: 10.6, salt: 0.107, protein: 6.3 }) });
  const keys = (...needs) => C.judge({ product: spread, grade: 'E', me: me(...needs) }).points.map(x => x.key);
  assert.equal(keys('salt')[0], 'salt'); assert.equal(keys('sugar')[0], 'sugars'); assert.equal(keys('muscle')[0], 'protein');
  for (const needs of [[], ['salt'], ['child'], ['child', 'muscle'], ['salt', 'sugar', 'muscle']]) for (const bad of ['sugars', 'saturatedFat']) assert.ok(keys(...needs).includes(bad), bad + ' for ' + needs);
});
