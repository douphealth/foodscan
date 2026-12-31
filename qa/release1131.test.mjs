/* 113.1: prices looked up where they help. Known pages before searches, no second payment for one price, a real monthly ceiling, only countries whose
 * prices can be read, and shops' own price files. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, read, makeEnv, compare, fakeD1, json, signedRemote, loadWorker } from './helpers.mjs';
const J = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/webclaw-prefill.mjs')).href), F = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/shop-feeds.mjs')).href);
const W = new Function(read('src/worker/webprices.js') + '\nreturn { fsWebFromPage, fsWebVerifyOffers, fsWebMonthly, fsWebclawMarket };')();
const CODE = '5201024005438', SHOP = 'https://www.kiosk-example.gr/p/3605', DAY = 864e5, ago = d => new Date(Date.now() - d * DAY).toISOString();
const PAGE = `# LAY'S CHORIZO & ONION 95gr\nModel: ${CODE}\n1,80€\n`, month = 'credits-' + new Date().toISOString().slice(0, 7);
function service({ page = PAGE, results = [{ url: SHOP, title: 'Lays', snippet: CODE }] } = {}) {
  const calls = [];
  return { calls, handler: [/^https:\/\/api\.webclaw\.io\/v1\/(search|scrape)/, url => { const kind = String(url).split('/').pop(); calls.push(kind); return json(kind === 'search' ? { results } : { markdown: page }); }] };
}
const setup = (extra = {}) => { const db = fakeD1('prices_db.sql'); return { db, env: makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off', FOODSCAN_PRICES_DB: db, WEBCLAW_API_KEY: 'test-key', FS_WEB_DEEP_WAIT_MS: '4000', ...extra }) }; };
const spent = async db => Number((await db.prepare('SELECT n FROM foodscan_web_budget WHERE day=?').bind(month).first())?.n || 0);

test('site: a product found before is read again on its own page (1 credit), and the web is searched only when that page has no price any more', async () => {
  const { db, env } = setup(), a = service();
  await compare(CODE, { market: 'GR', env, extra: [a.handler], deep: true });
  assert.deepEqual(a.calls, ['search', 'scrape']); assert.equal(await spent(db), 2, 'only what was used stays booked');
  await db.prepare('UPDATE foodscan_web_prices SET expires_at=0').run();
  const b = service({ page: PAGE.replace('1,80', '1,95') }), r = await compare(CODE, { market: 'GR', env, extra: [b.handler], deep: true });
  assert.deepEqual(b.calls, ['scrape']); assert.equal(r.body.offers.find(o => String(o.id).startsWith('ws:')).price, 1.95); assert.equal(await spent(db), 3);
  await db.prepare('UPDATE foodscan_web_prices SET expires_at=0').run();
  const c = service({ page: 'Not found' }); await compare(CODE, { market: 'GR', env, extra: [c.handler], deep: true });
  assert.deepEqual(c.calls, ['scrape', 'search', 'scrape']);
});
test('site: a price the daily job read in the last 3 days is not paid for again; an older one is read on its own page', async () => {
  for (const [CODE, days, want] of [['5200000000016', 1, []], ['5200000000023', 5, ['scrape']]]) { // two barcodes: a shard stays in memory for minutes
    const remote = 'https://data-1131.test/prices-' + days, entry = { t: ago(days), s: ago(days), o: [{ r: 'Kiosk', p: 1.8, u: SHOP, n: "LAY'S CHORIZO & ONION 95gr", k: '95gr', c: ago(days) }] };
    const sr = signedRemote(remote, { ['web/' + CODE.slice(-2) + '.json']: { schema: 1, built: new Date().toISOString(), products: { [J.key14(CODE)]: entry } } }), { env } = setup(sr.env), s = service({ page: PAGE.replace('5201024005438', CODE), results: [{ url: SHOP, title: 'Lays', snippet: CODE }] });
    const r = await compare(CODE, { market: 'GR', env, extra: [...sr.handlers, s.handler], deep: true, fresh: false });
    assert.deepEqual(s.calls, want, days + ' days'); assert.ok(r.body.offers.some(o => o.price === 1.8));
  }
});
test('site: the monthly ceiling holds, opens day by day, and a typo in it spends nothing', async () => {
  for (const v of ['0', '5', 'abc', '-1']) { const { env } = setup({ FS_WEB_MONTHLY_CREDITS: v }), s = service(); await compare(CODE, { market: 'GR', env, extra: [s.handler], deep: true }); assert.deepEqual(s.calls, [], v); }
  const { db, env } = setup({ FS_WEB_MONTHLY_CREDITS: '3000' }), s = service();
  await db.prepare('INSERT INTO foodscan_web_budget(day,n) VALUES(?,2996)').bind(month).run();
  await compare(CODE, { market: 'GR', env, extra: [s.handler], deep: true }); assert.deepEqual(s.calls, []); assert.equal(await spent(db), 2996);
  assert.deepEqual(W.fsWebMonthly({}, new Date('2026-12-01T00:00:00Z')), { limit: 2400, open: 232 }); assert.equal(W.fsWebMonthly({}, new Date('2026-12-31T00:00:00Z')).open, 2400);
});
test('countries: a paid search only where local shops print barcodes and the currency can be read', async () => {
  const { env } = setup(), s = service(); await compare(CODE, { market: 'US', env, extra: [s.handler], deep: true }); await compare(CODE, { market: 'JP', env, extra: [s.handler], deep: true });
  assert.deepEqual(s.calls, []);
  for (const [market, currency, ok] of [['FR', 'EUR', true], ['PL', 'PLN', true], ['GB', 'GBP', true], ['US', 'USD', false], ['NL', 'EUR', false]]) assert.equal(W.fsWebclawMarket({}, { market, currencies: [currency] }), ok, market);
  assert.equal(W.fsWebclawMarket({ FS_WEB_MARKETS: 'nl' }, { market: 'NL', currencies: ['EUR'] }), true);
});
test('prices are read in pounds and zloty; a per-kilo price and the lowest price of the last 30 days are not the price', () => {
  const at = (market, currency, tld, text) => { const q = { code: '05900512320359', market, currencies: [currency], quantity: '200 g' }, page = { url: `https://sklep.example.${tld}/p/1`, title: '', text: `# Demo 200 g\nEAN 5900512320359\n${text}` }, o = W.fsWebFromPage(q, page); return o ? W.fsWebVerifyOffers([o], [page], q)[0] : null; };
  assert.deepEqual([at('PL', 'PLN', 'pl', '4,99 zł').price, at('PL', 'PLN', 'pl', '4,99 zł').currency], [4.99, 'PLN']);
  assert.equal(at('PL', 'PLN', 'pl', 'Najniższa cena z 30 dni przed obniżką: 5,49 zł\n4,99 zł').price, 4.99); assert.equal(at('PL', 'PLN', 'pl', '24,95 zł/kg\n4,99 zł').price, 4.99);
  assert.equal(at('GB', 'GBP', 'co.uk', '£1.25').price, 1.25); assert.equal(at('GB', 'GBP', 'co.uk', '£6.25 per kg'), null); assert.equal(at('PL', 'PLN', 'pl', '4,99 €'), null, 'another currency');
  assert.equal(at('DE', 'EUR', 'de', '1,49 €\n(1 kg = 7,45 €)').price, 1.49); assert.equal(at('GR', 'EUR', 'gr', 'Χαμηλότερη τιμή 30 ημερών: 1,20 €\n1,49 €').price, 1.49);
  assert.equal(at('GR', 'EUR', 'gr', 'Αρχική τιμή: 2,10 €\n1,49 €').promo, true); assert.equal(at('GR', 'EUR', 'gr', '1,49 €').promo, undefined);
});
test('GET /api/prices/demand: barcodes opened three times or more, in two groups, with no counts', async () => {
  const { db, env } = setup(), day = new Date().toISOString().slice(0, 10), put = (c, n) => db.prepare('INSERT INTO foodscan_scan_daily(day,barcode,grade,price,photo,n) VALUES(?,?,?,?,1,?)').bind(day, c, 'source', 'none', n).run();
  await put('05201024005438', 12); await put('05200000000019', 4); await put('05200000000026', 2);
  const res = await (await loadWorker()).fetch(new Request('https://food-scan.test/api/prices/demand'), env, { waitUntil() {} });
  assert.equal(res.status, 200); assert.deepEqual(await res.json(), { days: 30, often: ['05201024005438'], some: ['05200000000019'] });
});
test('daily job: offers and moving prices are read sooner, steady ones later, a chain on its day', () => {
  const t = '2026-12-07T10:00:00.000Z', days = (e, d) => (J.nextLook({ t, ...e }, d) - Date.parse(t)) / DAY, o = [{ p: 2, u: 'https://shop.gr/p/1' }];
  assert.equal(days({ o: [{ ...o[0], d: 1 }] }, 1), 2); assert.equal(days({ o, h: [['a', 2], ['b', 2.2]] }, 2), 4); assert.equal(days({ o, h: [['a', 2], ['b', 2.2]] }), 7); assert.equal(days({ o, h: [['a', 2], ['b', 2]] }), 14);
  assert.equal(days({ o: [], m: 1 }), 45); assert.equal(days({ o: [], m: 2 }), 90);
  assert.equal(new Date(J.nextLook({ t, o: [{ p: 2, u: 'https://www.sklavenitis.gr/p/1' }], h: [['a', 2]] })).getUTCDay(), 5);
});
test('daily job: the month is spread over its days, two runs share one day, a new month starts again', () => {
  const a = J.allowance(null, 3100, new Date('2027-01-01T03:00:00Z')); assert.equal(a.room, 100);
  assert.equal(J.allowance({ month: '2027-01', credits: 100, day: '2027-01-01', today: 100 }, 3100, new Date('2027-01-01T15:00:00Z')).room, 0);
  assert.equal(J.allowance({ month: '2027-01', credits: 100, day: '2027-01-01', today: 100 }, 3100, new Date('2027-01-02T03:00:00Z')).room, 100);
  assert.equal(J.allowance({ month: '2027-01', credits: 3100, day: '2027-01-30', today: 9 }, 3100, new Date('2027-01-31T03:00:00Z')).room, 0);
  assert.equal(J.allowance({ month: '2027-01', credits: 3100, day: '2027-01-31', today: 9 }, 2800, new Date('2027-02-01T03:00:00Z')).room, 100);
});
test('daily job, whole run: known pages first, never more than the day\'s credits, and 0 look-ups means no call at all', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-1131-')), w = (f, j) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof j === 'string' ? j : JSON.stringify(j)); };
  const codes = Array.from({ length: 60 }, (_, i) => '52010240' + String(10000 + i)); w('cat/part-a.json', { products: codes.map(code => ({ code, brands: 'x', product_name: 'Demo' })) });
  const old = { t: ago(20), s: ago(20), o: [{ r: 'Shop', p: 1, u: `https://shop.example.gr/p/${codes[7]}`, n: 'Demo 95gr', k: '95gr', c: ago(20) }] };
  w('prev/07.json', { schema: 1, products: { [J.key14(codes[7])]: old } }); w('prev/manifest.json', {}); w('seeds/x', '');
  // the service, in the child process: every barcode has one Greek shop page
  w('fake.mjs', `import fs from 'node:fs';globalThis.fetch=async(u,o)=>{u=String(u);if(u.endsWith('/usage'))return Response.json({credits_used:0,credits_remaining:9000});const b=JSON.parse(o.body);fs.appendFileSync(process.env.LOG,u.split('/').pop()+' '+(b.query||b.url)+'\\n');const c=String(b.query||b.url).match(/52\\d{11}/)[0];return Response.json(u.endsWith('/search')?{results:[{url:'https://shop.example.gr/p/'+c,title:c}]}:{markdown:'# Demo 95gr\\nEAN '+c+'\\n1,80 €'})};`);
  const go = (out, env) => new Promise((ok, no) => execFile(process.execPath, ['--import', pathToFileURL(path.join(dir, 'fake.mjs')).href, path.join(ROOT, 'price-refresh/tools/webclaw-prefill.mjs'), '--catalogue', path.join(dir, 'cat'), '--seeds', path.join(dir, 'seeds'), '--prev', path.join(dir, 'prev'), '--out', path.join(dir, out), '--parallel', '3'],
    { env: { ...process.env, WEBCLAW_API_KEY: 'k', WEBCLAW_SEARCHES_PER_MINUTE: '6000', LOG: path.join(dir, out + '.log'), ...env } }, e => e ? no(e) : ok({ m: JSON.parse(fs.readFileSync(path.join(dir, out, 'manifest.json'))), calls: fs.existsSync(path.join(dir, out + '.log')) ? fs.readFileSync(path.join(dir, out + '.log'), 'utf8').trim().split('\n') : [] })));
  const now = new Date(), left = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate() - now.getUTCDate() + 1, monthly = String(40 * left); // 40 credits today
  const [a, b, c] = await Promise.all([go('a', { WEBCLAW_MONTHLY_CREDITS: monthly }), go('b', { WEBCLAW_DAILY_LOOKUPS: '0' }), go('c', { WEBCLAW_MONTHLY_CREDITS: 'many' })]);
  assert.equal(a.calls[0], 'scrape https://shop.example.gr/p/' + codes[7]); assert.ok(a.calls.length <= 40 && a.calls.length >= 30, String(a.calls.length)); assert.equal(a.m.spend.today, a.calls.length); assert.equal(a.m.failed, 0);
  assert.ok(!a.calls.includes('search ' + codes[7])); assert.equal(J.readShards(path.join(dir, 'a')).get(J.key14(codes[7])).o[0].p, 1.8);
  assert.deepEqual([b.calls, b.m.reason, b.m.withPrice], [[], 'paused', 1]); assert.deepEqual([c.calls, c.m.reason], [[], 'budget']);
  fs.rmSync(dir, { recursive: true, force: true });
});
test('a shop\'s own price file: Skroutz, BestPrice and Google formats; sold out, foreign address, wrong barcode and other currency are left out', () => {
  const feed = { id: 'demo', retailer: 'Demo', host: 'demo.gr' }, u = 'https://www.demo.gr/p/1';
  const xml = `<store><products><product><name><![CDATA[Γάλα Demo 1lt]]></name><link>${u}</link><price_with_vat>1.89</price_with_vat><ean>5201024005438</ean><instock>Y</instock><availability>Άμεση παραλαβή</availability></product>
   <product><title>Demo 95g</title><productURL>${u}2</productURL><price>1,20</price><ean>3017620422003</ean><stock>Y</stock></product></products>
   <item><title>Demo &amp; Co 400 g</title><link>${u}3</link><g:price>4.98 EUR</g:price><g:sale_price>3.98 EUR</g:sale_price><g:gtin>4008400401621</g:gtin><g:availability>in_stock</g:availability></item>
   <item><title>A 400 g</title><link>${u}4</link><g:price>4.98 EUR</g:price><g:gtin>8076809513753</g:gtin><g:availability>out of stock</g:availability></item>
   <item><title>A 400 g</title><link>https://other.gr/p/4</link><g:price>4.98 EUR</g:price><g:gtin>8076809513753</g:gtin></item><item><title>A 400 g</title><link>${u}5</link><g:price>4.98 USD</g:price><g:gtin>8076809513753</g:gtin></item>
   <item><title>A 400 g</title><link>${u}6</link><g:price>4.98 EUR</g:price><g:gtin>8076809513754</g:gtin></item></store>`;
  const { products, refused } = F.parseFeed(xml, feed);
  assert.deepEqual([...products].map(([k, e]) => [k, e.o[0].p, e.o[0].d || 0]), [['05201024005438', 1.89, 0], ['03017620422003', 1.2, 0], ['04008400401621', 3.98, 1]]); assert.deepEqual(refused, { sold_out: 1, address: 1, price: 1, barcode: 1 });
  const state = new Map(Array.from({ length: 30 }, (_, i) => ['k' + i, { f: 'demo', o: [{ p: 1 }] }])); assert.equal(F.merge(state, feed, products).reason, 'shrank'); assert.equal(state.size, 30);
  const s2 = new Map([['x', { f: 'demo', o: [] }]]); F.merge(s2, feed, products); assert.equal(s2.size, 3);
  assert.deepEqual(J.plan([{ code: '5201024005438', brands: 'x' }], new Set(), s2), [], 'no credit for what the shop tells us itself');
});
test('an offer as WooCommerce prints it gives the price to pay; a price without VAT and an old price are never taken', () => {
  const at = (text, { market = 'GR', cur = 'EUR', tld = 'gr', quantity = '200 g', title = 'Demo 200 g', path = '/p/1', code = '\nBarcode 5201024005438' } = {}) => { const q = { code: '05201024005438', market, currencies: [cur], quantity }, page = { url: `https://shop.example.${tld}${path}`, title: '', text: `# ${title}\n${text}${code}` }, o = W.fsWebFromPage(q, page); return o ? W.fsWebVerifyOffers([o], [page], q)[0]?.price ?? null : null; };
  assert.equal(at('2,10 € Αρχική τιμή ήταν: 2,10 €. 1,49 € Η τρέχουσα τιμή είναι: 1,49 €.'), 1.49);
  assert.equal(at('9,99 zł Pierwotna cena wynosiła: 9,99zł. 6,79 zł Aktualna cena wynosi: 6,79zł.\nCena za 1 kg:\n61,73zł', { market: 'PL', cur: 'PLN', tld: 'pl' }), 6.79);
  assert.equal(at('3,60 zł netto (3,78 zł brutto)', { market: 'PL', cur: 'PLN', tld: 'pl' }), 3.78);
  assert.equal(at('2,10 €\n1,49 €'), null, 'two prices with no words between them stay ambiguous');
  // the whole barcode in the page's own address; the size printed right under the name, only when it is the known one
  assert.equal(at('1,49 €', { code: '', path: '/p/demo-5201024005438' }), 1.49); assert.equal(at('1,49 €', { code: '', path: '/p/demo-95201024005438' }), null); assert.equal(at('1,49 €', { code: '', path: '/p?x=5201024005438' }), null);
  assert.equal(at('0.64 €', { code: '', title: 'Hopla 200 g', path: '/p/demo-5201024005438' }), null, 'a "no longer sold" page');
  assert.equal(at('999,00 €'), null, 'a placeholder'); assert.equal(at('26,30 €', { title: 'Demo 200 g · Κιβώτιο 10 τεμ' }), null, 'a trade carton');
  assert.equal(at('0,45 €\n(2,25 € L/Kg)'), 0.45); assert.equal(at('2,59 zł\n(12,95 zł kg)', { market: 'PL', cur: 'PLN', tld: 'pl' }), 2.59);
  assert.equal(at('200 g\n1,49 €', { title: 'Demo' }), 1.49); assert.equal(at('400 g\n1,49 €', { title: 'Demo' }), null); assert.equal(at('200 g\n1,49 €', { title: 'Demo', quantity: '' }), null);
});
test('daily job: at most 16 searches in any minute, and "too many requests" makes everybody wait instead of ending the day', async () => {
  let t = 1e6; const p = J.pacer(16, () => t, async ms => { t += ms; }), at = []; for (let i = 0; i < 40; i++) { await p.turn(); at.push(t); }
  for (const x of at) assert.ok(at.filter(y => y >= x && y < x + 60000).length <= 16);
  const before = t; p.hold(30000); await p.turn(); assert.ok(t - before >= 30000);
});
