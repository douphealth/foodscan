/* node --test qa/better-rules111.test.mjs . The foods are real offers of version 110, seen on 2026-12-24 (Open Food Facts, ODbL). The number that decides a case is the record's own;
 * numbers a case does not depend on (often energy, protein, fibre) are ordinary values for such a food, not the record's. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { judgeSwap, kindOf, clearRecord, trulyBetter, sameProduct, pickRows, soldIn } from '../assets/better-rules-v118.mjs';
const food = (name, brand, categories, [kcal, sugars, saturatedFat, salt, carbohydrates = null, fat = null, protein = null, fiber = null], countries = ['en:greece']) => ({ barcode: name, name, brand, categories, countries, image: 'x', nutrition: { kcal, sugars, saturatedFat, salt, carbohydrates, fat, protein, fiber } });
const lacta = food('lacta γάλακτος', 'Mondelez', ['en:snacks', 'en:sweet-snacks', 'en:cocoa-and-its-products', 'en:chocolates', 'en:milk-chocolates'], [530, 58, 17, 0.43]);
const refuse = (base, cand, o, why) => { const j = judgeSwap(base, cand, { country: 'greece', ...o }); assert.equal(j.ok, false, cand.name + ' was let through'); assert.match(j.reasons.join('; '), why); };

test('a chocolate drink filed under chocolates is not offered for a chocolate bar', () => refuse(lacta, food('Cow Pow cocoa', '', ['en:snacks', 'en:sweet-snacks', 'en:cocoa-and-its-products', 'en:chocolates'], [69, 13, 0, 0.1, 13, 0.4, 3.4]), { baseGrade: 'E', grade: 'B' }, /69 kcal is not possible for chocolate/));
test('peach quark is not offered for graviera triangles', () => refuse(food('Τριγωνάκια με Γραβιέρα', 'Ηπειρος', ['en:fermented-foods', 'en:fermented-milk-products', 'en:cheeses'], [250, 5, 11.5, 2.26]), food('Peach-Passion Fruit Quark-Based', 'Milbona', ['en:fermented-milk-products', 'en:cheeses', 'en:fromages-blancs-petit-suisses-and-skyr'], [60, 3.2, 0.1, 0.14]), { baseGrade: 'E', grade: 'A' }, /another kind/));
test('tuna salad is not offered for stuffed vine leaves', () => refuse(food('Feuilles de Vigne farcies au riz', 'Paliria', ['en:canned-foods', 'en:meals', 'en:stuffed-vine-leaves'], [170, 1.5, 1.6, 1.21]), food('Insalatissime Σαλάτα με Τόνο', 'RIO mare', ['en:canned-fishes', 'en:prepared-salads', 'en:tunas'], [110, 2.4, 0.5, 0]), { baseGrade: 'C', grade: 'A' }, /another kind/));
test('a cheesecake is not offered for doughnuts, nor a sparkling water for juice', () => {
  refuse(food('Biscuits and cakes', 'sklavenitis', ['en:cakes', 'en:doughnuts', 'en:frozen-doughnuts'], [380, 20.4, 2.5, 0.7]), food('Strawberry Cheesecake No Sugar', 'Planet', ['en:sweet-snacks', 'en:biscuits-and-cakes', 'en:cakes'], [192, 0.3, 4, 0.11]), { baseGrade: 'D', grade: 'B' }, /another kind/);
  refuse(food('pomegranate juice', 'Χριστοδούλου', ['en:juices-and-nectars', 'en:fruit-juices'], [50, 11.6, 0, 0]), food('Souroti ροζ grapefruit', 'Souroti', ['en:flavored-sparkling-waters', 'en:grapefruit-juices'], [2, 0, 0, 0.03]), { baseGrade: 'D', grade: 'B' }, /another kind/);
});
test('an apple juice with 11 g carbohydrate and no sugar is a wrong record', () => assert.match(clearRecord(food('Eviva', '', ['en:fruit-juices', 'en:apple-juices'], [47, 0, 0, 0, 11.2, 0, 0.2])).why, /juice/));
test('numbers of a portion typed as 100 g are seen (32 kcal biscuits, 165 kcal dark chocolate, 84 kcal Gerblé)', () => {
  for (const [n, c, k] of [['Πτι-μπερ', 'en:biscuits', 32], ['pavlidi ugeias 70%', 'en:chocolates', 165], ['Gouter 4S Saveur Pommes', 'en:biscuits', 84], ['Pizza Crimini Mushrooms', 'en:pizzas', 44]]) assert.match(clearRecord(food(n, 'x', [c], [k, 1.3, 0.5, 0.04])).why, /not possible/);
  assert.equal(clearRecord(food('μπισκότα βρώμης', 'Παπαδοπούλου', ['en:biscuits'], [430, 1, 1.2, 0.16])).ok, true);
});
test('ten times the salt is seen', () => { assert.match(clearRecord(food('Γάλα', 'x', ['en:milks'], [47, 4.7, 1, 1])).why, /salt/); assert.equal(clearRecord(food('Γάλα', 'x', ['en:milks'], [47, 4.7, 1, 0.1])).ok, true); });
test('a better letter is not enough: more salt, or nothing better at all', () => {
  refuse(food('Chicken Frankfurters', 'Dulano', ['en:sausages', 'en:chicken-sausages'], [280, 0.6, 8.5, 1.7]), food('Frankfurter style sausages', 'Αγροικία', ['en:sausages'], [240, 0.3, 6, 2]), { baseGrade: 'E', grade: 'D' }, /more salt/);
  refuse(food('Πενες ριγε', 'Μακβελ', ['en:penne-rigate'], [350, 3.5, 0.3, 0.025, 71, 1.5, 12, 3]), food('Penne Rigate', 'Misko', ['en:penne-rigate'], [353, 3.8, 0.3, 0.0775, 72, 1.5, 12, 3]), { baseGrade: 'B', grade: 'A' }, /only the letter/);
  assert.equal(trulyBetter(food('Πενες', 'a', ['en:pastas'], [350, 3.5, 0.3, 0.02, 71, 1.5, 12, 3]), food('Πένες ολικής', 'b', ['en:pastas'], [340, 3, 0.4, 0.03, 65, 2, 13, 8]), { baseGrade: 'B', grade: 'A' }).ok, true);
});
test('the same product under two barcodes is not a choice', () => assert.equal(sameProduct({ name: 'Cream Crackers', brand: 'Papadopoulos', barcode: '1' }, { name: 'ΠΑΠΑΔΟΠΟΥΛΟΥ CREAM CRACKERS', brand: 'ΠΑΠΑΔΟΠΟΥΛΟΥ', barcode: '2' }), true));
test('not sold here is not offered; an unknown country is only not confirmed', () => { assert.equal(soldIn({ countries: ['en:united-states'] }, 'united-kingdom').ok, false); assert.equal(soldIn({ countries: [] }, 'greece').ok, true); });
test('good offers stay', () => {
  const g = (b, c, o) => { const j = judgeSwap(b, c, { country: 'greece', ...o }); assert.equal(j.ok, true, j.reasons.join('; ')); };
  g(food('Χωριάτικες Φρυγανιές', 'PAPADOPOULOU', ['en:breads', 'en:rusks'], [380, 3.9, 1.2, 1.87]), food('ΠΑΞΑΜΑΣ ΚΡΙΘΙΝΟΣ', 'ΚΑΡΑΜΟΛΕΓΚΟΣ', ['en:rusks', 'en:rusks-without-salt'], [370, 2, 0.4, 0.1]), { baseGrade: 'D', grade: 'A' });
  g(food('Blood orange', '', ['en:fruit-soft-drinks', 'en:carbonated-drinks'], [47, 11.6, 0, 0.01]), food('Green Lemonade', 'Green Cola', ['en:sodas', 'en:lemonades'], [2, 0.2, 0, 0.05]), { baseGrade: 'E', grade: 'B' });
  g(food('tortilla chips salted', 'Snack Day', ['en:crisps', 'en:corn-chips'], [490, 0.6, 2.1, 0.9]), food('Tortilla Chips Fajita', 'Old El Paso', ['en:crisps', 'en:corn-chips'], [480, 1.5, 1.6, 0.41]), { baseGrade: 'D', grade: 'B' });
});
test('wide shelves do not decide: biscuits-and-crackers is not crackers', () => { assert.equal(kindOf({ name: 'Πτι-μπερ', categories: ['en:biscuits-and-crackers', 'en:biscuits'] }).kind, 'biscuit'); assert.equal(kindOf({ name: 'Cream Crackers', categories: ['en:biscuits-and-crackers', 'en:crackers-appetizers'] }).kind, 'cracker'); });
test('pickRows keeps the shape of findSwaps and only foods of the kind', () => {
  const row = (code, name, cats) => ({ row: { code, name, brand: 'b' + code, cats }, sim: 0.6 }), out = pickRows(lacta, [row('1', 'σοκολάτα υγείας', ['en:dark-chocolates']), row('2', 'κακάο γάλα', ['en:chocolate-milks'])]);
  assert.deepEqual(out.map(x => x.row.code), ['1']); assert.equal(out[0].sim, 0.6);
});
