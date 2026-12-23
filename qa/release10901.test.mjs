/* 109.0.1: the live site answered HTTP 503 (server_error, 125 bytes, Retry-After 30) to one of two simultaneous GETs of the same uncached
 * /api/product/<barcode>?refresh=1 (measured 23 Dec 2026). The second request cloned the first one's Response; Cloudflare Workers allows a body to be read only
 * by the request that made it. Node has no such rule, so earlier tests passed: here Response enforces it. Set FS_WORKER to run these against another build. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, withNetwork, json, read } from './helpers.mjs';

const gen = `v${Math.max(...fs.readdirSync(path.join(ROOT, 'assets')).map(f => Number(f.match(/^domain-v(\d+)\.mjs$/)?.[1]) || 0))}`;
const asset = rel => pathToFileURL(path.join(ROOT, rel)).href;
const PASTA = '5201193100019', UNKNOWN = '4000000000013'; // in the bundled catalogue / not in it
let n = 0;
const worker = async () => (await import(pathToFileURL(process.env.FS_WORKER || path.join(ROOT, '_worker.js')).href + `?r10901=${++n}-${Date.now()}`)).default;
const record = code => ({ status: 1, code, product: { code, product_name: 'Test ' + code, brands: 'Test', lang: 'en', countries_tags: ['en:greece'], categories_tags: ['en:pastas'], last_modified_t: 1790000000,
  nutriments: { 'energy-kcal_100g': 350, fat_100g: 1, 'saturated-fat_100g': 0.5, carbohydrates_100g: 70, sugars_100g: 3, proteins_100g: 12, salt_100g: 0.1 } } });

/** Each request runs as its own Workers request: a Response made in one cannot be read or cloned in another. */
async function workersRules(fn) {
  const als = new AsyncLocalStorage(), Real = globalThis.Response;
  const guard = r => { if (r.owner !== als.getStore()) throw new Error('Cannot perform I/O on behalf of a different request.'); };
  globalThis.Response = class extends Real {
    owner = als.getStore();
    get body() { guard(this); return super.body; }
    clone() { guard(this); return new Response(super.clone().body, { status: this.status, headers: this.headers }); }
    text() { guard(this); return super.text(); }
    json() { guard(this); return super.json(); }
  };
  try { return await fn((id, run) => als.run(id, run)); } finally { globalThis.Response = Real; }
}
const ask = (w, url, ctx = { waitUntil() {} }) => w.fetch(new Request('https://food-scan.test' + url), makeEnv(), ctx);
const off = answer => [/^https:\/\/world\.openfoodfacts\.org\//, answer], rest = [/./, async () => new Response('not in this test', { status: 404 })];

test('109.0.1: requests for the same barcode at the same moment all get the product, with one source read', async () => {
  let reads = 0; const w = await worker();
  await workersRules(as => withNetwork([off(async () => { reads++; await new Promise(r => setTimeout(r, 120)); return json(record(UNKNOWN)); }), rest], async () => {
    const got = await Promise.all([1, 2, 3].map(i => as('request ' + i, async () => { const r = await ask(w, `/api/product/${UNKNOWN}?refresh=1`); return { status: r.status, cache: r.headers.get('X-FoodScan-Cache'), body: await r.json() }; })));
    assert.deepEqual(got.map(g => g.status), [200, 200, 200], JSON.stringify(got.map(g => g.body.error)));
    assert.deepEqual(got.map(g => g.cache), ['MISS', 'COALESCED', 'COALESCED']); assert.ok(got.every(g => g.body.product.code === UNKNOWN));
  }));
  assert.equal(reads, 1);
});

test('109.0.1: the same for two equal searches', async () => {
  const w = await worker();
  await workersRules(as => withNetwork([[/openfoodfacts\.org/, async () => { await new Promise(r => setTimeout(r, 120)); return json({ hits: [record(UNKNOWN).product], products: [record(UNKNOWN).product], count: 1, page: 1, page_count: 1 }); }], rest], async () => {
    const got = await Promise.all([1, 2].map(i => as('request ' + i, async () => { const r = await ask(w, '/api/search?q=pasta'); return { status: r.status, text: await r.text() }; })));
    assert.deepEqual(got.map(g => g.status), [200, 200], got[1].text); assert.equal(got[0].text, got[1].text);
  }));
});

test('109.0.1: a shared failure stays a failure for everyone, and the next request asks again', async () => {
  let reads = 0; const w = await worker();
  await workersRules(as => withNetwork([off(async () => { reads++; await new Promise(r => setTimeout(r, 60)); return new Response('busy', { status: 503, headers: { 'Retry-After': '7' } }); }), rest], async () => {
    const one = i => as('request ' + i, async () => { const r = await ask(w, `/api/product/${UNKNOWN}?refresh=1`); return { status: r.status, retry: r.headers.get('Retry-After'), code: (await r.json()).error?.code }; });
    const got = await Promise.all([one(1), one(2)]);
    for (const g of got) assert.deepEqual(g, { status: 503, retry: '7', code: 'upstream_busy' }, 'no stored record: the real failure is the answer');
    const before = reads; assert.equal((await one(3)).status, 503); assert.ok(reads > before, 'nothing is left behind from the finished lookup');
  }));
});

test('109.0.1: a failed refresh of a stored catalogue record answers with that record, its own date and the reason', async () => {
  const w = await worker(), exportedAt = JSON.parse(read('assets/greece-r20261208/index.json')).exportedAt;
  await withNetwork([off(async () => new Response('busy', { status: 503, headers: { 'Retry-After': '40' } })), rest], async () => {
    const r = await ask(w, `/api/product/${PASTA}?refresh=1`), b = await r.json();
    assert.equal(r.status, 200); assert.equal(r.headers.get('X-FoodScan-Refresh'), 'failed'); assert.equal(r.headers.get('Retry-After'), '40'); assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(b.refresh, { ok: false, code: 'upstream_busy', status: 503, retryAfter: 40 });
    assert.equal(b.fetchedAt, exportedAt, 'dated by the export, not by this request'); assert.equal(b.catalogueSnapshot.exportedAt, exportedAt); assert.equal(b.product.code, PASTA);
    const abroad = await ask(w, `/api/product/${PASTA}?refresh=1&country=france`); assert.ok(abroad.status >= 429, 'the Greek catalogue is not used for another market: ' + abroad.status);
  });
});

// ---------- the app ----------
async function app(answer, run) {
  const store = new Map([['fs13:profile', JSON.stringify({ country: 'greece' })]]), log = { server: 0, source: 0 }, saved = { localStorage: globalThis.localStorage, document: globalThis.document, fetch: globalThis.fetch }, now = Date.now; let shift = 0;
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  globalThis.document = { getElementById: () => null }; Date.now = () => now() + shift;
  globalThis.fetch = async input => { const url = String(input?.url || input);
    if (url.startsWith('/assets/')) return new Response(read(url.slice(1)), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (/\?refresh=1$/.test(url)) { log.server++; return answer.server(url); }
    if (/world\.openfoodfacts\.org/.test(url)) { log.source++; await new Promise(r => setTimeout(r, 25)); return answer.source(url); }
    return new Response('blocked in this test', { status: 404 }); };
  try { const m = await import(asset(`assets/chunk-BIWX2LG4-${gen}.js`) + `?r10901=${++n}`); return await run({ lookup: m.d, log, later: ms => { shift += ms; } }); }
  finally { Date.now = now; Object.assign(globalThis, saved); }
}
const catalogueCodes = (() => { const c = JSON.parse(read('assets/greece-r20261208/codes-07.json')).codes; return Object.keys(c).map(k => k.replace(/^0+/, '')).filter(k => k.length === 13).slice(0, 8); })();
const busy = () => new Response(JSON.stringify({ error: { code: 'upstream_busy', message: 'x', retryAfter: 60 } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } });
const live = url => json({ ...record(url.match(/product\/(\d+)/)[1]), status: 1 });

test('109.0.1: after a failed background refresh the app does not ask FoodScan again for 2, then 4 minutes; the source still answers', async () => {
  await app({ server: busy, source: live }, async ({ lookup, log, later }) => {
    for (const c of catalogueCodes.slice(0, 3)) assert.equal((await lookup(c)).via, 'direct');
    assert.equal(log.server, 1, 'three products, one failed refresh, not three'); assert.equal(log.source, 3);
    later(121000); await lookup(catalogueCodes[3]); assert.equal(log.server, 2, 'asked again after 2 minutes');
    later(121000); await lookup(catalogueCodes[4]); assert.equal(log.server, 2, 'the second pause is longer');
    later(121000); await lookup(catalogueCodes[5]); assert.equal(log.server, 3);
  });
});

test('109.0.1: with the source down too, the stored record is shown with its export date and no error', async () => {
  const snapshot = () => json({ status: 1, product: {}, catalogueSnapshot: { exportedAt: 1 }, refresh: { ok: false, code: 'upstream_busy', status: 503, retryAfter: 60 } });
  await app({ server: snapshot, source: busy }, async ({ lookup, log }) => {
    const r = await lookup(catalogueCodes[0]); assert.equal(r.via, 'catalogue'); assert.ok(r.product.catalogueSnapshot.exportedAt > 1.7e12);
    await lookup(catalogueCodes[1]); assert.deepEqual(log, { server: 1, source: 1 }, 'neither is asked again at once');
  });
});

test('109.0.1: a barcode the source does not have is an answer: no pause', async () => {
  const none = () => json({ error: { code: 'not_found', message: 'x' } }, 404);
  await app({ server: none, source: () => json({ status: 0, status_verbose: 'product not found' }, 404) }, async ({ lookup, log }) => { await lookup(catalogueCodes[0]); await lookup(catalogueCodes[1]); assert.equal(log.server, 2); });
});

test('109.0.1: the product page dates a saved copy; adding a food is described as the two taps it takes', () => {
  const p = read(`assets/fs-product-${gen}.js`), day = read(`assets/fs-day-${gen}.js`), words = read(`assets/fs-words-${gen}.mjs`);
  assert.match(p, /Saved copy \(\{date\}\): the food database did not answer\./); assert.match(p, /data-asof/); assert.match(p, /catalogueSnapshot\?\.exportedAt \|\| p\.fetchedAt/);
  for (const t of [day, words]) assert.doesNotMatch(t, /One tap is enough|Ένα πάτημα φτάνει|Un geste suffit|Einmal tippen reicht|Basta un to/);
  assert.match(day, /tap it, then pick the amount\.', 'Βάλε το πρώτο που έφαγες: πάτα το και μετά διάλεξε ποσότητα\.'/);
});
