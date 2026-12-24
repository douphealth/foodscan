/* 108.5.0: bottlenecks found by a throttled phone lab run of the live 108.4.0 (11 Dec 2026), product page /p/5201193100019, cold visit.
 * 1. The report's modules loaded in five rounds: each import was found only after the file before it arrived (3.0 s -> 4.2 s). The product
 *    route now asks for all of them at once when it starts.
 * 2. Then the catalogue's index, codes and part files were read one after another (4.3 s -> 5.5 s), and only then the live record, which the
 *    server had already read to build the page. The grade appeared at 6.6-7.0 s. The page now carries the server's record (#fs-record), which
 *    the app checks like a live answer and uses when it was read after the catalogue was exported.
 * 3. During an in-app scan the live record was asked for only after the catalogue's part file had loaded; it now starts once the small codes
 *    file says the barcode is listed.
 * 4. Record text was inserted into the page with string replacements, where "$'" and "$&" are replacement patterns: a product named
 *    "Chips $' Dip" pasted the rest of the page into its own <title>.
 * 5. With the report shown before the load event, the product photo (10-40 s when Open Food Facts' image server is slow) held load, and the
 *    service worker registers on load: it now registers on load or 4 s after navigation start, whichever is first. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, makeEnv, withNetwork, json, read } from './helpers.mjs';

const gen = (() => { const g = fs.readdirSync(path.join(ROOT, 'assets')).map(f => f.match(/^domain-v(\d+)\.mjs$/)?.[1]).filter(Boolean).map(Number); return `v${Math.max(...g)}`; })();
const asset = rel => pathToFileURL(path.join(ROOT, rel)).href;
const { CATALOGUE_URL } = await import(asset(`assets/market-catalogue-${gen}.mjs`));
const ROOT_DIR = CATALOGUE_URL.replace(/index\.json$/, '');
const manifest = JSON.parse(read(CATALOGUE_URL.slice(1)));
const key14 = c => String(c).padStart(14, '0');
const fileOf = code => JSON.parse(read(`${ROOT_DIR.slice(1)}codes-${String(Number(key14(code).slice(-6)) % manifest.barcodeBuckets).padStart(2, '0')}.json`)).codes[key14(code)];
const rawOf = code => JSON.parse(read(ROOT_DIR.slice(1) + fileOf(code))).products.find(p => key14(p.code) === key14(code));
const PASTA = '5201193100019';

// ---------- the worker: what a /p/<barcode> page carries ----------
const worker = async () => (await import(asset('_worker.js') + `?r1085=${Date.now()}-${Math.random()}`)).default;
async function page(code, product, { status = 200 } = {}) {
  const off = [/^https:\/\/world\.openfoodfacts\.org\/api\/v[23]\/product\//, async () => (status === 200 ? json({ status: 1, code, product }) : json({ status: 0, code, status_verbose: 'product not found' }, 404))];
  const blocked = [/./, async () => new Response('not in this test', { status: 404 })];
  return withNetwork([off, blocked], async () => (await (await worker()).fetch(new Request(`https://food-scan.test/p/${code}`), makeEnv(), { waitUntil() {} })).text());
}
const recordIn = html => { const m = html.match(/<script type="application\/json" id="fs-record">([\s\S]*?)<\/script>/); return m ? JSON.parse(m[1]) : null; };

test('108.5: a product page carries the record the server read for it, with the catalogue it may be compared against', async () => {
  const html = await page(PASTA, rawOf(PASTA)), rec = recordIn(html);
  assert.ok(rec, 'the page has #fs-record');
  assert.equal(rec.handedFor, PASTA); assert.equal(String(rec.product.code), PASTA);
  assert.ok(Number.isFinite(rec.fetchedAt) && Date.now() - rec.fetchedAt < 60000, 'read just now');
  assert.deepEqual(rec.catalogue, { url: CATALOGUE_URL, exportedAt: manifest.exportedAt });
  assert.ok(html.indexOf('id="fs-record"') < html.indexOf('</head>'), 'in the head, so the app replacing its view cannot remove it');
});

test('108.5: no record is handed when the source has none (the app then shows its own "not found" path)', async () => {
  const html = await page('4000000000017', null, { status: 404 });
  assert.equal(recordIn(html), null);
});

test('108.5: record text cannot end the data block early ("<" is escaped) and reads back unchanged', async () => {
  const name = 'Bad </script><script>alert(1)</script> name';
  const html = await page(PASTA, { ...rawOf(PASTA), product_name: name }), block = html.match(/id="fs-record">([\s\S]*?)<\/script>/)[1];
  assert.ok(!/<\/?script/i.test(block), 'no tag inside the data block');
  assert.equal(recordIn(html).product.product_name, name);
});

test('108.5: "$\'" and "$&" in a product name are written as they are, not read as replacement patterns', async () => {
  const html = await page(PASTA, { ...rawOf(PASTA), product_name: "Chips $' Dip $& more" });
  assert.equal((html.match(/<\/html>/g) || []).length, 1, 'one document, not a copy of its own tail');
  assert.equal((html.match(/<title>/g) || []).length, 1);
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.match(title, /^Chips \$(?:'|&#39;|&#x27;) Dip \$&amp; more/);
  assert.match(html, /<h1>Chips \$(?:'|&#39;|&#x27;) Dip \$&amp; more<\/h1>/);
});

test('108.5: the product route asks for its whole module tree at once: the list equals the static imports index.html does not already load', async () => {
  const shell = read('index.html'), app = read('assets/' + fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^app-[A-Z0-9]+-v\d+\.js$/.test(f)).sort((x, y) => Number(y.match(/-v(\d+)\./)[1]) - Number(x.match(/-v(\d+)\./)[1]))[0]);
  const loader = app.match(/product:\(\)=>\(fsReportPreload\(\),import\("\.\/(chunk-[A-Z0-9]+-v\d+\.js)"\)\)\.then\(e=>e\.renderReport\)/);
  assert.ok(loader, 'the product route preloads before importing');
  const known = new Set([...shell.matchAll(/<link rel="modulepreload" href="([^"]+)"/g), ...shell.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map(m => m[1]));
  { const q = ['/assets/fs-app-v118.js', '/assets/fs-home-v118.js']; while (q.length) { const u = q.pop(); if (known.has(u)) continue; known.add(u); for (const m of read(u.slice(1)).matchAll(/(?:^|[;\s}])import\s*(?:[\w${}\s,*]+from\s*)?["'](\.[^"']+)["']/g)) q.push(path.posix.normalize(path.posix.join(path.posix.dirname(u), m[1]))); } } // 111: core.js holds these modules
  const tree = [], walk = url => { if (tree.includes(url)) return; tree.push(url);
    for (const m of read(url.slice(1)).matchAll(/(?:^|[;\s}])import\s*(?:[\w${}\s,*]+from\s*)?["'](\.[^"']+)["']/g)) walk(path.posix.normalize(path.posix.join(path.posix.dirname(url), m[1]))); };
  walk('/assets/' + loader[1]);
  const want = tree.filter(u => !known.has(u)).sort();
  const listed = JSON.parse(app.match(/function fsReportPreload\(\)\{[^]*?for\(const h of (\[[^\]]*\])\)/)[1]).sort();
  assert.ok(want.length > 5, 'the report has its own modules: ' + want.length);
  // 109: index.html preloads the new shell, so the older report may find a module here that its own list leaves out; nothing in the list may be foreign or missing
  for (const u of listed) assert.ok(tree.includes(u), u); assert.ok(want.filter(u => !listed.includes(u)).length <= 2, want.filter(u => !listed.includes(u)).join());
  for (const u of want) assert.ok(fs.existsSync(path.join(ROOT, u)), u);
});

test('108.5: the product page itself adds no module preloads (in the HTML they delayed the first paint by 0.3 s and held the load event)', async () => {
  const html = await page(PASTA, rawOf(PASTA)), shell = read('index.html');
  const count = h => (h.match(/rel="modulepreload"/g) || []).length;
  assert.equal(count(html), count(shell));
});

// ---------- the app: using the handed record, and the live read during a scan ----------
let caseNo = 0;
async function lookup(code, { handed = null, profile = { country: 'greece' }, holdPart = 0 } = {}) {
  const store = new Map([['fs13:profile', JSON.stringify(profile)]]), log = [];
  const saved = { localStorage: globalThis.localStorage, document: globalThis.document, fetch: globalThis.fetch };
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  globalThis.document = { getElementById: id => (id === 'fs-record' && handed ? { textContent: JSON.stringify(handed) } : null) };
  const t0 = performance.now(), live = () => log.some(x => /\?refresh=1$|world\.openfoodfacts\.org/.test(x.url));
  globalThis.fetch = async input => {
    const url = String(input?.url || input), entry = { url, at: performance.now() - t0 }; log.push(entry);
    if (url.startsWith('/assets/')) {
      if (holdPart && /\/part-/.test(url)) { const until = performance.now() + holdPart; while (!live() && performance.now() < until) await new Promise(r => setTimeout(r, 5)); }
      entry.done = performance.now() - t0; return new Response(read(url.slice(1)), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (/^\/api\/product\/\d+\?refresh=1$/.test(url)) return json({ status: 1, product: rawOf(code), fetchedAt: Date.now(), source: 'openfoodfacts' });
    if (/^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\//.test(url)) return json({ status: 1, code, product: rawOf(code) });
    return new Response('blocked in this test', { status: 404 });
  };
  try { const m = await import(asset(`assets/chunk-BIWX2LG4-${gen}.js`) + `?case=${++caseNo}`); return { r: await m.d(code), log }; }
  finally { Object.assign(globalThis, saved); }
}
const handedBody = (code, o = {}) => ({ status: 1, product: rawOf(code), fetchedAt: Date.now() - 3600000, source: 'openfoodfacts', handedFor: code, handedCache: 'HIT', catalogue: { url: CATALOGUE_URL, exportedAt: manifest.exportedAt }, ...o });
const catalogueOrLive = log => log.filter(x => x.url.startsWith(ROOT_DIR) && !x.url.endsWith('index.json') || /\/api\/product\/|openfoodfacts\.org/.test(x.url)).map(x => x.url);

test('108.5: in-app scan: the live record is asked for while the catalogue part file loads, not after it', async () => {
  // a product in a part file no other test reads first, so the part is really fetched here
  const codes = JSON.parse(read(`${ROOT_DIR.slice(1)}codes-07.json`)).codes, pasta = fileOf(PASTA);
  const [code] = Object.entries(codes).find(([c, f]) => f !== pasta && rawOf(c)?.product_name);
  const { r, log } = await lookup(String(Number(code)), { holdPart: 400 });
  const part = log.find(x => /\/part-/.test(x.url)), first = log.find(x => /\?refresh=1$|world\.openfoodfacts\.org/.test(x.url));
  assert.ok(part && first, JSON.stringify(log.map(x => x.url)));
  assert.ok(first.at < part.done, `live read started at ${first.at.toFixed(0)} ms, part file answered at ${part.done.toFixed(0)} ms`);
  assert.ok(r.product && ['server', 'direct'].includes(r.via), 'the live record still wins when it is as recent: ' + r.via);
});

test('108.5: a product page uses the handed record at once: no catalogue file, no second server read, no direct source read', async () => {
  const { r, log } = await lookup(PASTA, { handed: handedBody(PASTA) });
  assert.equal(r.via, 'server'); assert.equal(r.cache, 'HIT'); assert.equal(String(r.product.barcode).padStart(14, '0'), key14(PASTA));
  assert.deepEqual(catalogueOrLive(log), []);
});

test('108.5: outside Greece the handed record is the server answer the app would have asked for', async () => {
  const { r, log } = await lookup(PASTA, { handed: handedBody(PASTA), profile: { country: 'france' } });
  assert.equal(r.via, 'server'); assert.deepEqual(catalogueOrLive(log), []);
});

for (const [why, body] of [
  ['read before the catalogue was exported (the catalogue copy could be newer)', handedBody(PASTA, { fetchedAt: manifest.exportedAt - 60000 })],
  ['older than 24 hours', handedBody(PASTA, { fetchedAt: Date.now() - 25 * 3600000 })],
  ['for another barcode', handedBody(PASTA, { handedFor: '5201193100026' })],
  ['compared against another catalogue', handedBody(PASTA, { catalogue: { url: '/assets/greece-r20200101/index.json', exportedAt: 0 } })],
  ['a catalogue snapshot, not a source record', handedBody(PASTA, { catalogueSnapshot: { provider: 'openfoodfacts-daily-export' } })],
]) test(`108.5: a handed record ${why} is not used; the usual catalogue and live path runs`, async () => {
  const { r, log } = await lookup(PASTA, { handed: body });
  assert.ok(log.some(x => /\?refresh=1$|world\.openfoodfacts\.org/.test(x.url)), 'the live record was asked for: ' + JSON.stringify(log.map(x => x.url)));
  assert.ok(r.product);
});

// ---------- the service worker no longer waits for the product photo ----------
test('108.5: the service worker registers on load or 4 s after navigation start, whichever is first (the photo no longer holds it)', () => {
  const app = read('assets/' + fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^app-[A-Z0-9]+-v\d+\.js$/.test(f)).sort((x, y) => Number(y.match(/-v(\d+)\./)[1]) - Number(x.match(/-v(\d+)\./)[1]))[0]);
  assert.match(app, /fsAfterLoad\(async\(\)=>\{try\{let e=await navigator\.serviceWorker\.register\(/, 'registration goes through fsAfterLoad');
  assert.doesNotMatch(app, /addEventListener\("load",async/, 'no registration waits for the load event alone');
  const src = app.match(/^function fsAfterLoad\(f\)\{.*\}$/m)?.[0];
  assert.ok(src, 'fsAfterLoad is a top-level function on its own line');
  const run = ({ readyState = 'loading', now = 1500 } = {}) => {
    const calls = { f: 0, load: [], timers: [] };
    const make = new Function('document', 'addEventListener', 'setTimeout', 'performance', `${src}; return fsAfterLoad;`);
    const after = make({ readyState }, (type, fn, opts) => calls.load.push({ type, fn, opts }), (fn, ms) => calls.timers.push({ fn, ms }), { now: () => now });
    after(() => calls.f++);
    return calls;
  };
  const slow = run({ now: 1500 });
  assert.equal(slow.timers[0].ms, 2500, 'capped at 4 s after navigation start'); assert.equal(slow.load[0].type, 'load');
  slow.timers[0].fn(); slow.load[0].fn(); assert.equal(slow.f, 1, 'the timer registers once; a later load event does not register again');
  const fast = run({ now: 800 }); fast.load[0].fn(); fast.timers[0].fn(); assert.equal(fast.f, 1, 'load first: once');
  assert.equal(run({ now: 5000 }).timers[0].ms, 0, 'already past 4 s: at once');
  const loaded = run({ readyState: 'complete' }); assert.equal(loaded.f, 1); assert.equal(loaded.timers.length + loaded.load.length, 0);
});
