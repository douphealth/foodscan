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
