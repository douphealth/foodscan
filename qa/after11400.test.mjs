/* 114: labels in the other languages of Europe, pork / alcohol / own words, saturated fat for cholesterol, a person's own limits, eleven more countries. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const G = await import('../assets/fs-tongues-v119.mjs'), T = await import('../assets/chunk-TTXUOT36-v119.js'), C = await import('../assets/fs-core-v119.mjs'), S = await import('../assets/fs-shelf-v119.mjs');
const ask = (ingredients, rules, more = {}) => T.o({ barcode: '1', name: 'x', ingredients, allergens: [], traces: [], categories: [], labels: [], additives: [], analysis: [], ...more }, { avoids: [], diet: 'none', country: 'greece', ...rules }), state = (...a) => C.labelOf(ask(...a)).state;

test('the server runs the same text as the app', () => assert.ok(read('src/domain/tongues.js').includes(read('assets/fs-tongues-v119.mjs').replace(/^export /gm, '').trimEnd())));
test('wheat, milk, eggs and nuts are found in every language, and a clean list is called clean', () => {
  const HAS = { pl: ['cukier, mąka pszenna, mleko w proszku, jaja, orzechy laskowe', 'cukier, olej roślinny, sól'], cs: ['cukr, pšeničná mouka, sušené mléko, vejce, lískové ořechy', 'cukr, voda, sůl'], sk: ['cukor, pšeničná múka, sušené mlieko, vajcia, lieskové orechy', 'cukor, voda, soľ'], hr: ['šećer, pšenično brašno, mlijeko u prahu, jaja, lješnjaci', 'šećer, voda, sol'], sl: ['sladkor, pšenična moka, mleko v prahu, jajca, lešniki', 'sladkor, voda, sol'], bg: ['захар, пшенично брашно, мляко на прах, яйца, лешници', 'захар, вода, сол'], uk: ['цукор, борошно пшеничне, молоко сухе, яйця, фундук', 'цукор, вода, сіль'], sv: ['socker, vetemjöl, mjölkpulver, ägg, hasselnötter', 'socker, vatten, salt'], da: ['sukker, hvedemel, mælkepulver, æg, hasselnødder', 'sukker, vand, salt'], no: ['sukker, hvetemel, melkepulver, egg, hasselnøtter', 'sukker, vann, salt'], fi: ['sokeri, vehnäjauho, maitojauhe, kananmuna, hasselpähkinä', 'sokeri, vesi, suola'], hu: ['cukor, búzaliszt, tejpor, tojás, mogyoró', 'cukor, víz, só'], ro: ['zahăr, făină de grâu, lapte praf, ouă, alune de pădure', 'zahăr, apă, sare'], pt: ['açúcar, farinha de trigo, leite em pó, ovos, avelãs', 'açúcar, água, sal'], nl: ['suiker, tarwebloem, melkpoeder, eieren, hazelnoten', 'suiker, water, zout'], lt: ['cukrus, kvietiniai miltai, pieno milteliai, kiaušiniai, lazdyno riešutai', 'cukrus, vanduo, druska'], lv: ['cukurs, kviešu milti, piena pulveris, olas, lazdu rieksti', 'cukurs, ūdens, sāls'], et: ['suhkur, nisujahu, piimapulber, munad, sarapuupähklid', 'suhkur, vesi, sool'], tr: ['şeker, buğday unu, süt tozu, yumurta, fındık', 'şeker, su, tuz'] };
  for (const [id, [full, none]] of Object.entries(HAS)) for (const k of ['gluten', 'milk', 'eggs', 'nuts']) { assert.equal(state(full, { avoids: [k] }), 'hit', `${id} ${k}`); assert.equal(state(none, { avoids: [k] }), 'nohit', `${id} ${k} none`); }
});
test('a flour without its grain, and a language that nobody reads, stay "not known"', () => {
  for (const t of ['cukier, mąka, sól', 'захар, брашно, сол', 'socker, mjöl, salt', 'şeker, un, tuz']) if (state(t, { avoids: ['gluten'] }) === 'nohit') assert.fail(t);
  for (const t of ['sheqer, miell, kripë', 'სიხარული, წყალი', 'سكر، ماء']) assert.equal(state(t, { avoids: ['gluten'] }), 'unknown', t);
  for (const [t, k] of [['mąka ryżowa, sól', 'gluten'], ['cukr, kyselina mléčná, voda', 'milk'], ['sukker, kakaosmør, salt', 'milk'], ['Glutenfri havre? socker, vatten, majsmjöl, glutenfri', 'eggs']]) assert.equal(state(t, { avoids: [k] }), 'nohit', t);
});
test('pork and alcohol: found in the words and in the kind of food, never in a vinegar or a turkey ham', () => {
  for (const t of ['χοιρινό κρέας, αλάτι', 'Schweinefleisch, Salz', 'viande de porc, sel', 'mięso wieprzowe, sól, cukier', 'water, pork, salt', 'carne de cerdo, sal', 'suino, sale']) assert.equal(state(t, { avoids: ['pork'] }), 'hit', t);
  for (const t of ['turkey ham, salt', 'sugar, water']) assert.equal(state(t, { avoids: ['pork'] }), 'nohit', t); assert.equal(state('sugar, gelatin', { avoids: ['pork'] }), 'unknown');
  for (const t of ['sugar, rum, cream', 'ζάχαρη, κρασί', 'Zucker, Alkohol']) assert.equal(state(t, { avoids: ['alcohol'] }), 'hit', t);
  for (const t of ['water, white wine vinegar, salt', 'ξύδι από λευκό κρασί, νερό, αλάτι', 'eau, vinaigre de vin, sel']) assert.equal(state(t, { avoids: ['alcohol'] }), 'nohit', t);
  assert.equal(state('', { avoids: ['alcohol'] }, { categories: ['en:beverages', 'en:beers'] }), 'hit'); assert.notEqual(state('', { avoids: ['alcohol'] }, { categories: ['en:beers', 'en:non-alcoholic-beverages'] }), 'hit');
});
test('own words: said when found, in any case and with any ending; not found is never "it is not in there"', () => {
  const r = ask('ζάχαρη, Φοινικελαίου, E 621', { words: ['φοινικέλαιο', 'e621'] }); assert.deepEqual(r.conflicts.map(c => c.key), ['w:φοινικέλαιο', 'w:e621']); assert.equal(r.status, 'conflict');
  assert.equal(C.judge({ product: { nutrition: {}, basis: 'g' }, grade: 'A', check: r }).head, 'stopWish'); assert.equal(state('sugar, salt', { words: ['coconut'] }), 'none'); assert.equal(state('', { words: ['coconut'] }), 'none');
  assert.deepEqual(C.cleanWords(['  Coconut ', 'coconut', 'ab', '<b>x</b>', 7]), ['Coconut', 'b x /b']); assert.equal(C.cleanWords(Array.from({ length: 30 }, (_, i) => 'word' + i)).length, 12);
  assert.deepEqual(T.h({ avoids: ['milk'] }), { avoids: ['milk'], diet: 'none', country: '' }); assert.deepEqual(S.cleanPerson({ id: 'a', name: 'E', words: ['coconut'] }).words, ['coconut']);
});
test('cholesterol: saturated fat first, in the answer, the order and the better choice', () => {
  const me = C.cleanMe({ needs: ['heart'] }), p = (sat, x = {}) => ({ basis: 'g', name: 'Food name', categories: [], nutrition: { kcal: 300, fat: 20, saturatedFat: sat, carbohydrates: 10, sugars: 2, protein: 5, salt: 0.2, ...x } });
  const v = C.judge({ product: p(12), grade: 'B', me }); assert.equal(v.head, 'careFat'); assert.equal(v.points[0].key, 'saturatedFat'); assert.equal(C.judge({ product: p(12), grade: 'B' }).head, 'gradeB');
  const both = C.judge({ product: p(12, { salt: 2 }), grade: 'D', me: C.cleanMe({ needs: ['heart', 'salt'] }) }); assert.equal(both.head, 'careMany'); assert.deepEqual(both.vars.high.sort(), ['salt', 'saturatedFat']);
  assert.deepEqual(S.watched(me), ['saturatedFat']); assert.equal(C.swapScore({ base: p(6), baseGrade: 'D', cand: p(9), grade: 'C', me }), null, 'never more saturated fat for a better letter'); assert.ok(C.swapScore({ base: p(6), baseGrade: 'D', cand: p(2), grade: 'C', me }) > 0);
});
test('own limits: within safe bounds, never for a child, and the day adds up saturated fat', () => {
  assert.deepEqual(C.cleanOwn({ salt: 0.1, sugar: 999, sat: 13.2, fiber: 'x', kcal: 1540, plants: 400 }), { salt: 1.5, sugar: 50, sat: 13, plants: 400, kcal: 1500 });
  const own = { salt: 3, sugar: 25 }; assert.equal(C.limitsFor(C.cleanMe({ own })).salt, 3); assert.equal(C.limitsFor(C.cleanMe({ own, needs: ['child'], age: '4-6' })).salt, 3.25);
  assert.equal(C.dayTotals([{ n: { saturatedFat: 4, salt: 1 }, plants: 0, amount: 1 }, { n: { saturatedFat: 2.5 }, plants: 0, amount: 1 }]).sat, 6.5);
});
test('eleven more countries: files that open, names their own shops use, search in their own words', async () => {
  const NEW = { cyprus: 'γάλα', slovakia: 'mlieko', slovenia: 'mleko', bulgaria: 'мляко', serbia: 'mleko', lithuania: 'pienas', latvia: 'piens', estonia: 'piim', luxembourg: 'lait', turkey: 'süt', ukraine: 'молоко' }, L = await import('../assets/search-light-v119.mjs'), K = await import('../assets/choices-v119.mjs'), { LANDS } = await import('../assets/fs-lands-v119.mjs');
  for (const [m, milk] of Object.entries(NEW)) { const dir = path.join(ROOT, 'assets/choices-' + K.REVISION, m), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'))); let n = 0; for (const g of Object.keys(index.groups)) n += K.openFile(JSON.parse(fs.readFileSync(path.join(dir, g + '.json'))), { market: m, group: g }).length; assert.ok(n > 400, m + n); assert.equal(!!LANDS[m].thin, n < 1500, m);
    const r = L.openSearch(JSON.parse(fs.readFileSync(path.join(ROOT, `assets/search-${K.REVISION}/${m}.json`)))).search(milk); assert.ok(r.products.slice(0, 6).filter(x => x.group === 'milk').length >= 3, m + ' ' + r.products.slice(0, 6).map(x => x.name)); }
  assert.equal(C.readableName('Прясно мляко', 'en', 'bulgaria'), true); assert.equal(C.readableName('Прясно мляко', 'en', 'germany'), false);
});
test('every new sentence exists in all six languages', async () => {
  const { WORDS } = await import('../assets/fs-words-v119.mjs'), miss = []; for (const f of ['fs-me-parts', 'fs-me', 'fs-family', 'fs-day', 'fs-home', 'fs-first', 'fs-answer', 'fs-scan', 'fs-product', 'fs-best']) { const t = read(`assets/${f}-v119.js`); for (const m of t.matchAll(/\bu\('((?:[^'\\]|\\.)*)', '/g)) if (!WORDS[m[1]]) miss.push(f + ': ' + m[1]); } assert.deepEqual(miss, []);
});
test('coconut milk for cooking keeps its letter; a coconut drink and whole milk are still drinks', async () => {
  const D = await import('../assets/domain-v119.mjs'); assert.ok(read('src/domain/nutriscore2023.js').includes('n.fat > 6'));
  const p = (name, fat) => ({ name, categories: [], quantity: '500 ml', basis: 'ml', basisSource: 'source', nutrition: { fat, sugars: 3, kcal: 60 } });
  assert.equal(D.ns23DrinkEvidence(p('Lait de coco', 19)), null); assert.equal(D.ns23DrinkEvidence(p('Coconut milk drink', 1.9)), 'beverage'); assert.equal(D.ns23DrinkEvidence(p('Whole milk', 3.9)), 'beverage');
});
