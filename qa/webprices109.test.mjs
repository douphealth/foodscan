/* 109: the web-price verifier (src/worker/webprices.js), audited against main 09792bb. Every case below was ACCEPTED (or, for the Greek brand,
 * wrongly refused) by the code before this release; the shop pages are made up, in the shapes of real Greek and EU shop pages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, makeEnv, compare, fakeD1, json } from './helpers.mjs';

const W = new Function(read('src/worker/webprices.js') + '\nreturn { fsWebIdentityMatches, fsWebPackKey, fsWebVerifyOffers, fsWebFromPage, fsWebStock, fsWebLatin };')();
const id = (title, name, brand) => W.fsWebIdentityMatches(title, { name, brand });

// ---------- P0-1 identity: Unicode, Greek, transliteration, variants ----------
test('109 identity: a Greek-only name is compared word by word (before: no Latin words, so the brand alone matched)', () => {
  assert.equal(id('ΦΑΓΕ Total γάλα 1lt', 'Γιαούρτι στραγγιστό', 'ΦΑΓΕ'), false);
  assert.equal(id('ΦΑΓΕ Γιαούρτι Στραγγιστό 1kg', 'Γιαούρτι στραγγιστό', 'ΦΑΓΕ'), true);
});
test('109 identity: one shared word (the brand) is not a match; the name\'s own words must be there', () => {
  assert.equal(id('Barilla Penne Rigate 500g', 'Barilla Spaghetti', 'Barilla'), false);
  assert.equal(id('Barilla Spaghetti 500g', 'Barilla Spaghetti', 'Barilla'), true);
  assert.equal(id('Coca-Cola 330ml', 'Coca-Cola', 'Coca-Cola'), false, 'a name with no words beyond the brand cannot tell products apart');
});
test('109 identity: a brand printed in Greek on one side and Latin on the other is the same brand (controlled transliteration)', () => {
  assert.equal(id('DELTA Γάλα Φρέσκο Πλήρες 1lt', 'Γάλα φρέσκο πλήρες', 'Δέλτα'), true);
  assert.equal(id('Mevgal Γάλα Φρέσκο 1lt', 'Γάλα φρέσκο', 'Δέλτα'), false);
  assert.equal(W.fsWebLatin('Δέλτα'), 'delta'); assert.equal(W.fsWebLatin('ΦΆΓΕ'), 'fage'); assert.equal(W.fsWebLatin('Μπάρμπα Στάθης'), 'barmpa stathis');
});
test('109 identity: flavour, sugar-free, lactose-free and product numbers must agree both ways, in Greek too', () => {
  assert.equal(id('Danone Activia Βανίλια 4x125g', 'Activia φράουλα', 'Danone'), false);
  assert.equal(id('Danone Activia Φράουλα 4x125g', 'Activia φράουλα', 'Danone'), true);
  assert.equal(id('Coca-Cola Cola 330ml', 'Cola χωρίς ζάχαρη', 'Coca-Cola'), false);
  assert.equal(id('ΝΟΥΝΟΥ Γάλα Χωρίς Λακτόζη 1lt', 'Γάλα', 'Νουνού'), false);
  assert.equal(id('Melissa Spaghetti Νο 10 500g', 'Spaghetti Nº 6', 'Melissa'), false);
  assert.equal(id('Melissa Spaghetti No 6 500g', 'Spaghetti Nº 6', 'Melissa'), true);
  assert.equal(id('Μέλισσα Μακαρόνια Spaghetti No6', 'Spaghetti n6', 'Μέλισσα'), true, 'the brand Μέλισσα is not "honey"');
  assert.equal(id('ΦΑΓΕ Total 0% 200g', 'FAGE Total', 'FAGE'), false, 'a percentage on one side only is another variant');
});

// ---------- packaging ----------
test('109 pack: spaces are kept (no "n.5 500g" read as 5500 g), Greek units are read, and a pack count printed apart is part of the pack', () => {
  assert.equal(W.fsWebPackKey('Barilla Spaghetti n.5 500g'), 'g:1:500000');
  assert.equal(W.fsWebPackKey('Coca-Cola 330ml 6 τεμ.'), 'ml:6:330000');
  assert.notEqual(W.fsWebPackKey('Coca-Cola 330ml 6 τεμ.'), W.fsWebPackKey('330 ml'), 'a six-pack is not one can');
  assert.equal(W.fsWebPackKey('Amita 1,5 λίτρο'), 'ml:1:1500000');
  assert.equal(W.fsWebPackKey('Pepsi 330ml 4+2'), 'ml:6:330000');
  assert.equal(W.fsWebPackKey('2 x 100 g'), 'g:2:100000'); assert.equal(W.fsWebPackKey('6x330ml'), 'ml:6:330000'); assert.equal(W.fsWebPackKey('400 g e'), W.fsWebPackKey('400g'));
});

// ---------- P0-2 price provenance (the model path) ----------
const CODE = '3017620422003';
const q = { code: CODE, market: 'GR', currencies: ['EUR'], name: 'Nutella', brand: 'Ferrero', quantity: '400 g' };
const URL1 = 'https://www.shop-example.gr/p/nutella-400';
const offer = (price, o = {}) => ({ url: URL1, retailer: 'Shop', price, currency: 'EUR', inStock: true, match: 'barcode', productTitle: 'Nutella 400g', packSize: '400g', countryCode: 'GR', countryEvidence: '', ...o });
const verify = (price, text, o) => W.fsWebVerifyOffers([offer(price, o)], [{ url: URL1, text }], q);
const BASE = `# Nutella 400g\nBarcode: ${CODE}\n`;

test('109 price: a delivery charge, a per-kg price, an old price or a deposit equal to the model\'s number is not the price', () => {
  assert.equal(verify(2.99, BASE + 'Τιμή: 4,49 €\nΜεταφορικά: 2,99 €').length, 0, 'delivery charge');
  assert.equal(verify(11.23, BASE + 'Τιμή: 4,49 €\nΤιμή κιλού: 11,23 €').length, 0, 'per-kg price');
  assert.equal(verify(5.1, BASE + 'Αρχική τιμή: 5,10 € Τελική τιμή: 4,49 €').length, 0, 'old price');
  assert.equal(verify(0.1, BASE + 'Τιμή: 4,49 €\nΕγγυοδοσία: 0,10 €').length, 0, 'bottle deposit');
  assert.equal(verify(4.49, BASE + 'Αρχική τιμή: 5,10 € Τελική τιμή: 4,49 €').length, 1, 'the selling price itself still passes');
});
test('109 price: another product\'s price (below "related products" or far from this product) is not this product\'s price', () => {
  assert.equal(verify(2.99, BASE + '4,49 €\n## Σχετικά προϊόντα\nMerenda 400g 2,99 €').length, 0);
  assert.equal(verify(2.99, BASE + '4,49 €\n' + 'x'.repeat(1200) + '\nΆλλο προϊόν 2,99 €').length, 0);
  assert.equal(verify(4.49, BASE + '4,49 €\n## Σχετικά προϊόντα\nMerenda 400g 2,99 €').length, 1);
});

// ---------- P0-3 stock: in stock / out of stock / not known ----------
test('109 stock: a page that says nothing about stock is "unknown" (before: reported in stock); the model\'s own claim is not evidence', () => {
  const [o] = verify(4.49, BASE + '4,49 €');
  assert.equal(o.availability, 'unknown'); assert.equal(o.inStock, null);
  const [i] = verify(4.49, BASE + '4,49 €\nΣε απόθεμα\nΠροσθήκη στο καλάθι');
  assert.equal(i.availability, 'in_stock'); assert.equal(i.inStock, true);
  assert.equal(verify(4.49, BASE + '4,49 €\nΜη διαθέσιμο').length, 0, '"μη διαθέσιμο" is not read as "διαθέσιμο"');
  assert.equal(verify(4.49, BASE + '4,49 €\nIndisponible').length, 0);
  assert.equal(W.fsWebStock('Προσωρινά εκτός αποθέματος'), 'out_of_stock'); assert.equal(W.fsWebStock('Disponible'), 'in_stock');
});

// ---------- P0-4 the webclaw page reader ----------
const qL = { code: '05201024005438', market: 'GR', currencies: ['EUR'], name: 'lays chorizo and onion', brand: 'Lays' };
const pg = (text) => ({ url: 'https://www.kiosk-example.gr/p/1', title: '', site: '', text });
test('109 webclaw: a barcode found only under "related products" never gives the page\'s own product its price', () => {
  const p = pg("# OREO 154g\n1,74 €\n## Σχετικά προϊόντα\nLAY'S CHORIZO 95gr 5201024005438 1,80€"), why = {};
  assert.equal(W.fsWebFromPage(qL, p, why), null); assert.equal(why.reason, 'barcode_only_in_related');
});
test('109 webclaw: a delivery charge next to the price is not a competing price (before: "ambiguous", no price)', () => {
  const p = pg("# LAY'S CHORIZO & ONION 95gr\nΜεταφορικά: 2,50€\nBarcode: 5201024005438\n1,80€");
  const o = W.fsWebFromPage(qL, p); assert.equal(o?.price, 1.8);
  assert.equal(o.inStock, undefined, 'stock is not assumed by the reader');
  assert.equal(W.fsWebVerifyOffers([o], [p], qL)[0].availability, 'unknown');
});

// ---------- the price card (the REAL worker) ----------
test('109 card: a web price whose page says nothing about stock still ranks, but is not shown as "available"', async () => {
  const db = fakeD1(); db.exec(read('d1-schema/prices_db.sql'));
  const env = makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off', FOODSCAN_PRICES_DB: db, WEBCLAW_API_KEY: 'test-key' });
  const url = 'https://www.kiosk-example.gr/p/3605';
  const webclaw = [/^https:\/\/api\.webclaw\.io\/v1\/(search|scrape)/, (u, init) => { const body = JSON.parse(init.body);
    if (u.endsWith('/scrape')) return json({ url: body.url, metadata: { title: "LAY'S CHORIZO & ONION 95gr", site_name: 'Kiosk Example' }, markdown: "# LAY'S CHORIZO & ONION 95gr\n- **Model:** 5201024005438\n1,80€" });
    return json({ results: [{ url, title: "LAY'S CHORIZO & ONION 95gr", snippet: 'Model: 5201024005438. 1,80€' }] }); }];
  const r = await compare('5201024005438', { market: 'GR', env, extra: [webclaw], deep: true });
  const [web] = r.body.offers.filter(o => String(o.id).startsWith('ws:'));
  assert.ok(web, JSON.stringify(r.body.providers.webSearch));
  assert.equal(web.availability, 'unknown'); assert.equal(web.available, null);
  assert.equal(web.rankingEligible, true, 'unknown stock is not out of stock (the same rule as the shops\' own pages)');
});
