/* Atomic offline updates (sw.js), lean precache, build-distinct cache IDs, and strict post-deploy verification (price-refresh/tools/verify-deploy.mjs).
 * Reproduces Findings #5, #6, #9 directly against the real code:
 *   1. sw.js: failing core.js (twice -> 503) or any critical startup/offline-reading file MUST abort install, never call skipWaiting(),
 *      roll back the new build's cache, and keep the previous offline cache intact; failing /how/ or optional icons/fonts MUST NOT block install.
 *   2. sw.js: distinct cache ID per bundle build (foodscan-116.0.0-b-<hash>) and lean precache for English browser (<= 30 URLs, < 1.2 MB).
 *   3. verify-deploy.mjs: zero-offer responses, broken signed integrity, fabricated estimates, or HEAD 200 on invalid barcode MUST fail (exit 1). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, read, bundleDir } from './helpers.mjs';

const { verifyDeploy } = await import(pathToFileURL(path.join(ROOT, 'price-refresh/tools/verify-deploy.mjs')).href);
const DIR = '/' + bundleDir() + '/';
const BUILD_TAG = bundleDir().replace(/^assets\//, '');
const CACHE_KEY = `foodscan-116.0.0-${BUILD_TAG}`;

/** Runs the real sw.js inside an isolated VM with an in-memory CacheStorage and controllable fetch(). */
function createSwHarness({ existingCaches = {}, failWhen = () => false, languages = ['el-GR', 'en-US'] } = {}) {
  const store = new Map(Object.entries(existingCaches).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const handlers = {}, fetched = [];
  let skipWaitingCalled = 0, claimCalled = 0;

  const cacheObj = name => ({
    put: async (req, res) => {
      const key = typeof req === 'string' ? req : req.url;
      if (!store.has(name)) store.set(name, new Map());
      store.get(name).set(key, res);
    },
    match: async req => {
      const key = typeof req === 'string' ? req : req.url;
      return store.get(name)?.get(key);
    },
  });

  const caches = {
    open: async name => { if (!store.has(name)) store.set(name, new Map()); return cacheObj(name); },
    keys: async () => [...store.keys()],
    delete: async name => store.delete(name),
    match: async req => {
      const key = typeof req === 'string' ? req : req.url;
      for (const m of store.values()) if (m.has(key)) return m.get(key);
      return undefined;
    },
  };

  const sandbox = {
    self: {
      navigator: { languages },
      addEventListener: (type, fn) => { handlers[type] = fn; },
      skipWaiting: async () => { skipWaitingCalled++; },
      clients: { claim: async () => { claimCalled++; } },
    },
    caches,
    location: { origin: 'https://food-scan.example' },
    fetch: async (url, init = {}) => {
      const p = new URL(String(url), 'https://food-scan.example').pathname;
      fetched.push({ url: String(url), path: p, cache: init.cache });
      if (failWhen(p)) return { ok: false, status: 503, clone() { return this; } };
      return { ok: true, status: 200, path: p, clone() { return this; } };
    },
    URL, Date, Math, String, Number, Promise, Array, Object, Set, Map, JSON, RegExp, Error, console,
  };

  vm.runInNewContext(read('sw.js'), sandbox, { filename: 'sw.js' });

  return {
    store,
    fetched,
    get skipWaitingCalled() { return skipWaitingCalled; },
    get claimCalled() { return claimCalled; },
    async install() { let p; handlers.install({ waitUntil: x => { p = x; } }); return p; },
    async activate() { let p; handlers.activate({ waitUntil: x => { p = x; } }); return p; },
  };
}

test('sw.js: failing core.js twice (503) aborts install, never calls skipWaiting, rolls back new build cache, and keeps previous offline cache intact', async () => {
  const h = createSwHarness({
    existingCaches: { 'foodscan-116.0.0-b-old0000000': { '/': { ok: true }, '/assets/b-old0000000/core.js': { ok: true } }, 'foodscan-greece-r20261208': { idx: true } },
    failWhen: p => p === `${DIR}core.js`,
  });
  await assert.rejects(() => h.install(), /critical precache failed.*core\.js/);
  assert.equal(h.skipWaitingCalled, 0, 'must NOT activate when core.js failed');
  assert.equal(h.fetched.filter(f => f.path === `${DIR}core.js`).length, 2, 'core.js retried once (2 attempts)');
  assert.ok(h.store.has('foodscan-116.0.0-b-old0000000'), 'previous build offline cache stays intact');
  assert.ok(h.store.has('foodscan-greece-r20261208'), 'offline catalogue stays intact');
  assert.ok(!h.store.has(CACHE_KEY), 'partial new build cache is rolled back so caches.match never mixes builds');
  assert.ok(!h.fetched.some(f => f.path === '/'), 'fail-fast: never touched / after core.js failed');
});

test('sw.js: failing any critical startup or offline-reading file aborts install without activating', async () => {
  for (const target of [`${DIR}fs-v119.css`, `${DIR}fs-product.js`, `${DIR}l-el.js`, '/market-hint-v71.js', '/']) {
    const h = createSwHarness({
      existingCaches: { 'foodscan-115.0.0': { '/': { ok: true } } },
      failWhen: p => p === target,
    });
    await assert.rejects(() => h.install(), /critical precache failed/, `should reject when ${target} fails`);
    assert.equal(h.skipWaitingCalled, 0, `must not skipWaiting when ${target} fails`);
    assert.ok(h.store.has('foodscan-115.0.0'), `old cache preserved when ${target} fails`);
    assert.ok(!h.store.has(CACHE_KEY), `new partial cache cleaned up when ${target} fails`);
  }
});

test('sw.js: failing auxiliary page /how/ or optional fonts/icons does NOT block install and activates cleanly', async () => {
  for (const aux of ['/how/', '/demo/', '/challenge/', '/prices/', '/icon-192.png', '/assets/commissioner-v1/commissioner-latin.woff2']) {
    const h = createSwHarness({
      existingCaches: { 'foodscan-116.0.0-b-old0000000': { '/': { ok: true } } },
      failWhen: p => p === aux,
    });
    await h.install();
    assert.equal(h.skipWaitingCalled, 1, `install succeeds and activates even when ${aux} fails`);
    assert.ok(h.store.get(CACHE_KEY)?.has('/'), '/ is cached in build-specific cache');
    assert.ok(h.store.get(CACHE_KEY)?.has(`${DIR}core.js`), 'core.js is cached in build-specific cache');
    await h.activate();
    assert.equal(h.claimCalled, 1);
    assert.ok(!h.store.has('foodscan-116.0.0-b-old0000000'), 'previous build cache cleaned once new build is verified complete');
  }
});

test('sw.js: activate defense-in-depth refuses to delete old offline caches if new build cache lacks core.js or /', async () => {
  const h = createSwHarness({
    existingCaches: {
      'foodscan-116.0.0-b-old0000000': { '/': { ok: true }, '/assets/b-old0000000/core.js': { ok: true } },
      [CACHE_KEY]: { '/': { ok: true } }, // missing core.js!
      'foodscan-greece-r20261208': { idx: true },
    },
  });
  await h.activate();
  assert.ok(h.store.has('foodscan-116.0.0-b-old0000000'), 'old cache kept when new cache lacks core.js');
  assert.ok(h.store.has('foodscan-greece-r20261208'), 'offline catalogue preserved');
});

test('sw.js: lean precache for an English browser stays <= 30 URLs and < 1.2 MB uncompressed (down from 179 URLs / 4.03 MB)', async () => {
  const h = createSwHarness({ languages: ['en-US', 'en'] });
  await h.install();
  const uniquePaths = [...new Set(h.fetched.map(f => f.path))];
  let bytes = 0;
  for (const p of uniquePaths) {
    const file = p === '/' ? path.join(ROOT, 'index.html') : path.join(ROOT, p.slice(1));
    if (fs.existsSync(file) && fs.statSync(file).isFile()) bytes += fs.statSync(file).size;
  }
  assert.ok(uniquePaths.length <= 30, `English precache should stay <= 30 URLs, got ${uniquePaths.length}`);
  assert.ok(bytes < 1.2 * 1048576, `English precache should stay < 1.2 MB uncompressed, got ${(bytes / 1048576).toFixed(2)} MB`);
  assert.ok(!uniquePaths.some(p => p.includes('/l-el.js') || p.includes('/r-el.js') || p.startsWith('/prices/') || p.startsWith('/challenge/') || p === '/how/'), 'no unused languages or auxiliary pages precached for English browser');
});

// ---------- verify-deploy.mjs tests ----------
const TODAY = new Date().toISOString().slice(0, 10);
const OBS_ID = 'a'.repeat(32);

function makeMockSite(overrides = {}) {
  const defaults = {
    version: '116.0.0',
    integrity: { status: 'ok', built: new Date().toISOString(), files: 893, mismatches: 0, keyConfigured: true },
    positiveOffers: [{ id: 'pk:1', source: 'posokanei.gov.gr', date: TODAY, price: 3.1, currency: 'EUR', countryCode: 'GR', rankingEligible: true }],
    negativeEstimate: null,
    negativeSyntheticOffers: [],
    confirmedStatus: 'ok',
    confirmedOffers: 5,
    namedOk: true,
    searchResults: [{ id: OBS_ID, name: 'BARILLA 500g', lowestPrice: 0.85, date: TODAY, prices: [{ retailerId: 'lidl', price: 0.85, date: TODAY }] }],
    peekPriced: true,
    badBarcodeHeadStatus: 400,
  };
  const cfg = { ...defaults, ...overrides };

  return async (input, init = {}) => {
    const u = new URL(String(input)), p = u.pathname, qs = u.searchParams, method = (init.method || 'GET').toUpperCase();
    const reply = (body, status = 200, ct = 'application/json') =>
      new Response(method === 'HEAD' ? null : (typeof body === 'string' ? body : JSON.stringify(body)), { status, headers: { 'Content-Type': ct } });

    if (p === '/') return reply(`<html data-foodscan-version="${cfg.version}"></html>`, 200, 'text/html');
    if (p === '/api/health') return reply({ version: cfg.version });
    if (p === '/api/product/3017620422003') return reply({ product: { code: '3017620422003', product_name: 'Nutella' } });
    if (p === '/api/product/3017620422004') return reply({ error: { code: 'invalid_barcode' } }, method === 'HEAD' ? cfg.badBarcodeHeadStatus : 400);
    if (p === '/api/prices/health') return reply({
      version: cfg.version,
      estimator: { status: 'removed' },
      remote: { url: 'https://raw.githubusercontent.com/douphealth/foodscan/prices-data', integrity: cfg.integrity },
      sources: {
        posokanei: { state: 'seed_current', seed: { snapshot: TODAY, ageDays: 0 } },
        lidl: { state: 'seed_current', seed: { snapshot: TODAY, ageDays: 0 } },
        ekatanalotis: { state: 'seed_older', seed: { snapshot: '2026-06-16', ageDays: 200 } },
      },
    });
    if (p === '/assets/gr-obs-v82/p-0.json') return reply({ v: 82, items: { [OBS_ID]: { n: 'Test Obs', p: [['lidl', 1.5, TODAY, 0]] } } });
    if (p === '/assets/gr-link-v116/b-index.json') return reply({ v: 116, keys: Array.from({ length: 120 }, (_, i) => 'b' + i) });
    if (p === '/assets/gr-link-v116/n-00.json') return reply({ v: 116, items: { '05201004041401': { g: 's', i: OBS_ID, n: 'Super Rondo', p: [['lidl', 2.42, TODAY, 0]] } } });
    if (p === '/api/prices/search') return reply({ version: cfg.version, results: cfg.searchResults });
    if (p === '/api/prices/peek') return reply({
      version: cfg.version,
      items: [{ code: '5201004023360', best: cfg.peekPriced ? { price: 3.1, currency: 'EUR' } : null, latest: null }],
    });
    if (p === '/api/prices/compare') {
      const code = qs.get('barcode'), market = qs.get('market') || 'GR', pk = qs.get('pk');
      if (pk) {
        const offers = cfg.confirmedStatus === 'ok' && cfg.confirmedOffers > 0
          ? [{ id: 'pk:c', source: 'posokanei.gov.gr', date: TODAY, price: 1.5, currency: 'EUR', countryCode: 'GR', rankingEligible: true }]
          : [];
        return reply({ version: cfg.version, country: 'GR', currency: 'EUR', confirmed: { id: pk, status: cfg.confirmedStatus, offers: cfg.confirmedOffers }, offers, estimate: null, providers: {} });
      }
      if (code === '5201004041401') {
        const offers = cfg.namedOk ? [{ id: 'pk:n', match: 'auto-name', source: 'posokanei.gov.gr', date: TODAY, price: 2.42, currency: 'EUR', countryCode: 'GR', rankingEligible: true }] : [];
        return reply({ version: cfg.version, country: 'GR', currency: 'EUR', named: cfg.namedOk ? { id: OBS_ID, name: 'Super Rondo', offers: 1 } : null, offers, estimate: null, providers: {} });
      }
      if (code === '5203735000320') return reply({ version: cfg.version, country: 'GR', currency: 'EUR', status: 'no_data', offers: [], estimate: cfg.negativeEstimate, summary: { currentOffers: 0, lowestCurrentPrice: null }, providers: {} });
      if (code === '5209999999998') return reply({
        version: cfg.version, country: 'GR', currency: 'EUR',
        status: cfg.negativeSyntheticOffers.length ? 'observations_available' : 'no_data',
        offers: cfg.negativeSyntheticOffers, estimate: cfg.negativeEstimate,
        summary: { currentOffers: cfg.negativeSyntheticOffers.length, lowestCurrentPrice: cfg.negativeSyntheticOffers[0]?.price ?? null },
        providers: {},
      });
      if (market !== 'GR') {
        const cur = { FR: 'EUR', US: 'USD', GB: 'GBP', JP: 'JPY' }[market] || 'EUR';
        return reply({ version: cfg.version, country: market, currency: cur, offers: [], estimate: null, providers: { openPrices: { status: 'ok_empty' }, liveDatabase: { status: 'ok_empty' }, webSearch: { status: 'disabled' } } });
      }
      const curOffers = cfg.positiveOffers.filter(o => o.rankingEligible);
      return reply({
        version: cfg.version, country: 'GR', currency: 'EUR',
        status: cfg.positiveOffers.length ? 'observations_available' : 'no_data',
        offers: cfg.positiveOffers, estimate: null,
        summary: { currentOffers: curOffers.length, lowestCurrentPrice: curOffers[0]?.price ?? null },
        providers: {},
      });
    }
    return reply({ error: 'not_found' }, 404);
  };
}

test('verify-deploy.mjs: healthy deployment passes cleanly', async () => {
  const res = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite(), log: () => {} });
  assert.equal(res.ok, true, JSON.stringify(res.failures));
  assert.equal(res.bad, 0);
});

test('verify-deploy.mjs: FAILS when all products return zero offers, bad integrity, or HEAD 200 on invalid barcode', async () => {
  const zero = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ positiveOffers: [], peekPriced: false }), log: () => {} });
  assert.equal(zero.ok, false, 'zero offers on positive samples MUST fail');
  assert.ok(zero.failures.some(f => /positive sample 5201004023360.*0 valid dated offers/.test(f)));

  const head200 = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ badBarcodeHeadStatus: 200 }), log: () => {} });
  assert.equal(head200.ok, false, 'HEAD 200 on invalid barcode MUST fail');
  assert.ok(head200.failures.some(f => /HEAD \/api\/product\/3017620422004.*200/.test(f)));

  for (const badIg of [
    { status: 'bad_signature', files: 0, mismatches: 0, keyConfigured: true },
    { status: 'stale', files: 0, mismatches: 0, keyConfigured: true },
    { status: 'disabled_no_key', files: 0, mismatches: 0, keyConfigured: false },
    { status: 'ok', files: 893, mismatches: 1, keyConfigured: true },
    null,
  ]) {
    const res = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ integrity: badIg }), log: () => {} });
    assert.equal(res.ok, false, `integrity=${JSON.stringify(badIg)} MUST fail`);
    assert.ok(res.failures.some(f => /signed remote price-data integrity/.test(f)));
  }
});

test('verify-deploy.mjs: FAILS when negative sample returns an estimate/offer or positive sample has future/invalid date', async () => {
  const est = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ negativeEstimate: { cls: 'A', unitLow: 1, unitHigh: 2 } }), log: () => {} });
  assert.equal(est.ok, false, 'fabricated estimate MUST fail');

  const fakeNeg = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ negativeSyntheticOffers: [{ id: 'pk:fake', source: 'x', date: TODAY, price: 1.99, currency: 'EUR', countryCode: 'GR', rankingEligible: true }] }), log: () => {} });
  assert.equal(fakeNeg.ok, false, 'invented price on nonexistent barcode MUST fail');

  const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const badDate = await verifyDeploy({ base: 'https://deploy.test', want: '116.0.0', fetchImpl: makeMockSite({ positiveOffers: [{ id: 'pk:1', source: 'posokanei.gov.gr', date: futureDate, price: 3.1, currency: 'EUR', countryCode: 'GR', rankingEligible: true }] }), log: () => {} });
  assert.equal(badDate.ok, false, 'future-dated offer MUST fail');
});

test('verify-deploy.mjs CLI: exits non-zero (1) against a broken mock HTTP server and 0 against a healthy one', async () => {
  const runCliAgainst = async mockFn => {
    const server = http.createServer(async (req, res) => {
      const r = await mockFn(`http://127.0.0.1:${server.address().port}${req.url}`, { method: req.method });
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(req.method === 'HEAD' ? undefined : await r.text());
    });
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    try {
      return await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [path.join(ROOT, 'price-refresh/tools/verify-deploy.mjs'), `http://127.0.0.1:${server.address().port}`, '116.0.0'], { stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '', stderr = '';
        child.stdout.on('data', d => { stdout += d; });
        child.stderr.on('data', d => { stderr += d; });
        child.on('error', reject);
        child.on('close', status => resolve({ status, stdout, stderr }));
      });
    } finally {
      await new Promise(ok => server.close(ok));
    }
  };

  const broken = await runCliAgainst(makeMockSite({ positiveOffers: [], integrity: { status: 'bad_signature', files: 0, mismatches: 0, keyConfigured: true } }));
  assert.equal(broken.status, 1, 'CLI must exit 1 on 0 offers + bad integrity: ' + broken.stdout);

  const healthy = await runCliAgainst(makeMockSite());
  assert.equal(healthy.status, 0, 'CLI must exit 0 on healthy site: ' + healthy.stdout + healthy.stderr);
});
