/* node --test qa/search-rank111.test.mjs . The last test needs the app beside this folder (..) and is skipped without it. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { skeleton, understand, distance, nearest, createRanker, liveQuery, rankRecords, flagsOf, FLAG } from '../assets/search-rank-v118.mjs';
const row = (code, name, fam, q = 5) => { const norm = skeleton(name); return { code, file: `part-${fam}-1.json`, countries: ['en:greece'], text: ' ' + norm + ' ', norm, q }; };
const rows = [row('1', 'Σπαγγέτι ολικής άλεσης', 'pasta'), row('2', 'Μακαρόνια Νο 6', 'pasta'), row('3', 'Φέτα Δωδώνη', 'cheese'), row('4', 'Nutella Ferrero', 'spread'), row('5', 'Corn flakes', 'cereal'), row('6', 'Τραγανές μπουκιές βρώμης', 'cereal'), row('7', 'Γάλα αμυγδάλου', 'plant-drink')];
const flags = [FLAG.whole, 0, 0, 0, 0, FLAG.lowSugar, 0], ask = (q, o) => createRanker(rows, flags).search(q, o).hits.map(x => x.code);

test('Greek with and without accents and in Latin letters is one word', () => { assert.equal(skeleton('Δωδώνη'), skeleton('δωδωνη')); assert.equal(skeleton('γιαούρτι'), skeleton('giaourti')); for (const q of ['φέτα δωδώνη', 'φετα δωδωνη', 'feta dodoni']) assert.equal(ask(q)[0], '3'); });
test('a kind of food finds what is filed there under another name', () => assert.equal(ask('μακαρόνια ολικής άλεσης')[0], '1'));
test('what is asked of a food is read from its numbers', () => assert.deepEqual(ask('δημητριακά χωρίς ζάχαρη'), ['6']));
test('typing errors', () => { assert.equal(distance('cheerois', 'cheerios'), 1); assert.equal(ask('nutela')[0], '4'); assert.equal(ask('nuttelaa')[0], '4'); assert.equal(nearest('zzzzzz', [['nutella', 1]]), ''); });
test('a word no food has is not dropped: the answer is empty and the live search is asked', () => assert.deepEqual(ask('feta xylophone'), []));
test('the country is kept', () => assert.deepEqual(ask('nutella', { country: 'france' }), []));
test('the question for the live search uses the field names the service has', () => {
  assert.equal(liveQuery('cheerois', { country: 'united-states' }).q, 'cheerios countries:"en:united-states"'); assert.equal(liveQuery('weetabics').q, 'weetabix');
  assert.equal(liveQuery('low sugar cereal', { country: 'united-states' }).q, 'categories:"en:breakfast-cereals" AND nutriments.sugars_100g:[0 TO 5] AND countries:"en:united-states"');
  assert.doesNotMatch(liveQuery('gluten free pasta', { country: 'france' }).q, /_tags/); assert.doesNotMatch(liveQuery('a "b" \\ c').q, /\\|"/);
});
test('live records: sold here and the right kind first, nothing lost', () => {
  const l = [{ code: '1', product_name: 'Oat bar', categories_tags: ['en:cereal-bars'], countries_tags: ['en:united-states'] }, { code: '2', product_name: 'Oat milk', countries_tags: ['en:spain'], categories_tags: ['en:plant-based-milk-alternatives'] }, { code: '3', product_name: 'Oat Milk', brands: 'Moma', countries_tags: ['en:united-kingdom'], categories_tags: ['en:plant-based-milk-alternatives'] }];
  assert.deepEqual(rankRecords('oat milk', l, { country: 'united-kingdom' }).map(x => x.code), ['3', '2', '1']);
});
test('understand', () => { const u = understand('γιαούρτι στραγγιστό 2%'); assert.equal(u.kind.id, 'yogurt'); assert.equal(u.percent, '2'); assert.equal(understand('low sugar cereal').want[0], 'lowSugar'); assert.ok(flagsOf({ product_name: 'x', nutriments: { sugars_100g: 1 } }) & FLAG.lowSugar); });
test('the word key is the same as the app\'s own', { skip: !fs.existsSync(fileURLToPath(new URL('../assets/search-index-v117.json', import.meta.url))) }, () => {
  const at = p => fileURLToPath(new URL('../assets/' + p, import.meta.url)), idx = new Map(JSON.parse(fs.readFileSync(at('search-index-v117.json'), 'utf8')).rows.map(r => [String(r[0]), ' ' + r[3] + ' '])), dir = at('greece-r20261208/'); let n = 0, same = 0;
  for (const p of fs.readdirSync(dir).filter(x => x.startsWith('part-'))) for (const r of JSON.parse(fs.readFileSync(dir + p, 'utf8')).products) { const t = idx.get(String(r.code)), w = skeleton(r.product_name || ''); if (!t || !w) continue; n++; same += w.split(' ').every(x => t.includes(' ' + x + ' ')); }
  assert.ok(n > 5000 && same / n > 0.99, same + ' of ' + n);
});
