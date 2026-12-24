/* 110: the shelf, numbers that do not look right, ingredients, corrections, household, purchases. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const store = new Map(); globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.document ||= { getElementById: () => null, querySelector: () => null, documentElement: { lang: 'el', dataset: {} }, addEventListener() {} }; globalThis.addEventListener ||= () => {}; globalThis.dispatchEvent ||= () => true; globalThis.CustomEvent ||= class { constructor(t, o) { this.type = t; this.detail = o?.detail; } }; globalThis.matchMedia ||= () => ({ matches: false });
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), A = f => import('../assets/' + f);
const S = await A('fs-shelf-v117.mjs'), C = await A('fs-core-v117.mjs'), F = await A('fs-fast-v117.mjs'), K = await A('fs-know-v117.mjs'), M = await A('fs-kinds-v117.mjs'), ST = await A('fs-store-v117.mjs');
const N = o => ({ kj: null, kcal: null, fat: 5, saturatedFat: 1, carbohydrates: 60, sugars: 10, fiber: 8, protein: 10, salt: 0.3, ...o });
const P = (code, n = {}, o = {}) => ({ barcode: String(code), name: 'x', brand: 'b', basis: 'g', categories: ['en:breakfast-cereals'], nutrition: N(n), ...o });
const X = (p, grade, family = 'cereal', me = C.cleanMe()) => ({ product: p, grade, score: null, held: false, family, gaps: [], verdict: C.judge({ product: p, grade, me }) });
const why = (p, f) => S.doubts(p, f).map(d => d.why);

test('numbers that cannot be true are marked', () => {
  assert.ok(why(P(1, { sugars: 130, carbohydrates: 140 }), 'cereal').includes('over100')); assert.ok(why(P(1, { saturatedFat: 9 }), 'cereal').includes('part')); assert.ok(why(P(1, { carbohydrates: 70, sugars: 80 }), 'cereal').includes('part'));
  assert.ok(why(P(1, { fat: 50, carbohydrates: 60, protein: 20 }), 'cereal').includes('sum')); assert.ok(why(P(1, { kcal: 90, kj: 377 }), 'cereal').includes('energy')); assert.ok(why(P(1, { fiber: 6.2 }, { categories: ['en:yogurts'] }), 'yogurt').length, 'fibre in a plain yogurt');
});
test('true but unusual numbers are left alone', () => {
  assert.deepEqual(why(P(1, { kj: 1790, kcal: 428, fat: 18, saturatedFat: 2, carbohydrates: 48, sugars: 5, fiber: 24, protein: 7.5, salt: 0.15 }), 'cereal'), [], 'the oat clusters with 24 g fibre, read on the pack');
  assert.deepEqual(why(P(1, { kj: 3700, kcal: 900, fat: 100, saturatedFat: 14, carbohydrates: 0, sugars: 0, fiber: 0, protein: 0, salt: 0 }), 'oil'), []); assert.deepEqual(why(P(1, { kj: null, kcal: 0, fat: 0, saturatedFat: 0, carbohydrates: 0, sugars: 0, fiber: 0, protein: 0, salt: 0 }), 'water'), []);
});
test('a doubtful number never decides: it is taken out and the food has no place in the order', () => {
  const p = P(11111111, { sugars: 80, carbohydrates: 60 }), d = S.doubts(p, 'cereal'), t = S.trusted(p, d); assert.ok(d.length); assert.ok(d.some(x => x.k === '*') ? Object.values(t.nutrition).every(v => v === null) : t.nutrition.sugars === null);
  const bad = { ...X(p, 'A'), gaps: undefined, doubts: d }, r = S.rankShelf([bad, X(P(22222222), 'C'), X(P(33333333, { sugars: 25 }), 'D')], C.cleanMe()); const g = r.find(x => x.ranked?.length) || r[0]; assert.notEqual(g.best?.product.barcode, '11111111');
});
test('the shelf: the better one first, never a winner across kinds or from one food', () => {
  const r = S.rankShelf([X(P(22222222, { sugars: 28 }), 'D'), X(P(33333333), 'A')], C.cleanMe()); assert.equal(r.length, 1); assert.equal(r[0].best.product.barcode, '33333333');
  const two = S.rankShelf([X(P(22222222), 'B'), X(P(44444444, {}, { categories: ['en:yogurts'] }), 'A', 'yogurt')], C.cleanMe()); assert.equal(two.length, 2); assert.ok(two.every(g => !g.best));
});
test('the shelf: missing data are said and never win', () => {
  const p = P(22222222, { sugars: null, saturatedFat: null, salt: null }), g = S.gaps({ product: p, grade: null, family: 'cereal' }, C.cleanMe()); assert.ok(g.length);
  const r = S.rankShelf([{ ...X(p, null), gaps: undefined }, X(P(33333333), 'C')], C.cleanMe()); assert.ok(r.every(x => x.best?.product.barcode !== '22222222'));
});
test('someone who must not eat it: an allergen puts it last, whatever its letter', () => {
  const me = C.cleanMe(), bad = X(P(22222222), 'A'); bad.verdict = { ...bad.verdict, tone: 'stop', head: 'avoid' }; const r = S.rankShelf([bad, X(P(33333333, { sugars: 20 }), 'D'), X(P(44444444, { sugars: 18 }), 'C')], me); assert.notEqual(r[0].best?.product.barcode, '22222222');
});
test('ingredients: what is known has a source that was opened, what is not says so', () => {
  assert.ok(Object.keys(K.ADD).length >= 100); assert.ok(K.ING && Object.keys(K.ING).length >= 85); for (const w of ['αλάτι', 'sugar', 'E322', 'κιτρικό οξύ', 'φοινικέλαιο', 'γλουταμινικό νάτριο']) { const e = K.explain(K.meaning(w), true); assert.ok(e.known, w); assert.ok(e.name && e.said, w); }
  for (const n of Object.keys(K.ADD)) for (const el of [true, false]) { const e = K.explain(K.meaning('E' + n), el); assert.ok(e.known && e.name && e.said && e.links.length, 'E' + n); assert.doesNotMatch(e.said + e.why, el ? /ασφαλ(ές|ή) για|τοξικ|επικίνδυν|δηλητήρι/ : /\bsafe for you\b|toxic|poison|dangerous/i, 'E' + n); for (const [h] of e.links) assert.match(h, /^https:\/\/(www\.)?(efsa\.europa\.eu|europepmc\.org|who\.int|iarc\.who\.int|eur-lex\.europa\.eu|food\.ec\.europa\.eu|ec\.europa\.eu|iris\.who\.int|nhs\.uk)/, h); }
  assert.equal(K.meaning('άγνωστοςχυλός'), null); assert.equal(K.explain({ t: '?', asked: 'E9999' }, true).known, false);
});
test('the ingredient list stays exactly as printed', () => { const t = 'Αλεύρι σίτου (γλουτένη) 45%, ζάχαρη, φυτικά έλαια [φοινικέλαιο, ηλιέλαιο], γαλακτωματοποιητής: λεκιθίνες (E322), αλάτι.'; const l = K.pieces(t); assert.equal(l.map(x => x.s).join(''), t); assert.ok(l.filter(x => x.m && x.m.t !== '?').length >= 6); });
test('beside others of its kind: nine rising marks, at least 40 foods', () => { assert.ok(Object.keys(M.MARKS).length >= 30); for (const [k, m] of Object.entries(M.MARKS)) { assert.ok(m.n >= 40, k); for (const n of ['sugars', 'salt', 'saturatedFat', 'fiber']) if (m[n]) { assert.equal(m[n].length, 9); assert.ok(m[n].every((v, i, a) => !i || v >= a[i - 1]), k + n); } } });
test('a correction stays here, is marked, and is graded by the same rules', () => {
  store.clear(); const p = P(5201234567894, { kcal: 380, kj: 1590 }); assert.equal(F.withFix(p), p); assert.ok(F.setFix('5201234567894', { how: 'typed', n: { sugars: 31 } })); const q = F.withFix(p); assert.equal(q.nutrition.sugars, 31); assert.equal(q.nutrition.fiber, 8); assert.ok(q.own); assert.equal(q.nutriScore ?? null, null);
  assert.ok(['A', 'B', 'C', 'D', 'E', null].includes(F.gradeOwn(q).grade)); F.dropFix('5201234567894'); assert.equal(F.withFix(p), p); assert.ok(F.impossible({ sugars: 120 }).length); assert.equal(F.impossible({ kcal: 428, kj: 1790, fat: 18, carbohydrates: 48, sugars: 5, protein: 7.5, fiber: 24, salt: 0.15 }).length, 0);
  assert.doesNotMatch(read('assets/fs-fix-v117.js') + read('assets/fs-fast-v117.mjs'), /fetch\(|sendBeacon|product_jqm2|cgi\/product/, 'nothing is sent');
});
test('the household: one food, an answer for each', () => {
  const l = S.cleanPeople({ people: [{ id: 'a', name: 'Ελένη', needs: ['child'], age: '4-6', avoids: ['milk'] }, { id: 'b', name: '' }, { id: 'c', name: '<b>x', needs: ['salt'] }] }); assert.equal(l.length, 2); assert.doesNotMatch(l[1].name, /</);
  const r = S.forEach(l, { product: P(1), grade: 'B', held: false, check: (p, rules) => ({ status: rules.avoids.includes('milk') ? 'conflict' : 'clear', matches: rules.avoids.includes('milk') ? ['milk'] : [], conflicts: rules.avoids.includes('milk') ? [{ key: 'milk' }] : [] }) }); assert.equal(r.length, 2);
});
test('purchases: once a day counts once, two days make a habit, a changed recipe is said', () => {
  const i = { code: '5201234567894', name: 'x', brand: 'b', grade: 'C', family: 'cereal', basis: 'g', n: N({ sugars: 20 }) }; let l = S.buy([], i, '2026-12-01'); l = S.buy(l, i, '2026-12-01'); assert.equal(l[0].on.length, 1); assert.equal(S.usual(l).length, 0); l = S.buy(l, i, '2026-12-08'); assert.equal(S.usual(l).length, 1);
  const ch = S.changed(l[0], P('5201234567894', { sugars: 12 })); assert.equal(ch.length, 1); assert.ok(ch[0].better); assert.equal(S.changed(l[0], P('5201234567894', { sugars: 20.4 })).length, 0); assert.equal(S.unbuy(l, '5201234567894', '2026-12-08')[0].on.length, 1);
});
test('a backup adds to the household, the purchases and the corrections; it replaces nothing', () => {
  store.clear(); ST.savePerson({ id: 'a', name: 'Ελένη', needs: ['child'], avoids: [] }); ST.buyNow({ code: '5201234567894', name: 'x', grade: 'C', family: 'cereal', basis: 'g', n: N() }); F.setFix('5201234567894', { how: 'typed', n: { sugars: 31 } }); const file = ST.exportAll();
  store.clear(); ST.savePerson({ id: 'z', name: 'Νίκος', needs: ['salt'], avoids: [] }); ST.buyNow({ code: '5201111111111', name: 'y', grade: 'A', family: 'cereal', basis: 'g', n: N() }); ST.importAll(file); assert.deepEqual(ST.people().map(p => p.name).sort(), ['Ελένη', 'Νίκος']); assert.equal(ST.bought().length, 2); assert.equal(F.fixOf('5201234567894').n.sugars, 31); ST.importAll(file); assert.equal(ST.people().length, 2);
});
test('no answer says safe, no streaks, the letter never moves with NOVA or additives', () => {
  const t = ['fs-scan', 'fs-product', 'fs-facts', 'fs-fix', 'fs-family', 'fs-ingredients', 'fs-offline'].map(f => { for (const e of ['.js', '.mjs']) if (fs.existsSync(path.join(ROOT, 'assets', f + '-v117' + e))) return read('assets/' + f + '-v117' + e); }).join('\n');
  assert.doesNotMatch(t, /ασφαλές για|ασφαλή για|\bis safe\b(?! to)|\bstreak|(?<!\p{L})σερί(?!\p{L})/iu); assert.doesNotMatch(read('assets/fs-shelf-v117.mjs').slice(0, 9000), /\.nova\b.*score|score.*\.nova\b/); assert.match(t, /Δεν αλλάζει τον βαθμό/);
});
test('a whole shelf from one photo has a place and nothing behind it', () => { assert.equal(S.shelfReaderReady(), false); assert.doesNotMatch(read('assets/fs-scan-v117.js'), /setShelfReader\(/); });
test('the kept catalogue survives a new version of the worker', () => { const sw = read('sw.js'); assert.match(sw, /!k\.startsWith\('foodscan-greece-'\)/); assert.match(read('assets/fs-offline-v117.js'), /foodscan-greece-r\d+/); const d = read('assets/fs-offline-v117.js').match(/greece-r\d+/)[0]; assert.ok(fs.existsSync(path.join(ROOT, 'assets', d, 'index.json'))); });
test('new sentences have English and Greek with the same blanks', () => { let n = 0; for (const f of fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^fs-.*v117\.m?js$/.test(f))) for (const m of read('assets/' + f).matchAll(/(?<![\w$.])u\(\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g)) { n++; assert.match(m[2], /[Α-Ωα-ωά-ώ{]/, m[1]); assert.deepEqual((m[1].match(/\{\w+\}/g) || []).map(x => x.toLowerCase()).sort(), (m[2].match(/\{\w+\}/g) || []).map(x => x.toLowerCase()).sort(), m[1]); } assert.ok(n > 150); });
