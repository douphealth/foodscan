/* 108: the price health report tells the truth about where prices come from.
 * The prices database is bound for shared confirmations, but no ingest Worker writes to it, so the report used to say
 * "Live: refreshed by the foodscan-price-ingest cron Worker" with every source "awaiting_first_run" forever. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, loadWorker, makeEnv, withNetwork, fakeD1 } from './helpers.mjs';

const offline = { FOODSCAN_PRICE_DATA_URL: 'off' };
function database() { const db = fakeD1(); db.exec(read('d1-schema/prices_db.sql')); return db; }
async function health(env) {
  const worker = await loadWorker();
  return withNetwork([], async () => { const res = await worker.fetch(new Request('https://food-scan.test/api/prices/health'), env, { waitUntil() {} }); return { status: res.status, body: await res.json() }; });
}

test('108: database bound but never fed by an ingest run -> dated-file states, not "starting" forever', async () => {
  const { status, body } = await health(makeEnv({ ...offline, FOODSCAN_PRICES_DB: database() }));
  assert.equal(status, 200);
  assert.equal(body.mode, 'seed');
  assert.equal(body.database, 'bound_no_ingest');
  assert.notEqual(body.status, 'starting');
  assert.doesNotMatch(body.note, /cron Worker/);
  for (const [id, s] of Object.entries(body.sources)) if (s.state !== 'disabled') assert.match(s.state, /^seed_(current|older)$|^missing$/, id);
  assert.ok(Object.values(body.sources).some(s => s.state === 'seed_older'), 'the bundled observatory and e-katanalotis files are older than 7 days');
});

test('108: once an ingest run is recorded, the live report is used as before', async () => {
  const db = database();
  db.exec(`INSERT INTO foodscan_price_ingest_runs (source_id, status, run_at, snapshot_date, rows) VALUES ('lidl', 'ok', '${new Date().toISOString()}', '${new Date().toISOString().slice(0, 10)}', 10)`);
  const { body } = await health(makeEnv({ ...offline, FOODSCAN_PRICES_DB: db }));
  assert.equal(body.mode, 'live');
  assert.equal(body.sources.lidl.state, 'ok');
});

test('108: without the database the report still names the dated files', async () => {
  const { body } = await health(makeEnv(offline));
  assert.equal(body.mode, 'seed');
  assert.match(body.note, /dated files bundled with this release|signed daily refresh/);
});

/* 108: the Greek catalogue is rebuilt from the Open Food Facts export of 8 Dec 2026 with the same builder and filters as before
 * (v62-src/tools/build-catalogue.mjs; rebuilding the 30 Oct export's records reproduced every data file byte for byte). */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
const CAT = 'assets/greece-r20261208';
const catalogue = () => { const m = new Map(); for (const f of fs.readdirSync(path.join(ROOT, CAT)).filter(f => f.startsWith('part-'))) for (const p of JSON.parse(read(`${CAT}/${f}`)).products) m.set(p.code, p); return m; };

test('108: the catalogue is the 8 Dec export: revision, date, count, and every shard listed with its hash', () => {
  const idx = JSON.parse(read(`${CAT}/index.json`));
  assert.equal(idx.revision, 'off-csv-2026-12-08');
  assert.equal(new Date(idx.exportedAt).toISOString(), '2026-12-08T10:04:49.000Z');
  assert.equal(idx.productCount, 12601);
  const m = catalogue(); assert.equal(m.size, 12601);
  assert.equal([...m.values()].filter(p => /^[a-e]$/.test(p.nutriscore_grade || '')).length, 4537, 'published grades: 4,176 in the 30 Oct catalogue');
  for (const [file, s] of Object.entries(idx.shards)) assert.equal(Buffer.byteLength(read(`${CAT}/${file}`)), s.bytes, file);
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets/greece-r20261030')), 'the old catalogue is not shipped next to the new one');
});

test('108: products whose published grade changed at the source since 30 Oct carry the current letter', () => {
  const m = catalogue();
  assert.equal(m.get('5201037508896').nutriscore_grade, 'c', 'Milk Whole 3.5 % (E in the 30 Oct export)');
  assert.equal(m.get('5201156037406').nutriscore_grade, 'b', '7up (A in the 30 Oct export)');
});

test('108: every derived index and every page uses the new revision; nothing points at the old files', () => {
  for (const f of ['swaps', 'peers', 'estimates', 'photos']) assert.equal(JSON.parse(read(`assets/${f}-off-csv-2026-12-08.json`)).revision, 'off-csv-2026-12-08', f);
  assert.equal(JSON.parse(read('assets/search-index-v110.json')).revision, 'off-csv-2026-12-08');
  for (const f of ['index.html', 'sw.js', 'prices/fill-v89.js', 'prices/reader-v85.js', 'prices/swaps-ui-v88.js', 'assets/market-catalogue-v110.mjs', '_worker.js'])
    assert.doesNotMatch(read(f), /greece-r20261030|off-csv-2026-10-30|-v106\./, f);
});
