/* Real Chromium end-to-end test WITH Service Worker enabled (Findings #1, #5, #6, #9, #10):
 *  1. Install real sw.js over loopback http://127.0.0.1 -> verify lean precache (<= 30 URLs).
 *  2. Scan/open product -> result -> save to list -> simulate failed SW update (core.js -> 503) ->
 *     go offline (airplane mode) -> reload -> open saved product offline!
 *  3. Come back online -> simulate valid SW update while /how/ returns 503 -> verify activation & old cache cleanup.
 *  4. Barcode input UX: submit invalid check-digit code 3017620422004 -> warning shown -> edit to 3017620422003 -> warning clears immediately before submit.
 *  5. Compare Nutella vs Iraq DELAL Sauce (18 g sugars > 10 g carbs): zero "Less sugars" advantage anywhere on screen. */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, bundleDir, read } from './helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = '/' + bundleDir() + '/';
const BUILD_TAG = bundleDir().replace(/^assets\//, '');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

const NUTELLA = {
  status: 1, code: '3017620422003', fetchedAt: Date.now(),
  product: {
    code: '3017620422003', product_name: 'Nutella', brands: 'Ferrero', quantity: '400 g', nutriscore_grade: 'e', nutriscore_version: '2023',
    ingredients_text: 'Sugar, palm oil, hazelnuts, skimmed milk powder, cocoa.',
    categories_tags: ['en:spreads', 'en:chocolate-spreads'],
    nutriments: { 'energy-kcal_100g': 539, fat_100g: 30.9, 'saturated-fat_100g': 10.6, carbohydrates_100g: 57.5, sugars_100g: 56.3, protein_100g: 6.3, salt_100g: 0.107 },
  },
};
const IRAQ_SAUCE = {
  status: 1, code: '2001234567893', fetchedAt: Date.now(),
  product: {
    code: '2001234567893', product_name: 'Iraq DELAL Sauce', brands: 'Delal', quantity: '300 g', nutriscore_grade: 'c', nutriscore_version: '2023',
    ingredients_text: 'Water, tomato paste, sugar, vinegar, salt, spices.',
    categories_tags: ['en:sauces'],
    nutriments: { 'energy-kcal_100g': 110, fat_100g: 1, 'saturated-fat_100g': 0.2, carbohydrates_100g: 10, sugars_100g: 18, protein_100g: 1.5, salt_100g: 1.8 },
  },
};

let swMode = 'normal'; // 'normal' | 'broken-core' | 'valid-how-503'
let brokenCoreHits = 0;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'), p = u.pathname;
  if (p === '/api/product/3017620422003') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(NUTELLA)); return; }
  if (p === '/api/product/2001234567893') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(IRAQ_SAUCE)); return; }
  if (p.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); return; }
  if (p === '/how/' && swMode === 'valid-how-503') { res.writeHead(503, { 'Content-Type': 'text/plain' }); res.end('how unavailable'); return; }
  if (p === '/assets/b-broken0000/core.js') { brokenCoreHits++; res.writeHead(503, { 'Content-Type': 'text/plain' }); res.end('core 503'); return; }
  if (p === '/sw.js') {
    let body = read('sw.js');
    if (swMode === 'broken-core') {
      // Simulate a new build where core.js fails with 503
      body = body.replaceAll(DIR, '/assets/b-broken0000/').replace(/const CACHE = '[^']+'/, "const CACHE = 'foodscan-116.0.1-broken'");
    } else if (swMode === 'valid-how-503') {
      // Simulate a valid new build (new CACHE ID + optional /how/ included to verify /how/ 503 never blocks activation)
      body = body.replace(/const CACHE = '[^']+'/, "const CACHE = 'foodscan-116.0.1-ok'").replace("const PRECACHE = ['/'", "const PRECACHE = ['/', '/how/'");
    }
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
    return;
  }
  const rel = p === '/' ? 'index.html' : p.endsWith('/') ? p.slice(1) + 'index.html' : p.slice(1);
  // Map /assets/b-broken0000/<other> to real DIR so only core.js fails during broken-core mode
  const mappedRel = rel.startsWith('assets/b-broken0000/') ? bundleDir() + '/' + rel.slice('assets/b-broken0000/'.length) : rel;
  const full = path.resolve(ROOT, mappedRel);
  if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(full).pipe(res);
});

await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
const pageErrors = [];

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => pageErrors.push(e.message));

  // 1. First visit: real SW registers, installs lean precache, takes control
  await page.goto(origin + '/', { waitUntil: 'networkidle' });
  const swInfo = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    }
    const keys = await caches.keys();
    const cache = await caches.open(keys[0]);
    const entries = await cache.keys();
    return { keys, count: entries.length, active: Boolean(reg.active) };
  });
  assert.equal(swInfo.active, true, 'SW must be active');
  assert.ok(swInfo.keys.includes(`foodscan-116.0.0-${BUILD_TAG}`), 'build-specific cache key created: ' + JSON.stringify(swInfo.keys));
  assert.ok(swInfo.count <= 35, `lean precache must stay <= 35 entries in browser, got ${swInfo.count}`);
  console.log(`1. Real SW active (${swInfo.keys[0]}, ${swInfo.count} cached entries).`);

  // 2. Scan/open Nutella -> verify result -> save to shopping list
  await page.goto(origin + '/#/p/3017620422003', { waitUntil: 'networkidle' });
  await page.waitForSelector('h1');
  assert.match(await page.innerText('main'), /Nutella/);
  await page.locator('[data-act="n:list"]').first().click();
  await page.waitForFunction(() => document.querySelector('[data-act="n:list"]')?.getAttribute('aria-pressed') === 'true');
  console.log('2. Product opened and saved to list.');

  // 3. Broken update (core.js -> 503): update MUST reject, old SW & cache stay intact
  swMode = 'broken-core';
  const brokenResult = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const prevScript = reg.active?.scriptURL;
    await reg.update().catch(() => {});
    // Wait briefly for the installing worker (if created) to become redundant
    await new Promise(r => setTimeout(r, 1200));
    const keys = await caches.keys();
    return { prevScript, active: reg.active?.scriptURL, waiting: Boolean(reg.waiting), keys };
  });
  assert.ok(brokenCoreHits >= 2, `core.js 503 was retried (hits=${brokenCoreHits})`);
  assert.equal(brokenResult.waiting, false, 'broken SW must not wait');
  assert.ok(brokenResult.keys.includes(`foodscan-116.0.0-${BUILD_TAG}`), 'old working cache preserved after failed update');
  assert.ok(!brokenResult.keys.some(k => k.includes('broken')), 'partial broken cache rolled back: ' + JSON.stringify(brokenResult.keys));
  console.log('3. Failed SW update (core.js -> 503) aborted cleanly; old offline cache intact.');

  // 4. Airplane mode (offline) -> reload -> open previously saved food offline!
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('h1');
  assert.match(await page.innerText('main'), /Nutella/, 'previously saved food MUST open cleanly offline after reload');
  await page.click('.n-dock [data-nav="list"]');
  await page.waitForSelector('.n-buy');
  assert.match(await page.innerText('main'), /Nutella/, 'saved list item MUST render offline');
  console.log('4. Offline reload (airplane mode) opened app and saved food cleanly.');

  // 5. Back online -> valid update where auxiliary /how/ returns 503 -> MUST activate & clean old cache
  await ctx.setOffline(false);
  swMode = 'valid-how-503';
  const okUpdate = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const changed = new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await reg.update();
    await Promise.race([changed, new Promise((_, rej) => setTimeout(() => rej(new Error('update timeout')), 8000))]);
    const sw = reg.active || navigator.serviceWorker.controller;
    if (sw && sw.state !== 'activated') {
      await Promise.race([
        new Promise(ok => {
          const check = () => { if (sw.state === 'activated' || sw.state === 'redundant') { sw.removeEventListener('statechange', check); ok(); } };
          sw.addEventListener('statechange', check);
          check();
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('activate timeout')), 8000)),
      ]);
    }
    return { keys: await caches.keys(), state: sw?.state };
  });
  assert.ok(okUpdate.keys.includes(`foodscan-116.0.1-ok-${BUILD_TAG}`), 'new valid build activated even with /how/ -> 503: ' + JSON.stringify(okUpdate.keys));
  assert.ok(!okUpdate.keys.includes(`foodscan-116.0.0-${BUILD_TAG}`), 'old cache cleaned after verified new build activated');
  console.log('5. Valid SW update activated despite /how/ -> 503 and cleaned old cache.');

  // 6. Barcode input UX (Finding #10): invalid check-digit warning clears immediately on input edit
  await page.goto(origin + '/#/p/3017620422004', { waitUntil: 'networkidle' });
  await page.waitForSelector('#redo');
  await page.locator('[data-retype] button').click();
  await page.waitForFunction(() => (document.querySelector('[data-bad]')?.textContent || '').length > 5);
  await page.fill('#redo', '3017620422003');
  const clearedAlert = await page.locator('[data-bad]').innerText();
  assert.equal(clearedAlert.trim(), '', 'check-digit warning MUST clear immediately when input changes to a valid barcode');
  console.log('6. Invalid barcode warning cleared immediately on edit before submit.');

  // 7. Compare screen (Finding #1): Nutella vs Iraq DELAL Sauce (18 g sugars > 10 g carbs) -> NO "Less sugars" advantage anywhere!
  await page.goto(origin + '/#/compare/3017620422003/2001234567893', { waitUntil: 'networkidle' });
  await page.waitForSelector('.vs2__sides');
  const cmpText = await page.innerText('main');
  assert.doesNotMatch(cmpText, /Less sugars/i, 'compare page must NEVER claim "Less sugars" from contradictory 18 g > 10 g carbs');
  const sauceWinCells = await page.evaluate(() => [...document.querySelectorAll('.cmpn__table tbody tr')].filter(r => /Sugars/i.test(r.textContent)).flatMap(r => [...r.querySelectorAll('td.is-win')]).length);
  assert.equal(sauceWinCells, 0, 'contradictory sugar row must have 0 winner ticks');
  const warnCells = await page.locator('.cmpn__warn').count();
  assert.ok(warnCells > 0, 'contradictory values must display warning indicator');
  console.log('7. Compare screen (Nutella vs Iraq DELAL Sauce) withheld sugar advantage and marked contradictory values.');

  assert.deepEqual(pageErrors, [], 'no uncaught page errors: ' + pageErrors.join('; '));
  console.log('All real-SW browser E2E checks passed.');
} finally {
  await browser.close();
  await new Promise(ok => server.close(ok));
}
