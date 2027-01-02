/* 116: the name linker. Every case is a trap that was found by reading its links by hand, or a famous product it has to find. Names are the observatory's and the shops' own. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { link, packRow, fromRows, firmsOf, brandsIn, nameShard, NAME_SHARDS, BRAND_SHARDS } from '../src/namelink.mjs';
import { buildNameIndex } from '../../tools/lib/name-index.mjs';

const P = (id, name, brand, unit, unit_quantity, price, category = '', subcategory = '') => ({ id: id.toString(16).padStart(32, 'a'), name, brand, unit, unit_quantity, category, subcategory,
  retailer_prices: [['sklavenitis', price], ['ab', price + 0.05], ['masoutis', price + 0.02]].map(([retailer, p]) => ({ retailer, price: p, country: 'GR', last_updated: '2027-01-01T06:00:00', is_discount: false })) });
const id = n => n.toString(16).padStart(32, 'a');
/* the whole observatory as the site carries it (assets/gr-link-v116): how telling a word is depends on all the others */
const A = new URL('../../../assets/gr-link-v116/', import.meta.url), file = f => JSON.parse(fs.readFileSync(new URL(f, A))), INDEX = file('b-index.json');
const CAT = fromRows(INDEX, Array.from({ length: BRAND_SHARDS }, (_, i) => file(`b-${String(i).padStart(3, '0')}.json`).items).flat()), FIRMS = firmsOf(INDEX);
const ask = (name, brand = '', quantity = '', src = 'off', code = '5990000000008') => link(CAT, { code: code.padStart(14, '0'), names: [{ t: name, src }], brand, quantity, price: null }, FIRMS);

test('famous products with a foreign name find their own observatory product', () => {
  for (const [n, b, q, want] of [['Nutella', 'Ferrero', '400 g', /^NUTELLA Πραλίνα.*400g/], ['Coca-Cola Original Taste', 'Coca-Cola', '330 ml', /^COCA.COLA .*Cola Κουτί 330ml|^COCA.COLA Original.* 330ml/], ['Coca-Cola Zero', 'Coca-Cola', '330 ml', /^COCA.COLA Zero Χωρίς ζάχαρη 330ml/i], ['Fanta orange', 'Fanta', '1.5 l', /^FANTA Πορτοκαλάδα με Ανθρακικό 1,5lt/],
    ['Total 5%', 'Fage', '200 g', /Total.* 5% 200g/], ['Φάγε Total 2%', 'Φάγε', '3x200 g', /Total.* 2% 3x200g/], ['Pringles Original', 'Pringles', '165 g', /PRINGLES.*Original.*165g/], ['Philadelphia Original', 'Philadelphia', '200 g', /PHILADELPHIA Original 200/]]) {
    const r = ask(n, b, q); assert.match(r.name || '', want, n); assert.ok(r.grade, n + ' has no grade ' + JSON.stringify(r)); }
});
test('a word that makes it another product is never a sure link', () => {
  for (const a of [['Fanta Αναψυκτικό Πορτοκαλάδα Χωρίς Ανθρακικό Sleek 330ml', '', '', 'bz'], ['Vegan Mayo', "Hellmann's", '250 ml'], ['Παξιμαδάκια Λαδιού', 'Σαμαριά', '350gr'], ['Amita Fun', 'Amita', '250ml'], ['Everyday Σερβιετάκια Regular 20τμχ', '', '', 'bz'],
    ['Nutella', 'Ferrero', '1 kg'], ['Trident Vibes Τσίχλα Φράουλα 70,2gr', '', '', 'bz'], ['Coca-Cola Cherry', 'Coca-Cola', '330 ml'], ['Total 0%', 'Fage', '170 g']]) { const r = ask(...a); assert.notEqual(r.grade, 's', a[0] + ' -> ' + r.name); }
  assert.match(ask('Trident Vibes Τσίχλα Δυόσμος 70,2gr', '', '', 'bz').name, /Spearmint/); assert.match(ask('Trident Vibes Τσίχλα Μέντα 70,2gr', '', '', 'bz').name, /Peppermint/, 'mint is not spearmint');
});
test('promo packs and two packs under one barcode get no price of the single pack', () => {
  for (const n of ['FANTA ΠΟΡΤΟΚΑΛΑΔΑ 330ML 1+1 ΔΩΡΟ', 'FANTA ΠΟΡΤΟΚΑΛΑΔΑ 330ML (-0.30)', 'Fanta Πορτοκαλάδα 330ml x2τμχ']) assert.ok(!ask(n, '', '', 'bz').id, n);
});
/* the files themselves, from a handful of products */
const LIST = [P(1, 'NUTELLA Πραλίνα Βάζο 400g', 'nutella', 'kg', 0.4, 3.6), P(3, 'COCA COLA Αναψυκτικό Cola Κουτί 330ml', 'Coca-Cola', 'l', 0.33, 0.95), P(4, 'COCA-COLA Zero Χωρίς ζάχαρη 330ml', 'Coca-Cola Zero Sugar', 'l', 0.33, 0.95), P(8, 'ΦΑΓΕ Total 5% 200g', 'Φάγε', 'kg', 0.2, 1.3), P(9, 'ΦΑΓΕ Total 2% 200g', 'Φάγε', 'kg', 0.2, 1.3)];
test('the small files give the same answer as the whole catalogue', () => {
  const off = [['5449000000996', 'Coca-Cola Original Taste', 'Coca-Cola', '330 ml'], ['5201005090118', 'Total 5%', 'Fage', '200 g'], ['5990000000008', 'Something', 'Nobody', '1 kg']];
  const { files, stats } = buildNameIndex({ products: LIST, off, shops: {}, linked: {}, now: '2027-01-02', snapshot: '2027-01-01', built: '2027-01-02T03:00:00Z', rejected: [] });
  assert.equal(Object.keys(files).length, 1 + NAME_SHARDS + BRAND_SHARDS); assert.equal(stats.barcodes, 3);
  const n = code => files[`n-${String(Number(code.slice(-6)) % 64).padStart(2, '0')}.json`].items[code];
  assert.equal(n('05201005090118').g, 's'); assert.equal(n('05201005090118').i, id(8)); assert.deepEqual(n('05201005090118').p[0], ['sklavenitis', 1.3, '2027-01-01', 0]);
  assert.equal(n('05449000000996').k[0][8], 1, 'likely'); assert.equal(n('05449000000996').k[0][6], 0.95, 'with its own lowest price'); assert.equal(n('05990000000008'), undefined);
  const index = files['b-index.json'], rec = { code: '03017620422003', names: [{ t: 'Nutella', src: 'off' }], brand: 'Ferrero', quantity: '400 g', price: null }, brands = brandsIn(index, rec, 3);
  const small = fromRows(index, brands.flatMap(b => files[`b-${String(nameShard(b)).padStart(3, '0')}.json`].items.filter(r => r[2] === b))), r = link(small, rec, firmsOf(index)); assert.equal(r.id, id(1)); assert.ok(small.byId.get(r.id).prices.length >= 2);
});
test('a pair a person refused is not made again', () => {
  const r = buildNameIndex({ products: LIST, off: [['5201005090118', 'Total 5%', 'Fage', '200 g']], shops: {}, linked: {}, now: '2027-01-02', snapshot: '2027-01-01', built: '2027-01-02T03:00:00Z', rejected: [{ ean: '5201005090118', pk_id: id(8) }] });
  assert.ok(!Object.values(r.files).some(f => Object.values(f.items || {}).some(x => x?.i === id(8))));
});
