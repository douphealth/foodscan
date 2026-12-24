/* 110: what I must not eat (see must110.shared.mjs) */
import test from 'node:test'; import { assert, fs, path, ROOT, read, LANGS, speak, advice, plain, ALL, SETTINGS, setMe, home, said, run, T, C, ST, M, P, SC } from './must110.shared.mjs';
test('the check itself: without a setting it finds such sentences, in every language', async () => {
  setMe({ avoids: [], diet: 'none' }); home([]); assert.ok(ALL.length > 12000, String(ALL.length));
  for (const l of LANGS) { await speak(l); for (const g of 'ABCDE') { const f = ALL.find(x => x.a.grade === g), { x, texts } = said(f); assert.equal(x.ans.must, false); assert.ok(advice(texts.band, l), `${l} ${g}: ${texts.band}`); } }
});
test('my own setting: contains, traces or not known is never answered with how often or how much', async t => {
  home([]); const { seen, bad } = await run(setMe); t.diagnostic(JSON.stringify(seen)); assert.deepEqual(bad.slice(0, 5), []); assert.ok(seen.by.nohit > 1000 && seen.by.hit > 1000 && seen.by.unknown > 1000 && (process.env.QA_SHARD || seen.by.traces > 10));
});
test('the fact lines are facts', async () => {
  for (const l of LANGS) { await speak(l); for (const k of ['sugars', 'salt', 'saturatedFat', 'protein', 'fiber', 'sweetener', 'carbohydrates', 'kcal']) for (const b of ['high', 'medium', 'low', 'source', 'info', 'unknown']) { const w = P.POINT(k, b); assert.ok(!advice(w, l), `${l}: ${w}`); } }
});
test('the first line names it and sends to the pack', async () => {
  home([]); setMe({ avoids: ['gluten'], diet: 'none' }); await speak('el'); const none = ALL.find(f => !f.p.ingredients && !f.p.allergens?.length && f.a.grade === 'E'), hit = ALL.find(f => T.o(f.p, ST.profile()).status === 'conflict' && C.labelOf(T.o(f.p, ST.profile())).state === 'hit'), clear = ALL.find(f => f.a.grade && T.o(f.p, ST.profile()).status === 'clear');
  assert.equal(said(none).x.ans.h, 'Δεν ξέρω αν έχει γλουτένη. Διάβασε τη συσκευασία.'); assert.equal(said(hit).x.ans.h, 'Περιέχει γλουτένη. Όχι για σένα.'); assert.equal(said(clear).x.ans.h, 'Δεν γράφει γλουτένη. Κοίτα και τη συσκευασία.'); assert.match(said(clear).x.ans.sub, /^Nutri-Score [A-E]/); assert.match(plain(P.labelLine(said(clear).x.verdict)), /Αποφασίζει η συσκευασία/);
  setMe({ avoids: [], diet: 'none' }); home([{ id: 'p1', name: 'Ελένη', needs: [], avoids: ['gluten'], diet: 'none' }]); assert.equal(said(none).x.ans.h, 'Ελένη: δεν ξέρω αν έχει γλουτένη. Διάβασε τη συσκευασία.'); assert.equal(said(hit).x.ans.h, 'Όχι για: Ελένη. Έχει γλουτένη.'); assert.match(plain(SC.household(clear.p, clear.a)), /δες τη συσκευασία/); home([]);
});
test('"names none of it" is said only about a list that can be read, for every setting', async () => {
  const { doubt, readable } = await import('../assets/fs-read-v118.mjs'), ask = (ingredients, k, more = {}) => C.labelOf(T.o({ barcode: '1', name: 'x', ingredients, allergens: [], traces: [], categories: [], labels: [], additives: [], analysis: [], ...more }, { avoids: [k], diet: 'none', country: 'greece' })).state;
  for (const [t, k] of [['cukor, búzaliszt, növényi zsírok', 'gluten'], ['Făină de grâu, zahăr', 'gluten'], ['Hvetemel, vann, salt', 'gluten'], ['Wholewheat flour 60%, water', 'gluten'], ['FLOUR, MARGARINE, BUTTER', 'gluten'], ['αλεύρι, ζάχαρη, αυγά', 'gluten'], ['NEPO, BYNH KPIΘAPIOY, ΜΑΓΙΑ', 'gluten'], ['durum semolina, fresh eggs 19%', 'eggs'], ['ζάχαρη. Μπορεί να περιέχει σινάπι', 'mustard'], ['potatoes, sodium metabisulphite', 'sulphites'], ['turkey, soybeans protein', 'soy'], ['Sardines 70%, sunflower oil', 'fish'], ['ρεβίθια, πάστα σησαμιού', 'sesame'], ['cukr, mléko', 'milk'], ['Νερό. Χωρίς συντηρητικά, περιέχει γλουτένη', 'gluten']]) assert.notEqual(ask(t, k), 'nohit', k + ': ' + t);
  for (const [t, k] of [['Αλεύρι ρυζιού, αλάτι', 'gluten'], ['ρύζι, άμυλο αραβοσίτου', 'gluten'], ['Buckwheat', 'gluten'], ['Lemon', 'gluten'], ['garden peas', 'milk'], ['Ζάχαρη, νερό. Χωρίς γλουτένη', 'gluten'], ['cocoa butter, sugar', 'milk'], ['coconut milk, water', 'milk'], ['Sucre, beurre de cacao, pâte de cacao', 'gluten']]) assert.equal(ask(t, k), 'nohit', k + ': ' + t);
  assert.equal(ask('Mel, vann', 'gluten', { labels: ['en:gluten-free'] }), 'nohit'); for (const t of ['pšenični gluten, voda', 'Νερό, αμύγδαλα. Μπορεί να περιέχει ίχνη από γλουτένη', 'sugar, may contain: cereals containing gluten']) assert.notEqual(ask(t, 'gluten', { labels: ['en:no-gluten'] }), 'nohit', t); for (const t of ['Ρύζι, αλάτι. Χωρίς γλουτένη', 'rice, salt, gluten-free']) assert.equal(ask(t, 'gluten', { labels: ['en:no-gluten'] }), 'nohit', t);
  assert.equal(ask('sugar, salt', 'gluten', { categories: ['en:beers'] }), 'unknown');
  let none = 0; for (const f of ALL) for (const o of T.g) if (C.labelOf(T.o(f.p, { avoids: [o.key], diet: 'none', country: 'greece' })).state === 'nohit') { none++; assert.deepEqual(doubt(f.p, [o.key]).avoids, [], f.p.barcode + ' ' + o.key); } assert.ok(none > 20000, String(none)); assert.equal(readable('voda, cukr'), false);
});
test('sugar or salt to watch never comes before it, and a better choice must answer for everyone', () => {
  const p = ALL.find(f => !f.p.ingredients && C.bandOf(f.p, 'sugars') === 'high').p, v = C.judge({ product: p, grade: 'E', check: T.o(p, { avoids: ['gluten'], diet: 'none' }), me: C.cleanMe({ needs: ['sugar', 'salt', 'child'] }) }); assert.equal(v.head, 'notKnown'); assert.equal(v.tone, 'unknown');
  home([{ id: 'p1', name: 'Ε', needs: [], avoids: ['gluten'], diet: 'none' }]); assert.equal(M.fitsAll(p), false); home([]); assert.equal(M.fitsAll(p), true); assert.match(read('fs-better-v118.js'), /if \(!fitsAll\(product\)\) return null/);
});
test('no screen reaches the words of the letter by another way', () => {
  const files = fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^(fs-|app-).*v118\.m?js$/.test(f)); for (const f of files) { const n = (read(f).match(/GRADE_WORD\(/g) || []).length; assert.equal(n, f === 'fs-answer-v118.js' ? 1 : 0, f); }
  assert.match(read('fs-answer-v118.js'), /default: return v\.label\.state !== 'none'/); assert.match(read('fs-list-v118.js'), /anyMust\(\) \? html`<p class="n-tip" data-must>/); assert.match(read('fs-list-v118.js'), /class="d-flag /); assert.match(read('fs-v118.css'), /small\.d-flag\{white-space:normal/); assert.match(read('fs-better-v118.js'), /names\(product, \{ avoids: avoided\(\) \}\)/); assert.match(read('fs-report-v118.js'), /silent\(r\) \? ""/); assert.match(read('fs-scan-v118.js'), /own\.must && !x\.taken \? 'soft' : 'main'/);
});
