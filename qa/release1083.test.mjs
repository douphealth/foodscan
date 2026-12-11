/* 108.3.0: two defects found re-auditing the live 108.2.0 (11 Dec 2026).
 * 1. Open Food Facts allows 15 product reads and 10 searches per minute per IP address. The live site counted its budget per worker instance
 *    (health: "globallyCoordinated": false), so instances sharing Cloudflare's outgoing addresses could exceed it together. The price database is
 *    bound on the live site; it now holds the same atomic gate as the product index.
 * 2. With personal allergen rules set, a product whose community-reported data showed no conflict was shown under a green check headed
 *    "Matches your preferences": read as an allergy clearance, from unverified data. It is now a neutral "No conflict found in this record". */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, withNetwork, fakeD1, json, read } from './helpers.mjs';

const gtin = body => { let t = 0; for (let i = body.length - 1, w = 3; i >= 0; i--, w = 4 - w) t += Number(body[i]) * w; return body + ((10 - t % 10) % 10); };
const CODES = [gtin('400000000001'), gtin('400000000002'), gtin('400000000003')];
const instance = async n => (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + `?instance=${n}-${Date.now()}`)).default;
const offProduct = code => json({ status: 1, code, product: { code, product_name: 'Test product ' + code, brands: 'Test', lang: 'en', countries_tags: ['en:greece'],
  nutriments: { 'energy-kcal_100g': 100, fat_100g: 1, 'saturated-fat_100g': 0.5, carbohydrates_100g: 20, sugars_100g: 5, proteins_100g: 2, salt_100g: 0.1 } } });

async function twoInstances(env) {
  const reads = [];
  const off = [/^https:\/\/world\.openfoodfacts\.org\/api\/v[23]/, async url => { const code = String(url).match(/product\/(\d+)/)?.[1]; reads.push(code); return offProduct(code); }];
  const blocked = [/./, async url => new Response('not in this test', { status: 404 })];
  return withNetwork([off, blocked], async () => {
    const a = await instance(1), b = await instance(2), ctx = { waitUntil() {} };
    const ask = (w, code, ip) => w.fetch(new Request(`https://food-scan.test/api/product/${code}`, { headers: { 'CF-Connecting-IP': ip } }), env, ctx);
    const r1 = await ask(a, CODES[0], '198.51.100.1'), r2 = await ask(b, CODES[1], '198.51.100.2');
    return { reads, statuses: [r1.status, r2.status] };
  });
}

test('108.3: two worker instances sharing the price database make ONE Open Food Facts product read inside 5.5 s, not two', async () => {
  const db = fakeD1();
  const { reads } = await twoInstances(makeEnv({ FOODSCAN_PRICES_DB: db }));
  assert.equal(reads.length, 1, 'the second instance waited for the shared gate: ' + JSON.stringify(reads));
  const row = await db.prepare('SELECT next_allowed_ms FROM upstream_budget WHERE kind=?').bind('product').first();
  assert.ok(row && Number(row.next_allowed_ms) > Date.now() + 4000, 'the gate is held in D1, about 5.5 s ahead');
});

test('108.3: without any D1 the per-instance budget is unchanged (each instance reads)', async () => {
  const { reads } = await twoInstances(makeEnv());
  assert.equal(reads.length, 2);
});

test('108.3: a broken database never blocks product reads (the per-instance budget applies)', async () => {
  const broken = { prepare() { throw new Error('D1 down'); } };
  const { reads } = await twoInstances(makeEnv({ FOODSCAN_PRICES_DB: broken }));
  assert.equal(reads.length, 2);
});

test('108.3: health says the budget is globally coordinated when the price database is bound', async () => {
  const w = await instance(3);
  const res = await w.fetch(new Request('https://food-scan.test/api/health'), makeEnv({ FOODSCAN_PRICES_DB: fakeD1() }), { waitUntil() {} });
  const b = await res.json();
  assert.equal(b.requestBudgets.globallyCoordinated, true); assert.equal(b.requestBudgets.scope, 'D1-atomic (price database)');
  assert.match(b.requestBudgets.upstreamLimits, /15 product reads and 10 searches per minute per IP/);
  assert.match(read('d1-schema/prices_db.sql'), /CREATE TABLE IF NOT EXISTS upstream_budget/);
});

// ---------- 2. the personal-rules verdict ----------
const LANGS = { 'chunk-BQKWV521': 'el', 'i18n-de': 'de', 'i18n-es': 'es', 'i18n-fr': 'fr', 'i18n-it': 'it' };
const assetsNow = fs.readdirSync(path.join(ROOT, 'assets'));
// the current asset generation (moved on by later releases)
const current = stem => assetsNow.filter(f => f.startsWith(stem + '-v') && f.endsWith('.js')).sort((x, y) => Number(y.match(/-v(\d+)\./)[1]) - Number(x.match(/-v(\d+)\./)[1]))[0];

test('108.3: no conflict found is shown as a neutral note that is not an allergy clearance, in all six languages', () => {
  const view = fs.readFileSync(path.join(ROOT, 'assets', current('chunk-I3TRV521')), 'utf8');
  assert.doesNotMatch(view, /Matches your preferences/);
  assert.match(view, /banner banner--neutral" role="status"><i>\$\{i\("info", 22\)\}<\/i><div><h2>\$\{e\("No conflict found in this record"\)\}/);
  assert.match(view, /This is not an allergy clearance/);
  for (const [stem, lang] of Object.entries(LANGS)) {
    const dict = fs.readFileSync(path.join(ROOT, 'assets', current(stem)), 'utf8');
    assert.match(dict, /"No conflict found in this record":"[^"]{8,}"/, lang);
    assert.match(dict, /"Checked against the ingredient and allergen data recorded for this product\. That data is not verified\. This is not an allergy clearance: read the label on the pack\.":"[^"]{40,}"/, lang);
    assert.doesNotMatch(dict, /"Matches your preferences"/, lang);
  }
});
