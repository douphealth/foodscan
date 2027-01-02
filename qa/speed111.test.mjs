/* 111: the small files made by tools/bundle.mjs, one language at a time, and a kept answer while the source is slow. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
import { ROOT, read, bundleDir, loadWorker, makeEnv, withNetwork, json } from './helpers.mjs';
const DIR = bundleDir(), files = fs.readdirSync(path.join(ROOT, DIR)), mod = f => import(pathToFileURL(path.join(ROOT, f)).href);

test('bundle: it belongs to the modules of this folder, every file it asks for exists, and the offline precache stays lean', () => {
  assert.match(execFileSync(process.execPath, [path.join(ROOT, 'tools/bundle.mjs'), '--check'], { encoding: 'utf8' }), /^OK/);
  assert.ok(fs.readdirSync(path.join(ROOT, 'assets')).filter(d => /^b-/.test(d)).length <= 2, 'this release and, for tabs still open, the one before it');
  const list = new Function('return ' + read('sw.js').match(/const PRECACHE = (\[.*?\]);/s)[1])();
  for (const f of ['core.js', 'fs-v119.css', 'fs-product.js', 'fs-list.js', 'fs-day.js', 'fs-me.js', 'fs-scan.js', 'fs-search.js']) assert.ok(list.includes(`/${DIR}/${f}`), f + ' works offline');
  for (const f of files) {
    if (/js$/.test(f)) for (const m of read(`${DIR}/${f}`).matchAll(/(?:\bfrom|\bimport|\bimport\()\s*"\.\/([\w.-]+\.m?js)"/g)) assert.ok(files.includes(m[1]), `${f} -> ${m[1]}`);
  }
  assert.ok(list.length <= 40, `lean precache must stay <= 40 URLs (got ${list.length})`);
  assert.equal(list.length, new Set(list).size); assert.ok(read('sw.js').includes(`const WORDS_AT = '/${DIR}/';`));
});

test('sentences: the two files of a language hold together exactly its dictionary; a screen never waits for the other languages', async () => {
  const from = { el: 'chunk-BQKWV521', fr: 'i18n-fr', de: 'i18n-de', es: 'i18n-es', it: 'i18n-it' }, { WORDS } = await mod('assets/fs-words-v119.mjs');
  for (const [i, [l, f]] of Object.entries(from).entries()) { const src = (await mod(`assets/${f}-v119.js`)).default, a = await mod(`${DIR}/l-${l}.js`), b = (await mod(`${DIR}/r-${l}.js`)).default;
    assert.deepEqual({ ...b, ...a.default }, { ...src }, l); assert.ok(Object.keys(a.default).every(k => !(k in b)));
    if (i) assert.deepEqual({ ...a.WORDS }, Object.fromEntries(Object.entries(WORDS).filter(([, v]) => v[i - 1]).map(([k, v]) => [k, v[i - 1]])), l); }
  const core = read(`${DIR}/core.js`); assert.ok(!core.includes('l-fr.js"') || /import\("\.\/l-fr\.js"\)/.test(core));
});

test('the page asks for the file of the visitor’s language, and only that one', async () => {
  const worker = await loadWorker(), ask = async (lang, country = 'GR') => { const r = new Request('https://food-scan.gearuptofit.com/', { headers: lang ? { 'Accept-Language': lang } : {} }); Object.defineProperty(r, 'cf', { value: { country } }); return (await worker.fetch(r, makeEnv(), { waitUntil() {} })).text(); };
  for (const [accept, want] of [['el-GR,el;q=0.9,en;q=0.8', 'el'], ['fr-FR,fr;q=0.9', 'fr'], ['it', 'it'], ['en-US,en;q=0.9', null]]) { const h = await ask(accept), got = [...h.matchAll(/<link rel="modulepreload" href="\/assets\/b-\w+\/l-(\w\w)\.js"/g)].map(m => m[1]);
    assert.deepEqual(got, want ? [want] : [], accept); assert.doesNotMatch(h, /fs-lang/, 'the note itself is not sent'); assert.match(h, /b-\w+\/core\.js/); }
});

test('a food already kept is answered from the kept copy after 1.5 s while the source is slow; "refresh" still waits for the source', async () => {
  const worker = await loadWorker(), kept = new Map(), real = globalThis.caches, now = Date.now, code = '3017620422003'; let skew = 0, wait = 0, asked = 0;
  globalThis.caches = { default: { match: async k => { const e = kept.get(k.url || k); return e && e.until > now() + skew ? new Response(e.body, { headers: e.headers }) : undefined; }, put: async (k, r) => { kept.set(k.url || k, { until: now() + skew + 1e3 * Number(r.headers.get('cache-control').match(/max-age=(\d+)/)[1]), headers: [...r.headers], body: await r.text() }); }, delete: async () => true } };
  const ask = async (q, ip) => { const tasks = [], r = new Request(`https://food-scan.gearuptofit.com/api/product/${code}${q}`, { headers: { 'CF-Connecting-IP': ip } }); Object.defineProperty(r, 'cf', { value: { country: 'FR' } }); const t = performance.now(), res = await worker.fetch(r, makeEnv(), { waitUntil: p => tasks.push(p) }); const body = await res.json(); return { ms: performance.now() - t, how: res.headers.get('x-foodscan-cache'), body, tasks }; };
  try {
    await withNetwork([[/openfoodfacts\.org/, async () => { asked++; await new Promise(r => setTimeout(r, wait)); return json({ status: 'success', code, product: { code, product_name: 'Nutella', brands: 'Ferrero', nutriscore_grade: 'e', nutriments: { sugars_100g: 56.3, 'energy-kcal_100g': 539 } } }); }]], async () => {
      const first = await ask('', '198.51.100.1'); await Promise.all(first.tasks); skew = 13 * 3600e3; wait = 2600; asked = 0;
      const slow = await ask('', '198.51.100.2'); assert.equal(slow.how, 'STALE'); assert.ok(slow.ms > 1300 && slow.ms < 2300, String(slow.ms)); assert.equal(asked, 1, 'the source is still read once'); assert.ok(slow.tasks.length, 'the read is handed to waitUntil'); await Promise.all(slow.tasks);
      const renewed = await ask('', '198.51.100.4'); assert.equal(renewed.how, 'HIT', 'the late answer renewed the copy'); assert.equal(asked, 1);
      skew += 13 * 3600e3; const again = await ask('?refresh=1', '198.51.100.3'); assert.ok(again.ms > 2400, 'an explicit refresh waits: ' + again.ms); await Promise.all(again.tasks);
    });
  } finally { globalThis.caches = real; }
});
