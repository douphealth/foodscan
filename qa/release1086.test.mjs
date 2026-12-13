/* 108.6 regression tests. Each one fails on 108.5.0 (8efbe22) for the defect it names. */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, withNetwork, json } from './helpers.mjs';

const gtin = body => { let t = 0; for (let i = body.length - 1, w = 3; i >= 0; i--, w = 4 - w) t += Number(body[i]) * w; return body + ((10 - t % 10) % 10); };
const instance = async n => (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + `?i1086=${n}-${Date.now()}`)).default;
const offProduct = code => json({ status: 1, code, product: { code, product_name: 'Test product ' + code, brands: 'Test', lang: 'en', countries_tags: ['en:greece'],
  nutriments: { 'energy-kcal_100g': 100, fat_100g: 1, 'saturated-fat_100g': 0.5, carbohydrates_100g: 20, sugars_100g: 5, proteins_100g: 2, salt_100g: 0.1 } } });

async function lookups(env, workers, codes) {
  const reads = [];
  const off = [/^https:\/\/world\.openfoodfacts\.org\/api\/v[23]/, async url => { reads.push(String(url).match(/product\/(\d+)/)?.[1]); return offProduct(reads.at(-1)); }];
  const blocked = [/./, async () => new Response('not in this test', { status: 404 })];
  return withNetwork([off, blocked], async () => {
    const out = [];
    for (let i = 0; i < codes.length; i++) {
      const w = workers[i % workers.length];
      const r = await w.fetch(new Request(`https://food-scan.test/api/product/${codes[i]}`, { headers: { 'CF-Connecting-IP': `198.51.100.${i + 1}` } }), env, { waitUntil() {} });
      out.push({ status: r.status, retry: r.headers.get('Retry-After') });
    }
    return { reads, out };
  });
}

test('108.6: when the shared gate cannot be read, instances refuse the Open Food Facts read instead of each using its own budget', async () => {
  const broken = { prepare() { throw new Error('D1 down'); } };
  const a = await instance(1), b = await instance(2);
  const { reads, out } = await lookups(makeEnv({ FOODSCAN_PRICES_DB: broken }), [a, b], [gtin('400000000011'), gtin('400000000012')]);
  assert.equal(reads.length, 0, 'no instance read Open Food Facts on its own budget: ' + JSON.stringify(reads));
  assert.deepEqual(out.map(o => o.status), [429, 429], 'each lookup is an explicit 429, so the phone reads Open Food Facts itself');
  assert.ok(out.every(o => Number(o.retry) >= 1), 'with a Retry-After');
});

test('108.6: after a gate failure the database is not asked again for 30 s (no added latency per lookup during an outage)', async () => {
  let calls = 0;
  const broken = { prepare() { calls++; throw new Error('D1 down'); } };
  const w = await instance(3);
  await lookups(makeEnv({ FOODSCAN_PRICES_DB: broken }), [w], [gtin('400000000021'), gtin('400000000022'), gtin('400000000023')]);
  assert.equal(calls, 1, 'one failed attempt, then the instance waits 30 s before trying the gate again');
  const health = await (await w.fetch(new Request('https://food-scan.test/api/health'), makeEnv({ FOODSCAN_PRICES_DB: broken }), { waitUntil() {} })).json();
  assert.match(health.requestBudgets.sharedGate, /^unreachable: upstream reads refused until \d{4}-/, 'health says the gate is down and reads are refused');
});

const page = async (w, p, env) => w.fetch(new Request(`https://food-scan.test${p}`, { redirect: 'manual' }), env, { waitUntil() {} });

test('108.6: /products/<code> without the public catalogue sends people and crawlers to /p/<code> (302), not a lasting 503', async () => {
  const w = await instance(4), code = '5201004023360';
  const r = await page(w, `/products/${code}`, makeEnv());
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('Location'), `https://food-scan.test/p/${code}`);
  const padded = await page(w, `/products/0${code}`, makeEnv());
  assert.equal(padded.status, 301, 'a padded code is still first made canonical');
  assert.equal((await page(w, '/products/abc', makeEnv())).status, 404, 'not a barcode: still 404');
});

test('108.6: /products/<code> for a barcode with no approved public page also goes to /p/<code>', async () => {
  const w = await instance(5), code = '5201004023360';
  const empty = { prepare() { return { bind() { return this; }, async first() { return null; }, async all() { return { results: [] }; }, async run() { return {}; } }; } };
  const r = await page(w, `/products/${code}`, makeEnv({ FOODSCAN_PUBLIC_PAGES_ENABLED: '1', FOODSCAN_PUBLIC_DB: empty }));
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('Location'), `https://food-scan.test/p/${code}`);
});

/* ---- web price search: spending, duplicate searches, abuse limits (108.6) ---- */
import { compare, fakeD1, fakeOpenPrices } from './helpers.mjs';
const WCODE = '3017620422003';
const WPAGE = `# Nutella 400g | Marché Plus\nBarcode: ${WCODE}\nPrix: 3,29 €\nLivraison en France`;
function webFakes({ modelDelay = 0, fail = false } = {}) {
  const calls = { firecrawl: 0, anthropic: 0, lookups: 0 }; // lookups: searches by barcode (one per lookup; a lookup may add a second query by name)
  const offer = { url: 'https://www.marche-plus.fr/p/nutella-400g', retailer: 'Marché Plus', price: 3.29, currency: 'EUR', inStock: true, match: 'barcode', productTitle: 'Nutella 400g', packSize: '400 g', countryCode: 'FR', countryEvidence: 'Livraison en France' };
  return { calls, handlers: [
    [/api\.firecrawl\.dev\/v2\/search/, async (u, init) => { calls.firecrawl++; if (/^"\d{8,14}"/.test(JSON.parse(init.body).query)) calls.lookups++; if (fail) return new Response('down', { status: 502 }); return json({ data: { web: [{ url: offer.url, title: 'Nutella 400g', markdown: WPAGE }] } }); }],
    [/api\.firecrawl\.dev\/v2\/scrape/, async () => json({ data: { markdown: WPAGE } })],
    [/api\.anthropic\.com\/v1\/messages/, async () => { calls.anthropic++; if (modelDelay) await new Promise(r => setTimeout(r, modelDelay));
      return json({ id: 'm', type: 'message', role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ offers: [offer] }) }] }); }],
  ] };
}
const webEnv = (db, extra = {}) => makeEnv({ FIRECRAWL_API_KEY: 'fc-test', ANTHROPIC_API_KEY: 'sk-ant-test', FOODSCAN_PRICES_DB: db, FS_WEB_WAIT_MS: '3000', ...extra });

test('108.6: a daily limit of 0, or an invalid one, spends nothing (the first lookup of the day used to be allowed whatever the limit)', async () => {
  for (const limit of ['0', 'abc', '-1', '', '2.5']) {
    const f = webFakes(), db = fakeD1('prices_db.sql');
    const { body } = await compare(WCODE, { market: 'FR', env: webEnv(db, { FS_WEB_DAILY_LIMIT: limit }), extra: f.handlers });
    assert.equal(f.calls.firecrawl + f.calls.anthropic, 0, `FS_WEB_DAILY_LIMIT=${JSON.stringify(limit)} must not call the provider`);
    assert.equal(body.providers.webSearch.status, 'unavailable');
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM foodscan_web_budget').first()).n, 0, 'no budget row is written');
  }
});

test('108.6: the deep=1 follow-up joins the search already running instead of paying for a second one', async () => {
  const db = fakeD1('prices_db.sql'), f = webFakes({ modelDelay: 400 });
  const first = await compare(WCODE, { market: 'FR', env: webEnv(db, { FS_WEB_WAIT_MS: '50' }), extra: f.handlers });
  assert.equal(first.body.providers.webSearch.reason, 'pending');
  const deep = await compare(WCODE, { market: 'FR', deep: true, env: webEnv(db, { FS_WEB_WAIT_MS: '50', FS_WEB_DEEP_WAIT_MS: '5000' }), extra: f.handlers });
  assert.equal(deep.body.offers.filter(x => x.id.startsWith('ws:')).length, 1);
  assert.equal(f.calls.lookups, 1, 'one paid search for one product');
});

test('108.6: two servers asked for the same product at once make ONE paid search; the second waits for the first one\'s answer', async () => {
  const db = fakeD1('prices_db.sql'), f = webFakes({ modelDelay: 500 }), opf = fakeOpenPrices([]);
  const a = await instance(10), b = await instance(11), env = webEnv(db, { FS_WEB_WAIT_MS: '50', FS_WEB_DEEP_WAIT_MS: '5000' });
  const ask = (w, deep, ip) => w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${WCODE}&market=FR&fresh=1${deep ? '&deep=1' : ''}`, { headers: { 'CF-Connecting-IP': ip } }), env, { waitUntil() {} }).then(r => r.json());
  const [x, y] = await withNetwork([...opf.handlers, ...f.handlers], async () => {
    const one = await ask(a, false, '203.0.113.21');
    const two = await ask(b, true, '203.0.113.22');
    await new Promise(r => setTimeout(r, 700)); // let the first server's background search end inside the fake network
    return [one, two];
  });
  assert.equal(x.providers.webSearch.reason, 'pending');
  assert.equal(y.offers.filter(o => o.id.startsWith('ws:')).length, 1, 'the second server answered from the first server\'s search');
  assert.equal(f.calls.lookups, 1, 'one paid search across both servers');
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM foodscan_web_claims').first()).n, 0, 'the claim is released when the search ends');
});

test('108.6: after 3 provider failures the server stops calling the provider for a while (each failed call had spent budget)', async () => {
  const w = await instance(12), db = fakeD1('prices_db.sql'), f = webFakes({ fail: true }), opf = fakeOpenPrices([]), env = webEnv(db);
  const codes = ['3017620422003', '5449000214911', '8076800195057', '5000157024671'];
  await withNetwork([...opf.handlers, ...f.handlers], async () => {
    for (const [i, code] of codes.entries()) await w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${code}&market=FR&fresh=1`, { headers: { 'CF-Connecting-IP': `203.0.113.${40 + i}` } }), env, { waitUntil() {} });
  });
  assert.equal(f.calls.lookups, 3, 'the 4th product is not searched while the provider is failing');
});

test('108.6: one address may start at most 5 paid searches an hour', async () => {
  const w = await instance(13), db = fakeD1('prices_db.sql'), f = webFakes(), opf = fakeOpenPrices([]), env = webEnv(db);
  const codes = ['3017620422003', '5449000214911', '8076800195057', '5000157024671', '7622300441937', '3161711001971', '5201004023360'];
  await withNetwork([...opf.handlers, ...f.handlers], async () => {
    for (const code of codes) await w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${code}&market=FR&fresh=1`, { headers: { 'CF-Connecting-IP': '203.0.113.77' } }), env, { waitUntil() {} });
  });
  assert.equal(f.calls.lookups, 5);
});

/* ---- HEAD answers what GET would answer (108.6) ---- */
test('108.6: HEAD on the price API gives the status GET would (404 unknown path, 400 bad barcode, 405 POST-only), never a blanket 200', async () => {
  const w = await instance(14), env = makeEnv();
  const head = p => w.fetch(new Request(`https://food-scan.test${p}`, { method: 'HEAD' }), env, { waitUntil() {} });
  assert.equal((await head('/api/prices/nonsense')).status, 404);
  assert.equal((await head('/api/prices/compare?barcode=123')).status, 400);
  assert.equal((await head('/api/prices/confirm')).status, 405);
  const ok = await head('/api/prices/compare?barcode=3017620422003');
  assert.equal(ok.status, 200); assert.match(ok.headers.get('Content-Type') || '', /application\/json/);
});

test('108.6: HEAD on a product page answers like GET (same status and robots header), not a fixed 200', async () => {
  const w = await instance(15), code = gtin('400000000031'); // a valid code Open Food Facts does not have
  const network = [[/openfoodfacts\.org/, async () => json({ status: 0, status_verbose: 'product not found' }, 404)], [/./, async () => new Response('no', { status: 404 })]];
  const [g, h] = await withNetwork(network, async () => {
    const env = makeEnv();
    const get = await w.fetch(new Request(`https://food-scan.test/p/${code}`), env, { waitUntil() {} });
    const head = await w.fetch(new Request(`https://food-scan.test/p/${code}`, { method: 'HEAD' }), env, { waitUntil() {} });
    return [get, head];
  });
  assert.equal(g.status, 404, 'GET: not found');
  assert.equal(h.status, g.status, 'same status as GET');
  assert.equal(h.headers.get('X-Robots-Tag'), g.headers.get('X-Robots-Tag'));
  assert.equal(await h.text(), '');
});

/* ---- backups (108.6) ---- */
test('108.6: two backups at the same moment cannot both pass the 5-second gap, and expired backups are deleted', async () => {
  const w = await instance(16), db = fakeD1('food_db.sql'), env = makeEnv({ FOODSCAN_SYNC: '1', FOOD_DB: db });
  const key = 'k'.repeat(43), post = () => w.fetch(new Request('https://food-scan.test/api/sync', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: 'QUJD' }) }), env, { waitUntil() {} });
  const statuses = (await Promise.all([post(), post()])).map(r => r.status).sort();
  assert.deepEqual(statuses, [204, 429]);
  db.prepare("INSERT INTO cloud_sync_v2(id,payload,created_at,updated_at) VALUES('old','QUJD',0,0)").run();
  const w2 = await instance(17); // a fresh server runs the hourly clean-up on its first backup
  await w2.fetch(new Request('https://food-scan.test/api/sync', { method: 'POST', headers: { Authorization: `Bearer ${'m'.repeat(43)}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: 'QUJD' }) }), env, { waitUntil() {} });
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM cloud_sync_v2 WHERE id='old'").first().then(r => r.n), 0, 'a backup older than 180 days is gone');
});

test('108.6: a huge request body is not read to the end (the price endpoints stop at their cap)', async () => {
  const w = await instance(18), env = makeEnv({ FOODSCAN_PRICES_DB: fakeD1('prices_db.sql') });
  let pulled = 0; const chunk = new Uint8Array(64 * 1024).fill(32), total = 160; // 10 MB of spaces, no Content-Length
  const body = new ReadableStream({ pull(c) { if (pulled >= total) return c.close(); pulled++; c.enqueue(chunk); } });
  const res = await w.fetch(new Request('https://food-scan.test/api/prices/outcome', { method: 'POST', body, duplex: 'half', headers: { 'Content-Type': 'application/json', Origin: 'https://food-scan.test' } }), env, { waitUntil() {} });
  assert.equal(res.status, 400);
  assert.ok(pulled < 5, `stopped after ${pulled} of ${total} chunks`);
});

test('108.6: an oversized Open Prices answer is not read to the end (upstream reads stop at their cap)', async () => {
  const w = await instance(19), env = makeEnv(), code = gtin('400000000014');
  const pulls = [], chunk = new Uint8Array(64 * 1024).fill(32), total = 160; // 10 MB of spaces per answer, no Content-Length
  const huge = () => { const i = pulls.push(0) - 1; return new Response(new ReadableStream({ pull(c) { if (pulls[i] >= total) return c.close(); pulls[i]++; c.enqueue(chunk); } }), { headers: { 'Content-Type': 'application/json' } }); };
  const res = await withNetwork([[/prices\.openfoodfacts\.org/, async () => huge()], [/./, async () => new Response('not in this test', { status: 404 })]],
    () => w.fetch(new Request(`https://food-scan.test/api/prices/compare?barcode=${code}&fresh=1`, { headers: { 'CF-Connecting-IP': '203.0.113.219' } }), env, { waitUntil() {} }));
  await res.json(); // still a JSON answer
  assert.ok(pulls.length > 0, 'Open Prices was asked');
  assert.ok(pulls.every(n => n <= 80), `each answer stopped at the 5 MB cap (chunks read: ${pulls.join(', ')} of ${total})`);
});
