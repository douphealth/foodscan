/* FoodScan 109: two bottlenecks measured on the live 108.0.0 (10 Dec 2026).
 * 1. The daily price refresh, scheduled for 02:37 UTC, started hours late on GitHub (usually 10:00-13:00, once a day late).
 *    Four triggers now stand by and a gate lets a scheduled run go ahead only when the published data is at least 10 hours old.
 * 2. Bazaar's own product page took about 0.7-0.9 s from Cloudflare while a quick price answer waited only 700 ms for it,
 *    so nearly every Bazaar product needed two requests. The budget is now 1000 ms. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldRun, MIN_HOURS } from '../price-refresh/tools/refresh-gate.mjs';
import { loadWorker, makeEnv, withNetwork, fakeOpenPrices, read } from './helpers.mjs';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const hoursAgo = h => new Date(NOW - h * 3600e3).toISOString();

test('109 gate: a scheduled run goes ahead only when the published data is at least 10 hours old', () => {
  assert.equal(MIN_HOURS, 10);
  assert.equal(shouldRun({ event: 'schedule', built: hoursAgo(3), now: NOW }).run, false);
  assert.equal(shouldRun({ event: 'schedule', built: hoursAgo(9.9), now: NOW }).run, false);
  assert.equal(shouldRun({ event: 'schedule', built: hoursAgo(10), now: NOW }).run, true);
  assert.equal(shouldRun({ event: 'schedule', built: hoursAgo(30), now: NOW }).run, true);
});

test('109 gate: a run by hand always goes ahead, and so does a scheduled run when the build time cannot be read', () => {
  assert.equal(shouldRun({ event: 'workflow_dispatch', built: hoursAgo(1), now: NOW }).run, true);
  assert.equal(shouldRun({ event: 'schedule', built: null, now: NOW }).run, true);
  assert.equal(shouldRun({ event: 'schedule', built: 'not a date', now: NOW }).run, true);
  assert.equal(shouldRun({ event: 'schedule', built: hoursAgo(-2), now: NOW }).run, true, 'a build time in the future is not trusted');
});

test('109 workflow: four daily triggers, and the refresh job runs only when the gate says so', () => {
  const y = read('.github/workflows/refresh-prices.yml');
  assert.deepEqual([...y.matchAll(/- cron: '([^']+)'/g)].map(m => m[1]), ['37 2 * * *', '37 8 * * *', '37 14 * * *', '37 20 * * *']);
  assert.match(y, /\n  gate:\n[\s\S]*?node price-refresh\/tools\/refresh-gate\.mjs "https:\/\/raw\.githubusercontent\.com\/\$\{\{ github\.repository \}\}\/prices-data\/manifest\.json"/);
  assert.match(y, /\n  refresh:\n    needs: gate\n    if: needs\.gate\.outputs\.run == 'true'\n/);
  assert.match(y, /workflow_dispatch: \{\}/);
});

// ---------- the shop budget, on the REAL worker with a fake network ----------
const CODE = '5201156039714'; // in the bundled Bazaar seed, with the shop's product path; no chain price of the observatory (116: with one in hand the answer does not wait a second for the shop)
const shopPage = ms => async () => {
  await new Promise(r => setTimeout(r, ms));
  return new Response(`<div itemscope itemtype="https://schema.org/Product"><meta itemprop="gtin13" content="${CODE}"><meta itemprop="price" content="0.95"><meta itemprop="priceCurrency" content="EUR"></div>`, { headers: { 'Content-Type': 'text/html' } });
};
let ip = 1;
async function quickAnswer(shopMs) {
  const worker = await loadWorker(), pending = [], ctx = { waitUntil: p => pending.push(p) };
  const env = makeEnv({ FOODSCAN_PRICE_DATA_URL: 'off' });
  return withNetwork([...fakeOpenPrices([]).handlers, [/bazaar-online\.gr/, shopPage(shopMs)]], async () => {
    const req = new Request(`https://food-scan.test/api/prices/compare?barcode=${CODE}&market=GR&quick=1&fresh=1`, { headers: { 'CF-Connecting-IP': '198.51.100.' + (ip++ % 250 + 1) } });
    const t0 = Date.now(), res = await worker.fetch(req, env, ctx), ms = Date.now() - t0, body = await res.json();
    await Promise.allSettled(pending);
    return { res, body, ms };
  });
}

test('109: a shop page that answers in 850 ms (what Bazaar took on the live site) gives the complete answer in one request', async () => {
  const { res, body } = await quickAnswer(850);
  assert.equal(body.livePending, undefined, 'not left as "checking the shop page"');
  assert.equal(body.providers.bazaar.live, 'confirmed');
  assert.match(res.headers.get('cache-control'), /s-maxage=600/);
  const t = res.headers.get('server-timing');
  assert.match(t, /shop;desc="bazaar";dur=(\d+)/);
  assert.ok(Number(t.match(/shop;desc="bazaar";dur=(\d+)/)[1]) >= 800, 'the shop time is reported: ' + t);
});

test('109: a shop that stalls still never holds the other prices for more than about a second', async () => {
  const { res, body, ms } = await quickAnswer(2500);
  assert.deepEqual(body.livePending, ['bazaar']);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(res.headers.get('server-timing'), /shop;desc=/, 'no shop time before the shop answered');
  assert.ok(ms < 1800, 'answered before the shop did: ' + ms);
});
