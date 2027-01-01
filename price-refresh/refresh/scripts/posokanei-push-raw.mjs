#!/usr/bin/env node
/** FoodScan 114.1 · Publishes a fresh posokanei.gov.gr snapshot (fetched from a Greek IP) to the orphan `posokanei-raw` branch.
 *
 * Why: posokanei.gov.gr (Law 4727/2020 public-sector data, robots.txt: Allow /, Crawl-delay: 1) serves HTTP 200 to Greek IPs
 * but returns HTTP 403 (Google Cloud Armor) to GitHub Actions' US cloud runners. Running this once a day from a Greek machine
 * or Greek VPS pushes a single ~1.5 MB gzipped orphan commit to `posokanei-raw` (zero git history growth, zero signing keys
 * needed on the collector); GitHub Actions `refresh-prices.yml` then reads `posokanei-raw`, signs with PRICE_DATA_SIGNING_KEY,
 * and publishes to `prices-data`.
 *
 * Usage:
 *   node price-refresh/refresh/scripts/posokanei-push-raw.mjs                     # fetch live + push to origin/posokanei-raw
 *   node price-refresh/refresh/scripts/posokanei-push-raw.mjs --file pk.json      # push an already-fetched snapshot
 *   node price-refresh/refresh/scripts/posokanei-push-raw.mjs --dry-run           # fetch + compress without pushing
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const arg = (n, d = null) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const flag = n => process.argv.includes('--' + n);
const PYTHON = process.platform === 'win32' && spawnSync('python3', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'python' : 'python3';

function exec(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: opts.cwd || repoRoot, env: { ...process.env, PYTHONUTF8: '1' } });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited with ${r.status}`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'foodscan-pk-raw-'));
try {
  const jsonFile = arg('file') ? path.resolve(arg('file')) : path.join(tmp, 'pk.json');
  if (!arg('file')) {
    exec(PYTHON, [path.join(here, 'posokanei_fetch.py'), '--out', jsonFile]);
  }
  const raw = fs.readFileSync(jsonFile);
  const snap = JSON.parse(raw.toString('utf8'));
  const day = String(snap?.date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(snap?.products) || snap.products.length < 5000) {
    throw new Error(`invalid snapshot: date=${day} products=${snap?.products?.length || 0}`);
  }
  const stage = path.join(tmp, 'branch');
  fs.mkdirSync(stage, { recursive: true });
  const gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(path.join(stage, 'posokanei-latest.json.gz'), gz);
  fs.writeFileSync(path.join(stage, 'meta.json'), JSON.stringify({
    date: day,
    fetched_at: snap.fetched_at,
    source: snap.source || 'https://api.posokanei.gov.gr',
    direct: true,
    total: snap.total || snap.products.length,
    collected: snap.products.length,
    meta: snap.meta || null,
  }, null, 1) + '\n');
  fs.writeFileSync(path.join(stage, 'README.txt'), `FoodScan posokanei.gov.gr daily raw snapshot (${day}, ${snap.products.length} products).\nPublic-sector data (Law 4727/2020) fetched politely per robots.txt (Crawl-delay: 1).\n`);
  console.error(`[posokanei-push-raw] prepared ${day}: ${snap.products.length} products, ${(gz.length / 1048576).toFixed(2)} MB gzipped`);

  if (flag('dry-run')) {
    console.error('[posokanei-push-raw] --dry-run: not pushing');
    process.exit(0);
  }
  const remote = arg('remote') || spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();
  if (!remote) throw new Error('could not determine git remote URL');
  exec('git', ['init', '-q'], { cwd: stage });
  exec('git', ['checkout', '-q', '-b', 'posokanei-raw'], { cwd: stage });
  exec('git', ['add', '-A'], { cwd: stage });
  exec('git', ['-c', 'user.name=foodscan-refresh', '-c', 'user.email=refresh@users.noreply.github.com', 'commit', '-q', '-m', `posokanei ${day} (${snap.products.length} products)`], { cwd: stage });
  exec('git', ['push', '-q', '--force', remote, 'posokanei-raw'], { cwd: stage });
  console.error(`[posokanei-push-raw] pushed posokanei-raw (${day}) -> ${remote.replace(/\/\/[^@]+@/, '//***@')}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
