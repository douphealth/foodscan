/* Smart end-to-end pricing tests:
 *  - Zero-credit direct structured HTML price reader (JSON-LD, AggregateOffer OOS, Microdata, OpenGraph, Tier 3 text)
 *  - Direct-first waterfall + hybrid Webclaw search (0 credits on direct refresh, 1 credit on new discovery)
 *  - Zero-credit live confirmation of prefilled gr-web-v93 shop URLs (+ D1 caching, OOS drop, safe fallback)
 *  - Batched D1 web prices + licensed offers + signed intl feeds in /api/prices/peek
 *  - Open Prices ONLINE ccTLD support + quick=1 650ms delta timeout cap
 *  - Live Hungary GVH Árfigyelő statutory API (HU-only, uniform vs range, proper license)
 *  - Daily international builder (Croatia Konzum CSV + Posokanei Eurozone-only, excluding converted RO/PL)
 *  - Instant observatory search by name (GET /api/prices/search) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ROOT, read, loadWorker, makeEnv, withNetwork, compare, peek, json, fakeD1, daysAgo, op, signedRemote, fakeOpenPrices } from './helpers.mjs';

const OpenSnap = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/build-open-prices.mjs')).href);
const IntlBuild = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/build-intl-prices.mjs')).href);
const Prefill = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/webclaw-prefill.mjs')).href);
const rules = Prefill.loadRules();

const Q_GR = { code: '05201004020338', market: 'GR', name: 'Caprice Classic', brand: 'Papadopoulou', quantity: '250g', currencies: ['EUR'] };

test('direct HTML reader: JSON-LD, Microdata, OpenGraph, and AggregateOffer OutOfStock guard', () => {
  const now = new Date('2027-01-02T10:00:00Z');
  // 1. JSON-LD @graph Product + Offer
  const ldHtml = `<!doctype html><html><head><title>Caprice 250g | TestShop</title>
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"TestShop"},{"@type":"Product","name":"Παπαδοπούλου Caprice 250g","gtin13":"5201004020338","offers":{"@type":"Offer","price":"3.49","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}]}</script>
    </head><body><h1>Παπαδοπούλου Caprice 250g</h1></body></html>`;
  const r1 = rules.fsWebFromHtml(Q_GR, 'https://www.testshop.gr/p/caprice', ldHtml, now);
  assert.equal(r1.status, 'ok');
  assert.equal(r1.offer.price, 3.49);
  assert.equal(r1.offer.currency, 'EUR');
  assert.equal(r1.offer.inStock, true);
  assert.equal(r1.offer.match, 'barcode');

  // 2. AggregateOffer OutOfStock with no offerCount must return out_of_stock (never slip through to Tier 3)
  const oosHtml = `<!doctype html><html><head><title>Caprice 250g</title>
    <script type="application/ld+json">{"@type":"Product","name":"Caprice 250g","sku":"5201004020338","offers":{"@type":"AggregateOffer","lowPrice":"3.49","priceCurrency":"EUR","availability":"https://schema.org/OutOfStock"}}</script>
    </head><body><h1>Caprice 250g</h1><p>5201004020338 3,49 €</p></body></html>`;
  const r2 = rules.fsWebFromHtml(Q_GR, 'https://www.testshop.gr/p/caprice-oos', oosHtml, now);
  assert.equal(r2.status, 'out_of_stock');

  // 3. Schema.org Microdata
  const microHtml = `<!doctype html><html><head><meta property="og:title" content="Caprice 250g"><meta property="og:site_name" content="GreekMarket"></head>
    <body><div itemtype="https://schema.org/Product"><meta itemprop="gtin13" content="5201004020338"><meta itemprop="price" content="3.25"><meta itemprop="priceCurrency" content="EUR"><link itemprop="availability" href="https://schema.org/InStock"></div></body></html>`;
  const r3 = rules.fsWebFromHtml(Q_GR, 'https://www.greekmarket.gr/p/caprice', microHtml, now);
  assert.equal(r3.status, 'ok');
  assert.equal(r3.offer.price, 3.25);

  // 4. Bot wall and carton guard
  const botHtml = `<html><body><h1>Just a moment...</h1><div id="cf-browser-verification">Checking your browser</div></body></html>`;
  assert.equal(rules.fsWebFromHtml(Q_GR, 'https://www.testshop.gr/p/x', botHtml, now).reason, 'bot_wall');
  const cartonHtml = `<html><head><script type="application/ld+json">{"@type":"Product","name":"Caprice 250g κιβώτιο 12 τεμάχια","gtin13":"5201004020338","offers":{"@type":"Offer","price":"38.00","priceCurrency":"EUR"}}</script></head><body></body></html>`;
  assert.equal(rules.fsWebFromHtml(Q_GR, 'https://www.testshop.gr/p/carton', cartonHtml, now).status, 'none');
});

test('hybrid Webclaw search spends 1 credit when direct HTML resolves a local shop whose snippet hid the barcode', async () => {
  const code = '5201004020338';
  const ldHtml = `<html><head><script type="application/ld+json">{"@type":"Product","name":"Caprice 250g","gtin13":"${code}","offers":{"@type":"Offer","price":"3.19","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}</script></head><body></body></html>`;
  let searchCalls = 0, scrapeCalls = 0;
  const meter = { credits: 0 };
  const res = await withNetwork([
    [/api\.webclaw\.io\/v1\/search/, () => {
      searchCalls++;
      return json({ results: [{ url: 'https://www.eshop-alpha.gr/caprice-250g', title: 'Caprice 250g', snippet: 'Delicious wafer rolls 250g' }] });
    }],
    [/api\.webclaw\.io\/v1\/scrape/, () => { scrapeCalls++; return json({ markdown: '' }); }],
    [/www\.eshop-alpha\.gr/, () => new Response(ldHtml, { headers: { 'Content-Type': 'text/html' } })],
  ], () => rules.fsWebclawSearchSmart({ WEBCLAW_API_KEY: 'test-key' }, Q_GR, undefined, meter));

  assert.equal(searchCalls, 1, '1 Webclaw /search credit');
  assert.equal(scrapeCalls, 0, '0 Webclaw /scrape credits needed');
  assert.equal(meter.credits, 1);
  assert.equal(res.offers.length, 1);
  assert.equal(res.offers[0].price, 3.19);
});

test('prefilled gr-web-v93 URL is live-confirmed at scan time for 0 Webclaw credits and upgraded to current', async () => {
  const code = '5201024005476';
  const oldDate = new Date(Date.now() - 10 * 864e5).toISOString();
  const shard = { schema: 1, built: oldDate, products: { [Prefill.key14(code)]: { t: oldDate, o: [{ r: 'FreshShop', p: 2.1, u: 'https://www.freshshop-live.gr/p/5476', n: 'Lays 95g', k: '95g', c: oldDate }] } } };
  const sr = signedRemote('https://data-liveconfirm.test/prices-data', { 'web/76.json': shard });
  const db = fakeD1('prices_db.sql');
  const env = makeEnv({ ...sr.env, FOODSCAN_PRICES_DB: db });
  const liveHtml = `<!doctype html><html><head><script type="application/ld+json">{"@type":"Product","name":"Lays 95g","gtin13":"${code}","offers":{"@type":"Offer","price":"1.95","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}</script></head><body></body></html>`;
  const r = await compare(code, {
    market: 'GR', env,
    extra: [
      ...sr.handlers,
      [/www\.freshshop-live\.gr/, () => new Response(liveHtml, { headers: { 'Content-Type': 'text/html' } })],
      [/api\.webclaw\.io/, () => { throw new Error('must not spend Webclaw credits'); }],
    ],
  });
  const ws = r.body.offers.filter(o => String(o.id).startsWith('ws:'));
  assert.equal(ws.length, 1);
  assert.equal(ws[0].price, 1.95, 'live updated price from HTML');
  assert.equal(ws[0].tier, 'current');
  assert.equal(ws[0].rankingEligible, true);
  assert.equal(ws[0].origin, 'live');
  assert.equal(ws[0].liveConfirmed, true);
  // Wait a tick for the fire-and-forget D1 cache write and confirm /api/prices/peek now serves the live-confirmed price!
  await new Promise(ok => setTimeout(ok, 20));
  const row = db.raw.prepare('SELECT status, payload FROM foodscan_web_prices WHERE barcode=? AND market=?').get(Prefill.key14(code), 'GR');
  assert.equal(row?.status, 'ok_with_data', 'live-confirmed price cached in D1');
  const pk = await peek([code], { market: 'GR', env: makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off', FOODSCAN_PRICES_DB: db }) });
  assert.equal(pk.body.items[0].best?.price, 1.95, 'peek serves cached live-confirmed price');
});

test('/api/prices/peek reads batched D1 cached web prices and licensed offers across markets', async () => {
  const code = '3017620422003', key = code.padStart(14, '0'), now = Date.now(), today = new Date(now).toISOString();
  const db = fakeD1('prices_db.sql');
  const cachedOffer = [{ retailer: 'Carrefour FR', price: 3.45, currency: 'EUR', url: 'https://www.carrefour.fr/p/nutella-400g', inStock: true, availability: 'in_stock', match: 'barcode', productTitle: 'Nutella 400g', packSize: '400g', checkedAt: today, countryCode: 'FR', countryEvidence: '', evidenceVersion: 3 }];
  db.raw.prepare('INSERT INTO foodscan_web_prices (barcode, market, status, payload, checked_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(key, 'FR', 'ok_with_data', JSON.stringify({ version: 2, items: cachedOffer }), now, now + 864e5);
  const env = makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off', FOODSCAN_PRICES_DB: db });
  const r = await peek([code], { market: 'FR', env });
  assert.equal(r.body.items[0].best?.price, 3.45, 'D1 cached web price appears in list/search peek');
  assert.equal(r.body.items[0].best?.retailer, 'Carrefour FR');
});

test('Open Prices ONLINE locations with unambiguous ccTLD are preserved in snapshot and ranked in their market', async () => {
  const code = '3017620422003', date = daysAgo(2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oponline-'));
  const gz = (name, rows) => fs.writeFileSync(path.join(dir, name + '.jsonl.gz'), zlib.gzipSync(rows.map(r => JSON.stringify(r)).join('\n') + '\n'));
  gz('proofs', [{ id: 10, type: 'RECEIPT', file_path: '0001/10.webp', draft: false }]);
  gz('locations', [
    { id: 100, type: 'ONLINE', website_url: 'https://www.lafourche.fr/', osm_brand: null, osm_name: null, osm_address_country_code: null },
    { id: 101, type: 'ONLINE', website_url: 'https://www.unknownshop.com/', osm_brand: null, osm_name: null, osm_address_country_code: null },
  ]);
  gz('products', [{ code, product_name: 'Nutella 400g', quantity: '400 g' }]);
  gz('prices', [
    { id: 1001, type: 'PRODUCT', product_code: code, price: '3.99', currency: 'EUR', date, price_per: null, price_is_discounted: false, location_id: 100, proof_id: 10, created: date + 'T10:00:00Z' },
    { id: 1002, type: 'PRODUCT', product_code: code, price: '1.99', currency: 'EUR', date, price_per: null, price_is_discounted: false, location_id: 101, proof_id: 10, created: date + 'T10:00:00Z' },
  ]);
  const snap = await OpenSnap.build(dir, { now: Date.now() });
  const shId = OpenSnap.shardOf(code.padStart(14, '0'));
  const sr = signedRemote('https://data-oponline.test/prices-data', { [`op/${shId}.json`]: { schema: 1, cutoff: snap.cutoff, built: snap.manifest.built, ...snap.shards[Number(shId)] } });
  const r = await compare(code, { items: [], market: 'FR', env: makeEnv(sr.env), extra: sr.handlers });
  assert.equal(r.body.offers.length, 1, 'generic .com dropped, .fr ONLINE shop kept');
  assert.equal(r.body.offers[0].retailer, 'lafourche.fr');
  assert.equal(r.body.offers[0].countryCode, 'FR');
  assert.equal(r.body.offers[0].storeScope, 'online');
  assert.equal(r.body.offers[0].rankingEligible, true);
  assert.equal(r.body.summary.lowestCurrentPrice, 3.99);
});

test('quick=1 caps Open Prices delta timeout to 650ms when snapshot is fresh (< 48h)', async () => {
  const code = '7622210449283', p = op({ code, price: 2.49, date: daysAgo(1), cc: 'DE', brand: 'Rewe' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opquick-'));
  const gz = (name, rows) => fs.writeFileSync(path.join(dir, name + '.jsonl.gz'), zlib.gzipSync(rows.map(r => JSON.stringify(r)).join('\n') + '\n'));
  gz('proofs', [{ id: 1, type: 'RECEIPT', file_path: '0001/1.webp', draft: false }]);
  gz('locations', [{ id: 10, type: 'OSM', osm_brand: 'Rewe', osm_name: 'Rewe Berlin', osm_address_country_code: 'DE', osm_lat: '52.5', osm_lon: '13.4' }]);
  gz('products', [{ code, product_name: 'Oreo', quantity: '154 g' }]);
  gz('prices', [{ id: 500, type: 'PRODUCT', product_code: code, price: '2.49', currency: 'EUR', date: daysAgo(1), location_id: 10, proof_id: 1, created: new Date(Date.now() - 3600e3).toISOString() }]);
  const snap = await OpenSnap.build(dir, { now: Date.now() });
  const shId = OpenSnap.shardOf(code.padStart(14, '0'));
  const sr = signedRemote('https://data-opquick.test/prices-data', { [`op/${shId}.json`]: { schema: 1, cutoff: snap.cutoff, built: snap.manifest.built, ...snap.shards[Number(shId)] } });
  const worker = await loadWorker(), t0 = Date.now();
  const res = await withNetwork([
    ...sr.handlers,
    [/prices\.openfoodfacts\.org/, async (_u, init) => { await new Promise((ok, bad) => { const tm = setTimeout(ok, 2500); init?.signal?.addEventListener('abort', () => { clearTimeout(tm); bad(new DOMException('aborted', 'AbortError')); }); }); return json({ items: [] }); }],
  ], () => worker.fetch(new Request(`https://quickop.test/api/prices/compare?barcode=${code}&market=DE&quick=1&fresh=1`, { headers: { 'CF-Connecting-IP': '198.51.100.77' } }), makeEnv(sr.env), { waitUntil() {} }));
  const ms = Date.now() - t0, body = await res.json();
  assert.ok(ms < 1400, `quick=1 did not stall for 2.5s (took ${ms}ms)`);
  assert.equal(body.providers.openPrices.via, 'snapshot');
  assert.equal(body.summary.lowestCurrentPrice, 2.49);
});

test('Hungary (HU) live statutory GVH Árfigyelő API returns HUF prices, handles ranges, keeps HU license, never leaks to DE', async () => {
  const code = '8076800195057';
  let huCalls = 0;
  const huPayload = {
    id: code, name: 'Barilla Spaghetti 500g', unit: 'kg', packaging: '0.5',
    chainStores: [
      { name: 'Lidl', imageUrl: 'lidl', prices: [{ type: 'NORMAL', amount: 649 }], pricesMax: [], priceSameEverywhere: true, availableInShops: ['l1', 'l2'] },
      { name: 'Tesco', imageUrl: 'tesco', prices: [{ type: 'NORMAL', amount: 620 }], pricesMax: [{ type: 'NORMAL', amount: 729 }], priceSameEverywhere: false, availableInShops: ['t1', 't2', 't3'] },
    ],
  };
  const huHandler = [/arfigyelo\.gvh\.hu/, () => { huCalls++; return json(huPayload); }];
  const rHu = await compare(code, { market: 'HU', env: makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off' }), extra: [huHandler] });
  assert.equal(huCalls, 1);
  assert.equal(rHu.body.currency, 'HUF');
  assert.equal(rHu.body.providers.arfigyelo?.status, 'ok_with_data');
  const lidl = rHu.body.offers.find(o => o.retailer === 'Lidl');
  const tesco = rHu.body.offers.find(o => o.retailer === 'Tesco');
  assert.equal(lidl.rankingEligible, true);
  assert.equal(lidl.price, 649);
  assert.equal(lidl.unitPrice, 1298);
  assert.match(lidl.sourceLicense, /Hungarian statutory/);
  assert.equal(tesco.rankingEligible, false, 'variable-price chain never ranks as cheapest');
  assert.deepEqual(tesco.priceRange, { low: 620, high: 729, stores: 3 });
  assert.equal(rHu.body.summary.lowestCurrentPrice, 649);

  // Non-HU market never calls arfigyelo.gvh.hu
  await compare(code, { market: 'DE', env: makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off' }), extra: [huHandler] });
  assert.equal(huCalls, 1, 'DE did not call HU API');
});

test('build-intl-prices parses Croatian Konzum CSV, excludes converted RO/PL, and worker serves signed intl shards', async () => {
  const csv1 = 'NAZIV PROIZVODA;ŠIFRA PROIZVODA;MARKA;NETO KOLIČINA;JEDINICA MJERE;MALOPRODAJNA CIJENA;POSEBAN OBLIK PRODAJE;CIJENA ZA JEDINICU MJERE;BARKOD;EAN BARKOD;BAZNA CIJENA\n' +
    'BARILLA 500G;1;BARILLA;0,50 kg;ko;1,49;NE;2,98;8076800195057;8076800195057;1,49\n' +
    'SALAMA LOOSE;2;X;1,00 kg;kg;19,99;NE;19,99;3850105180124;3850105180124;19,99\n';
  const csv2 = 'NAZIV PROIZVODA;ŠIFRA PROIZVODA;MARKA;NETO KOLIČINA;JEDINICA MJERE;MALOPRODAJNA CIJENA;POSEBAN OBLIK PRODAJE;CIJENA ZA JEDINICU MJERE;BARKOD;EAN BARKOD;BAZNA CIJENA\n' +
    'BARILLA 500G;1;BARILLA;0,50 kg;ko;1,49;NE;2,98;8076800195057;8076800195057;1,49\n';
  const today = daysAgo(0);
  const agg = IntlBuild.aggregateKonzumStores([IntlBuild.parseKonzumCsv(csv1), IntlBuild.parseKonzumCsv(csv2)], today);
  assert.equal(Object.keys(agg).length, 1, 'loose kg item skipped, packaged ko item kept');
  assert.equal(agg['08076800195057'][0][2], 1.49);

  // Posokanei EU: CY kept, RO/PL (converted non-EUR) strictly excluded
  const idMap = new Map([['p1', [{ ean: '8076800195057', match: 'reviewed' }]]]);
  const eu = IntlBuild.buildPosokaneiEu([{
    id: 'p1', retailer_prices: [
      { country: 'CY', retailer: 'alphamega', retailer_display_name: 'Alphamega', price: 1.65, last_updated: today + 'T00:00:00', is_discount: false },
      { country: 'RO', retailer: 'freshful', retailer_display_name: 'Freshful', price: 1.75, last_updated: today + 'T00:00:00', is_discount: false },
      { country: 'PL', retailer: 'frisco', retailer_display_name: 'Frisco', price: 1.55, last_updated: today + 'T00:00:00', is_discount: false },
    ],
  }], idMap, today);
  assert.ok(eu.has('CY') && !eu.has('RO') && !eu.has('PL'), 'only native EUR countries included');

  // Worker reads signed intl/hr shard in both compare() and peek()
  const shId = IntlBuild.shardOf('08076800195057');
  const shard = { v: 1, built: new Date().toISOString(), snapshot: today, country: 'HR', currency: 'EUR', source: { id: 'hr-konzum', label: 'Konzum cjenici (konzum.hr)', kind: 'licensed', url: 'https://www.konzum.hr/cjenici', license: 'NN 132/2026 art. 5' }, products: agg };
  const sr = signedRemote('https://data-intlhr.test/prices-data', { [`intl/hr/${shId}.json`]: shard });
  const env = makeEnv(sr.env);
  const rc = await compare('8076800195057', { market: 'HR', env, extra: sr.handlers });
  assert.equal(rc.body.summary.lowestCurrentPrice, 1.49);
  assert.equal(rc.body.offers[0].retailer, 'Konzum');
  assert.equal(rc.body.providers.intlFeed?.status, 'ok_with_data');
  const rp = await peek(['8076800195057'], { market: 'HR', env, extra: sr.handlers });
  assert.equal(rp.body.items[0].best?.price, 1.49);
});

test('GET /api/prices/search finds Greek observatory products by brand, generic word, or alias in milliseconds', async () => {
  const worker = await loadWorker(), env = makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off' });
  const ask = async (qs, method = 'GET') => withNetwork([], async () => {
    const res = await worker.fetch(new Request('https://search116.test/api/prices/search?' + qs, { method, headers: { 'CF-Connecting-IP': '198.51.100.88' } }), env, { waitUntil() {} });
    return { status: res.status, body: method === 'GET' ? await res.json() : null };
  });

  // Brand + size search
  const a = await ask('q=Barilla+500g&market=GR');
  assert.equal(a.status, 200);
  assert.ok(a.body.results.length >= 3, 'found Barilla 500g products: ' + a.body.results.length);
  assert.ok(a.body.results[0].lowestPrice > 0 && a.body.results[0].prices.length >= 2);

  // Brand-less Greek culinary search using words inverted index
  const b = await ask('q=' + encodeURIComponent('ελαιολαδο') + '&market=GR');
  assert.equal(b.status, 200);
  assert.ok(b.body.results.length >= 3, 'found olive oil products via words index: ' + b.body.results.length);

  // Non-GR market never leaks Greek prices
  const c = await ask('q=Barilla&market=DE');
  assert.equal(c.status, 200);
  assert.equal(c.body.results.length, 0);
  assert.equal(c.body.note, 'name_search_gr_only');

  // Short query rejected, HEAD matches status
  assert.equal((await ask('q=a&market=GR')).status, 400);
  assert.equal((await ask('q=a&market=GR', 'HEAD')).status, 400);
  assert.equal((await ask('q=Barilla&market=GR', 'HEAD')).status, 200);
});
