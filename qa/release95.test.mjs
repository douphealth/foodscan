/* 95: search-result pages never count as product pages; the scan-outcome table creates itself when prices_db.sql was not re-run. */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, compare, json, fakeD1, loadWorker, signedRemote } from './helpers.mjs';
const P = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/webclaw-prefill.mjs')).href);

const CODES = ['5201024005483', '5201024005490', '5201024005476']; let n = 0;
async function webOffers(u) {
  const code = CODES[n], url = `https://data-webpre95-${++n}.test/prices-data`, today = new Date().toISOString();
  const shard = { schema: 1, built: today, products: { [P.key14(code)]: { t: today, o: [{ r: 'Kiosk Example', p: 1.8, u, n: "LAY'S 95gr", k: '95gr', c: today }] } } };
  const sr = signedRemote(url, { [`web/${code.slice(-2)}.json`]: shard }); // 101: a remote shard is used only when a signed manifest lists it
  const live = [/api\.webclaw\.io|api\.anthropic|api\.firecrawl/, () => { throw new Error('no live search in this test'); }];
  const r = await compare(code, { market: 'GR', env: makeEnv(sr.env), extra: [...sr.handlers, live] });
  return r.body.offers.filter(x => String(x.id).startsWith('ws:'));
}
test('a shop search-result page (?q=… or /el/search) is not a product page, a product page with ?id= still is', async () => {
  assert.equal((await webOffers('https://www.kiosk-example.gr/products?q=5201024005483')).length, 0, '?q=');
  assert.equal((await webOffers('https://www.kiosk-example.gr/el/search/lays')).length, 0, '/el/search');
  assert.equal((await webOffers('https://www.kiosk-example.gr/product?id=3605')).length, 1, 'product page with an id');
});
// 108.6: tables come from d1-schema/prices_db.sql, never from a request. Without the migration an outcome is not recorded (and nothing breaks).
test('scan outcomes on a database where prices_db.sql was never run are not recorded and nothing breaks', async () => {
  const bare = fakeD1(), w = await loadWorker(), e = makeEnv({ FOODSCAN_PRICES_DB: bare });
  const r0 = await w.fetch(new Request('https://food-scan.test/api/prices/outcome', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://food-scan.test' }, body: JSON.stringify({ barcode: '5201024005438', grade: 'none', price: 'none', photo: false }) }), e, { waitUntil() {} });
  assert.equal(r0.status, 202); assert.equal((await r0.json()).recorded, false);
});
test('scan outcomes are recorded on a database built from prices_db.sql', async () => {
  const db = fakeD1('prices_db.sql'), TOKEN = 'z'.repeat(40), env = makeEnv({ FOODSCAN_PRICES_DB: db, FOODSCAN_PRICES_ADMIN_TOKEN: TOKEN }), worker = await loadWorker();
  const post = body => worker.fetch(new Request('https://food-scan.test/api/prices/outcome', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://food-scan.test' }, body: JSON.stringify(body) }), env, { waitUntil() {} }).then(r => r.json());
  assert.equal((await post({ barcode: '5201024005438', grade: 'none', price: 'none', photo: false })).recorded, true);
  const r = await (await worker.fetch(new Request('https://food-scan.test/api/prices/outcome?days=7', { headers: { Authorization: 'Bearer ' + TOKEN } }), env, { waitUntil() {} })).json();
  assert.equal(r.opens, 1); assert.equal(r.rows[0].no_grade, 1);
});
