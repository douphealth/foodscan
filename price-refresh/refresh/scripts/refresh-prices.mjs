#!/usr/bin/env node
/** FoodScan 80 · daily price refresh. Reads the public sources, rebuilds the seed files and the estimate shards, writes them to --out.
 *
 *   node refresh/scripts/refresh-prices.mjs --work work --out out --prev <dir with the previous seeds/ and manifest.json> [--skip-crawl] [--skip-off]
 *
 *   1. observatory (posokanei): newest daily snapshot (github.com/spyrosavl/posokanei). The previous seed's links (barcode <->
 *      observatory product id: reviewed, exact or price-anchored) are kept, and their chain prices are re-read by product id. A product
 *      renamed since it was linked is skipped (src/posokanei.mjs). 81: NEW links are added only by the price-anchored rule
 *      (src/pricelink.mjs: same chain, same price to the cent, same brand and size, unique both ways), after the shop crawl below,
 *      and a chain price far below every other chain is quarantined (src/posokanei.mjs quarantineOutliers).
 *   2. Bazaar and Lidl web shops: polite crawl, one request at a time. The shop's robots.txt must equal the reviewed copy in
 *      refresh/data/ (else the crawl is skipped until a person reads it). A failed or too-small crawl keeps the previous observations
 *      with their ORIGINAL dates; they are never re-dated.
 *   3. Open Food Facts export (names, brands, pack sizes, categories of the Greek market): re-downloaded when older than 7 days.
 *   4. tools/build-price-data.mjs: calibrated estimates (leave-one-out) for barcodes with no recorded price.
 *   5. seeds are published SHARDED (tools/lib/shard-seeds.mjs) so the site's worker parses ~11 KB per lookup, not 1.8 MB.
 *   6. gate: nothing is written to --out when the new data lost more than 10 % of the previous barcodes or a source file is incomplete.
 *      107: an estimator that cannot be calibrated keeps the previous estimates (and says so) instead of stopping the prices; only with no
 *      previous estimates to keep does it still stop the run. e-katanalotis is a frozen historical file and is carried forward unchanged. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { shardSeeds, unshard } from '../../tools/lib/shard-seeds.mjs';
import { shopBlocked, robotsVerdict } from '../../tools/source-alerts.mjs';   // 107: a captcha page in place of the shop's page
import { estimatorProblem, carryEstimates } from '../../tools/lib/estimator-gate.mjs';   // 107: a failed estimator no longer stops the prices
import { priceLinks } from '../src/pricelink.mjs';
import { newestSnapshotDay, feedPublishedSince, ageOfDay, pricedProducts, fullestSeed, validatePosokaneiSnapshot } from '../src/snapshot-day.mjs';
import { FEED_URL as EK_FEED } from '../src/ekatanalotis.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '..', '..');
const arg = (n, d = null) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; }, flag = n => process.argv.includes('--' + n);
const work = path.resolve(arg('work', 'work')), out = path.resolve(arg('out', 'out')), prev = arg('prev') ? path.resolve(arg('prev')) : null;
const UA = 'FoodScan-refresh/114 (+https://food-scan.gearuptofit.com/how/; daily price refresh, polite)';
const PYTHON = process.platform === 'win32' && spawnSync('python3', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'python' : 'python3';
const log = (...a) => console.error('[refresh]', ...a);
const run = (cmd, args, opts = {}) => { log(cmd, args.join(' ').slice(0, 170)); const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: opts.cwd || repo, env: { ...process.env, PYTHONUTF8: '1' } }); if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status}`); };
const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
async function download(url, file) { const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' }); if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`); await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(file)); }
const today = new Date().toISOString().slice(0, 10);
fs.mkdirSync(work, { recursive: true }); const seeds = path.join(work, 'seeds'); fs.rmSync(seeds, { recursive: true, force: true }); fs.mkdirSync(seeds, { recursive: true });
// the published seeds are SHARDED (manifest + shards); they are read back into the monolithic form the build works on
const prevSeed = n => { const d = prev && path.join(prev, 'seeds'), f = d && path.join(d, n); if (!f || !fs.existsSync(f)) return null; const doc = readJSON(f); if (!doc.sharded) return doc; const u = unshard(d, n), { sharded, ...rest } = u.manifest; return { ...rest, products: u.products }; };
const bundledSeed = n => { const f = path.join(repo, 'data/seeds', n); return fs.existsSync(f) ? readJSON(f) : null; };
const base = n => prevSeed(n) || bundledSeed(n);
if (!base('posokanei-latest.json') || !base('bazaar-eshop-latest.json') || !base('lidl-eshop-latest.json') || !base('ekatanalotis-latest.json')) throw new Error('no previous seeds: pass --prev <dir with seeds/> or keep data/seeds in the repository');

/* 1. observatory snapshot + links from the previous seed */
const pkFile = path.join(work, 'pk.json'), oldPk = base('posokanei-latest.json');
// 114.1: try posokanei.gov.gr directly first (polite Python fetcher, honours robots.txt Crawl-delay: 1, zero credits, Law 4727/2020 public-sector data).
// On HTTP 403/429 or any error it falls back seamlessly to the third-party GitHub archive and then the carried-forward previous seed.
let pkPick = null, pkDirect = false, pkFetch = null;
const pkInput = arg('pk-file');
if (pkInput) {
  fs.copyFileSync(path.resolve(pkInput), pkFile);
  const d = readJSON(pkFile), day = String(d?.date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(d?.products) || d.products.length < 5000) throw new Error('pk-file invalid or too small');
  pkDirect = Boolean(d.direct || d.source === 'https://api.posokanei.gov.gr');
  pkPick = { day, ageDays: ageOfDay(day), stale: ageOfDay(day) > 3 };
  pkFetch = { date: today, status: 'ok', via: pkDirect ? 'direct' : 'file', products: d.products.length };
  log('posokanei from --pk-file', day, d.products.length, 'products');
} else if (!flag('skip-direct-pk')) {
  const r = spawnSync(PYTHON, [path.join(repo, 'refresh/scripts/posokanei_fetch.py'), '--out', pkFile], { cwd: repo, env: { ...process.env, PYTHONUTF8: '1' }, encoding: 'utf8' });
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status === 0 && fs.existsSync(pkFile)) {
    try {
      const d = readJSON(pkFile), day = String(d?.date || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(d?.products) && d.products.length >= 5000) {
        pkDirect = true;
        pkPick = { day, ageDays: ageOfDay(day), stale: ageOfDay(day) > 3 };
        pkFetch = { date: today, status: 'ok', via: 'direct', products: d.products.length, chains: Object.keys(d.meta?.gr_chains || {}).length };
        log('posokanei direct fetch ok:', day, d.products.length, 'products');
      } else {
        pkFetch = { date: today, status: 'too_small', via: 'direct', products: d?.products?.length || 0 };
        fs.rmSync(pkFile, { force: true });
      }
    } catch (e) {
      pkFetch = { date: today, status: 'failed', via: 'direct', reason: String(e).slice(0, 120) };
      fs.rmSync(pkFile, { force: true });
    }
  } else {
    const errLine = String(r.stderr || '').split(/\r?\n/).filter(Boolean).at(-1) || `exit_${r.status}`;
    const blocked = /blocked_http_403|rate_limited_http_429|robots_disallows/i.test(errLine);
    pkFetch = { date: today, status: blocked ? 'blocked' : 'failed', via: 'direct', reason: errLine.slice(0, 160) };
    log('posokanei direct fetch unavailable, falling back to archive:', errLine.slice(0, 160));
    fs.rmSync(pkFile, { force: true });
  }
}
// 114.1: if direct fetch was blocked on a non-Greek cloud runner, check our own repo's `posokanei-raw` branch (fed from a Greek IP by posokanei-push-raw.mjs)
if (!pkPick && !flag('skip-raw-pk')) {
  const rawBase = arg('pk-raw-url') || `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || 'douphealth/foodscan'}/posokanei-raw/posokanei-latest.json.gz`;
  try {
    const res = await fetch(rawBase, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const jsonText = (buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf).toString('utf8');
      const d = JSON.parse(jsonText), v = validatePosokaneiSnapshot(d);
      if (v.ok) {
        fs.writeFileSync(pkFile, jsonText);
        pkDirect = true;
        pkPick = { day: v.day, ageDays: ageOfDay(v.day), stale: ageOfDay(v.day) > 3 };
        pkFetch = { date: today, status: 'ok', via: 'posokanei-raw', products: v.products, priced: v.priced, snapshot: v.day, ...(pkFetch?.status === 'blocked' ? { directBlocked: true } : {}) };
        log('posokanei from posokanei-raw branch:', v.day, v.products, 'products', pkPick.stale ? `(stale: ${pkPick.ageDays}d)` : '(fresh)');
      } else {
        log('posokanei-raw snapshot rejected:', v.reason);
      }
    } else {
      log('posokanei-raw branch not available: HTTP', res.status);
    }
  } catch (e) {
    log('posokanei-raw check skipped:', String(e).slice(0, 120));
  }
}
// 98.1 / 116.1: fallback to the third-party archive. Download to a temp file and VALIDATE BEFORE SELECTING so an HTTP 200
// error page or truncated JSON never wins over an older valid day or crashes independent shop refreshes.
if (!pkPick) {
  const pkTmp = pkFile + '.tmp';
  pkPick = await newestSnapshotDay(async day => {
    try {
      await download(`https://raw.githubusercontent.com/spyrosavl/posokanei/main/data/${day.slice(0, 4)}/posokanei-${day}.json`, pkTmp);
      const d = readJSON(pkTmp), v = validatePosokaneiSnapshot(d);
      if (!v.ok) {
        log('snapshot rejected for', day, v.reason);
        fs.rmSync(pkTmp, { force: true });
        return false;
      }
      fs.renameSync(pkTmp, pkFile);
      return true;
    } catch (e) {
      fs.rmSync(pkTmp, { force: true });
      log('no valid snapshot for', day, String(e).slice(0, 80));
      return false;
    }
  }, { known: String(oldPk.source?.snapshot || '').slice(0, 10) });
}
// 113 / 116.1: if no valid observatory snapshot could be read, carry forward the previous valid snapshot with its true date
// so independent shops (Bazaar, Lidl, Open Prices, international feeds) still refresh cleanly.
let snap = null;
if (pkPick) {
  try {
    const candidate = readJSON(pkFile), v = validatePosokaneiSnapshot(candidate);
    if (v.ok) snap = candidate;
    else { log('observatory snapshot failed late validation:', v.reason, '— carrying forward previous valid snapshot'); pkPick = null; }
  } catch (e) {
    log('observatory snapshot unreadable:', String(e).slice(0, 80), '— carrying forward previous valid snapshot');
    pkPick = null;
  }
}
const pkDate = pkPick?.day || String(oldPk.source?.snapshot || '').slice(0, 10), pkAge = pkPick ? pkPick.ageDays : ageOfDay(pkDate), pkStale = pkPick ? pkPick.stale : true;
if (!pkPick) { log('no valid observatory snapshot can be read; the previous one of', pkDate, 'is carried forward'); console.log(`::warning title=Observatory archive unreachable::No valid snapshot can be read. The observatory prices of ${pkDate} are carried forward with that date; all other sources were still refreshed.`); }
if (pkPick) log('posokanei snapshot', pkDate, (fs.statSync(pkFile).size / 1048576).toFixed(1) + ' MB', pkPick.stale ? `STALE: ${pkPick.ageDays} days old, kept with its true date` : 'fresh');
if (pkPick?.stale) console.log(`::warning title=Observatory snapshot is ${pkPick.ageDays} days old::The posokanei archive has not published since ${pkDate}. Observatory prices keep that date (shown as "last recorded" after 7 days); Bazaar, Lidl and Open Prices were still refreshed.`);
const linkDoc = { schema: 2, built: today, links: Object.entries(oldPk.products).map(([ean, p]) => ({ ean: ean.replace(/^0+(?=\d{8})/, ''), pk_id: p.id, pk_name: p.n, method: p.lm || (p.m === 'a' ? 'auto-exact' : 'hand') })) };
// e-katanalotis: frozen since 16 Jun 2026, history only: carried forward unchanged. 98.1: but look at the ministry file every day, so the day it
// is published again is reported in the run (a warning on the GitHub run page) instead of the old date staying unseen.
const ekSeed = base('ekatanalotis-latest.json');
try {
  const head = await fetch(EK_FEED, { method: 'HEAD', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
  const newer = head.ok ? feedPublishedSince(head.headers.get('last-modified'), ekSeed.source?.snapshot) : null;
  if (newer) { log('e-katanalotis: the ministry published a NEWER file', newer, 'than the stored', ekSeed.source?.snapshot); console.log(`::warning title=e-katanalotis has a new file (${newer})::The ministry file changed after ${ekSeed.source?.snapshot}. Its prices are still the old ones here; run refresh/scripts/import.mjs to bring in the new file.`); }
  else log('e-katanalotis: unchanged since', ekSeed.source?.snapshot);
} catch (e) { log('e-katanalotis check skipped:', String(e).slice(0, 80)); }
fs.writeFileSync(path.join(seeds, 'ekatanalotis-latest.json'), JSON.stringify(ekSeed));

/* 2. web shops: previous observations first, then the new crawl over them (new overrides old per barcode) */
// 107: what each shop crawl did today, written into manifest.json (sources.<id>.lastCrawl) so a frozen shop is visible, not silent
const crawl = { bazaar: { date: today, status: 'skipped' }, lidl: { date: today, status: 'skipped' } };
const bz = base('bazaar-eshop-latest.json'), li = base('lidl-eshop-latest.json'), nBz0 = Object.keys(bz.products).length, nLi0 = Object.keys(li.products).length;
async function robotsUnchanged(url, saved, what) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' }); const text = await res.text();
  // 107.1: a block or error page in place of robots.txt is the shop refusing the runner, not a changed robots file (see robotsVerdict)
  const v = robotsVerdict(res.status, text, fs.readFileSync(path.join(repo, saved), 'utf8'));
  if (v.ok) return true;
  if (crawl[what]) crawl[what] = { date: today, ...v };
  if (v.status === 'blocked') { log(`${what}: robots.txt request refused (${v.reason}, HTTP ${v.http}); not crawled. Received: ${JSON.stringify(v.seen)}`); return false; }
  { log(`${what}: received ${JSON.stringify(v.seen)}`); log(`${what}: robots.txt CHANGED since it was reviewed (${saved}); the crawl is skipped until a person reads it`); return false; } return true;
}
if (!flag('skip-crawl')) {
  try {
    if (await robotsUnchanged('https://www.bazaar-online.gr/robots.txt', 'refresh/data/bazaar-robots-2026-10-31.txt', 'bazaar')) {
      const w = path.join(work, 'bz'); fs.rmSync(w, { recursive: true, force: true }); fs.mkdirSync(path.join(w, 'cache'), { recursive: true });
      await download('https://www.bazaar-online.gr/', path.join(w, 'seed.html'));
      // 107: since 25 Nov 2026 the shop answers this runner with a reCAPTCHA "Bot Verification" page. That is the shop's choice: say so and
      // stop, never try to get past it. The site's own one-page check per scan is unaffected and still confirms today's price.
      if (shopBlocked(fs.readFileSync(path.join(w, 'seed.html'), 'utf8'))) { crawl.bazaar = { date: today, status: 'blocked', reason: 'bot_verification' }; throw new Error('the shop answered with a bot-verification page (reCAPTCHA); not crawled'); }
      run(PYTHON, [path.join(repo, 'refresh/scripts/bazaar_crawl.py')], { cwd: w }); fs.copyFileSync(path.join(repo, 'refresh/data/bazaar-robots-2026-10-31.txt'), path.join(w, 'robots.txt'));
      run(PYTHON, [path.join(repo, 'refresh/scripts/bazaar.py'), path.join(w, 'cache'), path.join(work, 'bazaar-new.json'), '--robots', path.join(w, 'robots.txt')]);
      const nb = readJSON(path.join(work, 'bazaar-new.json'));
      if (Object.keys(nb.products).length > 3000) { Object.assign(bz.products, nb.products); bz.source = { ...bz.source, ...nb.source }; crawl.bazaar = { date: today, status: 'ok', products: Object.keys(nb.products).length }; log('Bazaar crawl', Object.keys(nb.products).length, 'products'); }
      else { crawl.bazaar = { date: today, status: 'too_small', products: Object.keys(nb.products).length }; log('Bazaar crawl too small, previous kept'); }
    }
  } catch (e) { if (crawl.bazaar.status === 'skipped') crawl.bazaar = { date: today, status: 'failed', reason: String(e).slice(0, 120) }; log('Bazaar crawl failed, previous observations kept:', String(e).slice(0, 200)); }
  try {
    if (await robotsUnchanged('https://www.lidl-hellas.gr/robots.txt', 'refresh/data/chains-evidence/robots-www.lidl.gr.txt', 'lidl')) {
      const w = path.join(work, 'li'); fs.rmSync(w, { recursive: true, force: true }); fs.mkdirSync(path.join(w, 'cache'), { recursive: true });
      await download('https://www.lidl-hellas.gr/p/export/GR/el/product_sitemap.xml.gz', path.join(w, 'sitemap.xml.gz'));
      run(PYTHON, [path.join(repo, 'refresh/scripts/lidl_crawl.py'), w]); run('node', [path.join(repo, 'refresh/scripts/lidl-seed.mjs'), w, path.join(work, 'lidl-new.json')]);
      const nl = readJSON(path.join(work, 'lidl-new.json'));
      if (Object.keys(nl.products).length > 150) { Object.assign(li.products, nl.products); li.source = { ...li.source, ...nl.source }; crawl.lidl = { date: today, status: 'ok', products: Object.keys(nl.products).length }; log('Lidl crawl', Object.keys(nl.products).length, 'products'); }
      else { crawl.lidl = { date: today, status: 'too_small', products: Object.keys(nl.products).length }; log('Lidl crawl too small, previous kept'); }
    }
  } catch (e) { if (crawl.lidl.status === 'skipped') crawl.lidl = { date: today, status: 'failed', reason: String(e).slice(0, 120) }; log('Lidl crawl failed, previous observations kept:', String(e).slice(0, 200)); }
}
fs.writeFileSync(path.join(seeds, 'bazaar-eshop-latest.json'), JSON.stringify(bz)); fs.writeFileSync(path.join(seeds, 'lidl-eshop-latest.json'), JSON.stringify(li));

/* 2b. 81: new price-anchored links (shop barcode + price == observatory price of the same chain), then the observatory seed */
const linkFile = path.join(work, 'links.json'), quarantineFile = path.join(work, 'quarantine.json'), autoLinkFile = path.join(work, 'links-auto-price.json');
if (snap) {
  const strip = e => String(e).replace(/^0+(?=\d{8,})/, '');
  const reviewDoc = readJSON(path.join(repo, 'refresh/data/ean-posokanei-map-v2.json'));
  const rejected = new Set([...(reviewDoc.rejected_in_review || []).map(r => strip(r.ean)), ...(reviewDoc.hand_links_gone || []).map(strip)]);
  const linked = { eans: new Set(linkDoc.links.map(l => strip(l.ean))), ids: new Set(linkDoc.links.map(l => l.pk_id)), rejected };
  const { links, refused, stats } = priceLinks({ products: snap.products, snapshotDate: snap.date, shops: { bazaar: bz, lidl: li }, linked });
  linkDoc.links.push(...links);
  fs.writeFileSync(autoLinkFile, JSON.stringify({ built: today, snapshot: snap.date, added: links.length, stats, links, refused }, null, 1));
  log('price-anchored links: +' + links.length, JSON.stringify(stats));
}
fs.writeFileSync(linkFile, JSON.stringify(linkDoc));
// 113: "a chain's price may be at most 30 days old" is measured from the day of the SNAPSHOT. Measured from today, a pause of the archive longer than 30 days
// dropped every single price: from 19 Dec 2026 the published observatory held 1,456 products with no price at all, and nobody was told. The dates stay true, so
// the app still shows them as old.
if (snap) run('node', [path.join(repo, 'refresh/scripts/import.mjs'), '--file', pkFile, '--links', linkFile, '--no-ek', '--seed-dir', seeds, '--now', pkStale ? pkDate : today, '--quarantine', quarantineFile, ...(pkDirect ? ['--evidence', 'https://posokanei.gov.gr/'] : [])]);
{ // the seed must hold prices, not only products: otherwise the fullest one we have (previous or bundled) is kept, and said
  const f = path.join(seeds, 'posokanei-latest.json'), now = fs.existsSync(f) ? readJSON(f) : null, best = fullestSeed([now, oldPk, bundledSeed('posokanei-latest.json')]);
  if (!now || pricedProducts(now) < pricedProducts(best) * 0.9) { fs.writeFileSync(f, JSON.stringify(best)); log('observatory seed carried forward:', pricedProducts(best), 'priced products of', best.source?.snapshot, 'instead of', now ? pricedProducts(now) : 0);
    if (now) console.log(`::warning title=Observatory prices carried forward::Today's reading had prices for ${pricedProducts(now)} products, the kept copy for ${pricedProducts(best)}.`); }
}

/* 3. Open Food Facts extract (the date is inside the file: a cache restore must not make an old extract look new) */
const offGz = path.join(work, 'off.csv.gz'), offJson = path.join(work, 'off-extract.json'), maxAge = Number(arg('off-max-age-days', 7)) * 86400000;
const offAge = () => { try { return Date.now() - Date.parse(readJSON(offJson).exportedAt); } catch { return Infinity; } };
if (snap && !flag('skip-off') && !(offAge() <= maxAge)) { await download('https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz', offGz); run('node', [path.join(repo, 'tools/extract-off.mjs'), offGz, offJson, '--seeds', seeds]); fs.rmSync(offGz, { force: true }); }
if (snap && !fs.existsSync(offJson)) throw new Error('no Open Food Facts extract (run without --skip-off once)');

/* 4. estimates */
const stage = path.join(work, 'out-stage'); fs.rmSync(stage, { recursive: true, force: true });
if (!snap) { // 113: candidates and observatory products by id cannot be rebuilt without the archive: yesterday's files, with today's shop dates in the manifest
  const m = prev && fs.existsSync(path.join(prev, 'manifest.json')) ? readJSON(path.join(prev, 'manifest.json')) : null, keep = m ? fs.readdirSync(prev).filter(f => /^[eo]-\d\d\.json$/.test(f)) : []; if (keep.length !== 128) throw new Error('no observatory snapshot and no complete previous data to carry forward');
  fs.mkdirSync(stage, { recursive: true }); for (const f of keep) fs.copyFileSync(path.join(prev, f), path.join(stage, f)); for (const f of ['links-auto-price.json', 'quarantine.json']) if (fs.existsSync(path.join(prev, f))) fs.copyFileSync(path.join(prev, f), path.join(stage, f));
  const shopNow = (id, d) => ({ ...m.sources[id], snapshot: d.source.snapshot, fetchedAt: d.source.fetched_at, products: Object.keys(d.products).length }); m.built = new Date().toISOString(); m.sources = { ...m.sources, bazaar: shopNow('bazaar', bz), lidl: shopNow('lidl', li) };
  fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(m, null, 1));
} else run('node', [path.join(repo, 'tools/build-price-data.mjs'), '--pk', pkFile, '--off', offJson, '--seeds', seeds, '--out', stage, '--now', today]);

// 116: the same day's prices by name: barcodes whose own name points to one observatory product, and the brand files the site matches a new barcode with at scan time.
// An extra, never a reason to stop: when it cannot be built (or there is no snapshot) the previous complete set is kept, with its own dates, and the log says so.
let nameIndex = null;
const nameFile = /^(?:n-\d\d|b-\d{3}|b-index)\.json$/, keepNames = why => { const old = prev && fs.existsSync(prev) ? fs.readdirSync(prev).filter(f => nameFile.test(f)) : []; if (old.length === 193) for (const f of old) fs.copyFileSync(path.join(prev, f), path.join(stage, f));
  nameIndex = { carried: old.length === 193, files: old.length === 193 ? 193 : 0, reason: why }; log('name links carried forward:', JSON.stringify(nameIndex)); };
if (!snap) keepNames('no observatory snapshot');
else try { const webPrev = prev && fs.existsSync(path.join(prev, 'web')) ? ['--web', path.join(prev, 'web')] : []; run('node', [path.join(repo, 'tools/build-name-index.mjs'), '--pk', pkFile, '--off', offJson, '--seeds', seeds, '--out', stage, '--now', today, ...webPrev]); nameIndex = { built: today, files: fs.readdirSync(stage).filter(f => nameFile.test(f)).length }; }
catch (e) { for (const f of fs.readdirSync(stage)) if (nameFile.test(f)) fs.rmSync(path.join(stage, f)); console.log(`::warning title=Name links not rebuilt::${String(e.message).slice(0, 200)}. The previous ones are kept.`); keepNames(String(e.message).slice(0, 200)); }

/* 5. gate */
const nm = readJSON(path.join(stage, 'manifest.json')), newPk = readJSON(path.join(seeds, 'posokanei-latest.json'));
const counts = { posokanei: Object.keys(newPk.products).length, bazaar: Object.keys(bz.products).length, lidl: Object.keys(li.products).length };
// 113: fewer products are a loss only when prices were lost with them (a published copy without prices must not block the kept copy that has them)
if (counts.posokanei < Object.keys(oldPk.products).length * 0.9 && !(pricedProducts(newPk) > pricedProducts(oldPk))) throw new Error(`gate: ${counts.posokanei} observatory links read, previous ${Object.keys(oldPk.products).length}`);
if (counts.bazaar < nBz0 * 0.9 || counts.lidl < nLi0 * 0.9) throw new Error(`gate: web-shop seeds shrank (bazaar ${nBz0} -> ${counts.bazaar}, lidl ${nLi0} -> ${counts.lidl})`);
// 107: the estimator gate no longer stops the PRICES from publishing. It calibrates on prices of the last 14 days; on 9 Dec 2026 the
// observatory (frozen 18 Nov) and Bazaar (frozen 24 Nov, captcha) had both left that window, leaving 1,344 Lidl prices instead of ~7,400,
// so every class failed and nothing was published: not even that day's Lidl prices. Now a failed estimator keeps the previous published
// estimate files (e-NN.json: estimates and observatory candidates only, never a recorded price) and their calibration, says so in the
// manifest (estimatorCarried) and the log, and the day's prices publish. With no previous estimates to keep, the gate still stops the run.
const pmFile = prev ? path.join(prev, 'manifest.json') : null, pm = pmFile && fs.existsSync(pmFile) ? readJSON(pmFile) : null;
const prevEst = prev && fs.existsSync(prev) ? fs.readdirSync(prev).filter(f => /^e-\d\d\.json$/.test(f)) : [];
const estFail = snap ? estimatorProblem(nm, pm) : null, carryEst = carryEstimates(estFail, pm, prevEst.length);
if (estFail && !carryEst) throw new Error('gate: ' + estFail);
if (carryEst) { log(`estimator not calibrated today (${estFail}); the previous estimates of ${pm.estimator.builtAt || pm.built} are kept, the prices publish`);
  console.log(`::warning title=Price estimates carried forward::${estFail}. The previous estimate files and their calibration (built ${pm.built}) were kept; today's recorded prices were still published.`); }
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'seeds'), { recursive: true });
for (const f of fs.readdirSync(stage)) if (f !== 'validation.json' && !(carryEst && /^e-\d\d\.json$/.test(f))) fs.copyFileSync(path.join(stage, f), path.join(out, f));
if (carryEst) for (const f of prevEst) fs.copyFileSync(path.join(prev, f), path.join(out, f));
{ const mf = path.join(out, 'manifest.json'), m = readJSON(mf); m.sources.posokanei = { ...m.sources.posokanei, ageDays: pkAge, stale: pkStale, priced: pricedProducts(newPk), ...(pkFetch ? { lastFetch: pkFetch } : {}) };
  for (const id of ['bazaar', 'lidl']) if (m.sources[id]) m.sources[id] = { ...m.sources[id], lastCrawl: crawl[id] };
  if (carryEst) { for (const k of ['estimator', 'withEstimate', 'estimatesByClass']) if (k in pm) m[k] = pm[k]; m.estimatorCarried = { from: pm.estimatorCarried?.from || pm.built, reason: estFail, date: today }; }
  m.nameIndex = nameIndex; fs.writeFileSync(mf, JSON.stringify(m, null, 1)); }   // 98.1: say so when the observatory archive paused
const shardSummary = shardSeeds(seeds, path.join(out, 'seeds')); // manifest + 100 small shards per source: a lookup parses ~11 KB instead of 1.8 MB
for (const f of [autoLinkFile, quarantineFile]) if (fs.existsSync(f)) fs.copyFileSync(f, path.join(out, path.basename(f)));   // audit trail, not read by the site
fs.writeFileSync(path.join(out, 'README.txt'), 'FoodScan price data (generated). Observations are copied from public sources with their dates; estimates are labelled and calibrated (see manifest.json). https://food-scan.gearuptofit.com/how/\n');
log('written', out, JSON.stringify({ built: nm.built, counts, shards: shardSummary, withEstimate: nm.withEstimate, snapshot: newPk.source.snapshot }));
