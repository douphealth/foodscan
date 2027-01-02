/* 108.4.0: bottlenecks found by a throttled mobile lab run of the live 108.3.0 (11 Dec 2026).
 * 1. The service worker's install downloaded every precached file again with cache:'reload' (about 800 KiB on a first visit, as much as the
 *    page itself), including a share image no page shows. /assets/ files are immutable, so the worker now reuses the copy the page loaded.
 * 2. Ranking swaps built a new Intl.NumberFormat for every nutrient row of every candidate, and re-folded the same words thousands of times.
 *    Pure functions now remember their answers (same outputs: checked old against new over the whole catalogue). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const gen = (() => { const g = fs.readdirSync(path.join(ROOT, 'assets')).map(f => f.match(/^domain-v(\d+)\.mjs$/)?.[1]).filter(Boolean).map(Number); return `v${Math.max(...g)}`; })();
const load = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

// ---------- 1. service worker precache ----------
async function installFetches() {
  const handlers = {}, fetches = [];
  const sandbox = {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: { open: async () => ({ put: async () => {}, match: async () => undefined }), keys: async () => [], delete: async () => true, match: async () => undefined },
    location: { origin: 'https://food-scan.example' },
    fetch: async (url, init = {}) => { fetches.push({ url: String(url), cache: init.cache }); return { ok: true, status: 200, clone() { return this; } }; },
    URL, Date, Math, String, Number, Promise, Array, Object, Set, Map, JSON, RegExp, Error, console,
  };
  vm.runInNewContext(read('sw.js'), sandbox, { filename: 'sw.js' });
  let done; handlers.install({ waitUntil: p => { done = p; } });
  await done;
  return fetches.map(f => ({ ...f, path: new URL(f.url, 'https://food-scan.example').pathname + (f.url.includes('?v=') ? new URL(f.url, 'https://food-scan.example').search : '') }));
}

test('108.4: the service worker precache reuses immutable /assets/ files the page already loaded instead of downloading them again', async () => {
  const fetches = await installFetches();
  assert.ok(fetches.length >= 15 && fetches.length <= 45, `lean precache fetched ${fetches.length} files`);
  assert.deepEqual(fetches.filter(f => f.cache === 'reload').map(f => f.path), [], "no file skips the HTTP cache with cache:'reload'");
  const assets = fetches.filter(f => f.path.startsWith('/assets/'));
  assert.ok(assets.length >= 12, 'the core app modules are precached');
  for (const f of assets) assert.equal(f.cache, 'default', `${f.path} comes from the HTTP cache when the page loaded it`);
  for (const f of fetches.filter(f => !f.path.startsWith('/assets/'))) {
    const doc = ['/', '/demo/', '/how/', '/challenge/', '/prices/'].includes(new URL(f.url, 'https://food-scan.example').pathname);
    assert.equal(f.cache, doc ? 'no-store' : 'no-cache', `${f.path}: pages are always fresh; other files are revalidated (a 304 when unchanged)`);
  }
});

test('108.4: /assets/ really is immutable, which is what makes the HTTP-cache copy safe to precache', () => {
  assert.match(read('_headers'), /\/assets\/\*\n\s+! Cache-Control\n\s+Cache-Control: public, max-age=31536000, immutable/);
});

test('108.4: the share image (only an og:image for link previews) is not precached', async () => {
  const fetches = await installFetches();
  assert.ok(!fetches.some(f => /og-challenge\.png/.test(f.url)));
  assert.match(read('challenge/index.html'), /og:image" content="https:\/\/food-scan\.gearuptofit\.com\/challenge\/og-challenge\.png/, 'the image itself is still published for previews');
});

// ---------- 2. ranking swaps: shared formatters, remembered folds ----------
const sample = (() => {
  const dir = path.join(ROOT, 'assets/greece-r20261208');
  const rows = [];
  for (const f of fs.readdirSync(dir).filter(f => f.startsWith('part-')).sort().slice(0, 6)) rows.push(...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).products.slice(0, 60));
  return rows;
})();

test('108.4: grading and explaining 300+ products builds a handful of number formatters, not one per nutrient row', async () => {
  const { parseProduct, assessGrade, explainGrade } = await load(`assets/domain-${gen}.mjs`);
  const ahtu = await load(`assets/chunk-AHTU2MHF-${gen}.js`);
  const products = sample.map(r => parseProduct({ status: 1, code: r.code, product: r }, r.code, Date.parse('2026-12-11T12:00:00Z')));
  const Real = Intl.NumberFormat; let built = 0;
  Intl.NumberFormat = new Proxy(Real, { construct(target, args) { built++; return new target(...args); } });
  try {
    for (const [i, p] of products.entries()) {
      assessGrade(p); assessGrade(p, { estimate: false }); explainGrade(p);
      for (const fn of Object.values(ahtu)) if (typeof fn === 'function') { try { fn(p); fn(p, products[(i + 1) % products.length]); } catch {} }
    }
  } finally { Intl.NumberFormat = Real; }
  assert.ok(products.length >= 300, `${products.length} products`);
  assert.ok(built <= 8, `built ${built} formatters for ${products.length} products (108.3.0 built one per explanation row)`);
});

test('108.4: folding the same words again costs nothing: the second pass over 300+ names does no Unicode normalisation', async () => {
  const { tokens, skeleton } = await load('prices/similar-v86.mjs');
  const names = sample.map(r => String(r.product_name || '')).filter(Boolean);
  const first = names.map(n => tokens(n));
  const normalize = String.prototype.normalize; let calls = 0;
  String.prototype.normalize = function (...a) { calls++; return normalize.apply(this, a); };
  let second;
  try { second = names.map(n => tokens(n)); } finally { String.prototype.normalize = normalize; }
  assert.deepEqual(second, first, 'same tokens on the second pass');
  assert.equal(calls, 0, `the second pass normalised ${calls} strings`);
  // the Greek and Greeklish spellings of one word still meet in one skeleton
  assert.equal(skeleton('μπισκότα'), skeleton('mpiskota'));
  assert.equal(skeleton('μπισκότα'), skeleton('μπισκότα'));
});

// ---------- 3. market detection asked the browser for its time zone on every call ----------
test('108.4: the device time zone is read once a minute, not on every market check; a different Intl implementation is read at once', async () => {
  const { deviceZone } = await load('prices/tz-country-v102.mjs');
  const Real = Intl.DateTimeFormat; let built = 0;
  Intl.DateTimeFormat = new Proxy(Real, { apply(t, self, a) { built++; return Reflect.apply(t, self, a); }, construct(t, a) { built++; return new t(...a); } });
  let zones;
  try { zones = Array.from({ length: 200 }, () => deviceZone()); } finally { Intl.DateTimeFormat = Real; }
  assert.ok(zones.every(z => z === zones[0]));
  assert.ok(built <= 1, `200 checks built ${built} formatters`);
  const fake = function () { return { resolvedOptions: () => ({ timeZone: 'Asia/Tokyo' }) }; };
  Intl.DateTimeFormat = fake;
  try { assert.equal(deviceZone(), 'Asia/Tokyo'); } finally { Intl.DateTimeFormat = Real; }
});
