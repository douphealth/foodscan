/* 114.1: polite direct fetch of posokanei.gov.gr (Law 4727/2020 public-sector data), with graceful fallback to the archive. */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, read, loadWorker } from './helpers.mjs';

const PYTHON = process.platform === 'win32' && spawnSync('python3', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'python' : 'python3';

function pyEval(code) {
  const r = spawnSync(PYTHON, ['-B', '-c', code], { cwd: path.join(ROOT, 'price-refresh/refresh/scripts'), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return JSON.parse(r.stdout.trim());
}

test('posokanei_fetch.py parses robots.txt Allow, Disallow and Crawl-delay accurately', () => {
  const out = pyEval(`
import json, posokanei_fetch as m
r1 = m.parse_robots("User-agent: *\\nAllow: /\\nDisallow: /flutter_service_worker.js\\nCrawl-delay: 1\\n")
r2 = m.parse_robots("User-agent: *\\nDisallow: /\\nCrawl-delay: 5\\n")
r3 = m.parse_robots("User-agent: *\\nDisallow: /\\nUser-agent: FoodScan-refresh\\nAllow: /\\nCrawl-delay: 2\\n")
print(json.dumps([r1, r2, r3]))
`);
  assert.deepEqual(out[0], { allowed: true, delay: 1 });
  assert.deepEqual(out[1], { allowed: false, delay: 5 });
  assert.deepEqual(out[2], { allowed: true, delay: 2 });
});

test('posokanei_fetch.py splits any root category approaching the 10,000 pagination cap into its children', () => {
  const out = pyEval(`
import json, posokanei_fetch as m
tree = {"tree": [
  {"category_id": "r1", "name_en": "Food", "product_count": 0, "children": [
    {"category_id": "c1", "name_en": "Dairy", "product_count": 5000, "children": []},
    {"category_id": "c2", "name_en": "Bakery", "product_count": 4500, "children": []}
  ]},
  {"category_id": "r2", "name_en": "Drinks", "product_count": 0, "children": [
    {"category_id": "c3", "name_en": "Water", "product_count": 125, "children": []}
  ]}
]}
print(json.dumps(m.plan_categories(tree)))
`);
  assert.deepEqual(out, [
    ['c1', 'Dairy', 5000],
    ['c2', 'Bakery', 4500],
    ['r2', 'Drinks', 125],
  ]);
});

test('fsSeedArchive preserves https://posokanei.gov.gr/ for direct fetches while still repairing dated archive links', async () => {
  globalThis.__FS101_TEST__ = globalThis.__FS101_TEST__ && globalThis.__FS101_TEST__ !== true ? globalThis.__FS101_TEST__ : true;
  await loadWorker();
  const T = globalThis.__FS101_TEST__;
  assert.equal(T.fsSeedArchive('posokanei', { archive: 'https://posokanei.gov.gr/', snapshot: '2027-01-01' }), 'https://posokanei.gov.gr/');
  assert.equal(
    T.fsSeedArchive('posokanei', { archive: 'https://raw.githubusercontent.com/spyrosavl/posokanei/main/data//posokanei-.json', snapshot: '2026-11-18' }),
    'https://raw.githubusercontent.com/spyrosavl/posokanei/main/data/2026/posokanei-2026-11-18.json'
  );
});

test('refresh-prices.mjs tries posokanei_fetch.py first, then posokanei-raw branch, then the archive fallback', () => {
  const src = read('price-refresh/refresh/scripts/refresh-prices.mjs');
  const direct = src.indexOf('posokanei_fetch.py'), raw = src.indexOf('posokanei-raw/posokanei-latest.json.gz'), fallback = src.indexOf('await newestSnapshotDay(');
  assert.ok(direct > 0 && raw > direct && fallback > raw, 'order: direct fetch -> posokanei-raw -> archive');
  assert.match(src, /--evidence', 'https:\/\/posokanei\.gov\.gr\/'/);
  assert.match(src, /lastFetch: pkFetch/);
});

test('fsRemoteJSON addresses remote price files by their signed SHA-256 (?v=) so stale edge caches never break a fresh publish', () => {
  const src = read('src/worker/prices.js');
  assert.match(src, /hash \? '\?v=' \+ hash\.slice\(0, 12\) : ''/);
  assert.match(src, /get\(m\.base, want\)/);
});
