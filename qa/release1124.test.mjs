/* 112.0.4: the Greek search is ready before Enter, a phone on its side, the message that stayed too long, fields an iPhone does not zoom in on. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, read } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { createCatalogue } = await import(pathToFileURL(path.join(ROOT, 'assets/market-catalogue-v119.mjs')).href), css = read('assets/fs-v119.css');
/** the catalogue with the files of this folder; notes what is asked for and how many at once */
const shop = (o = {}) => { const asked = []; let now = 0, most = 0; const c = createCatalogue(async u => { asked.push(u); if (/part-/.test(u)) most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 3)); if (/part-/.test(u)) now--; if (o.fail?.(u)) throw new TypeError('network'); return new Response(fs.readFileSync(path.join(ROOT, u))); }); return { c, asked, most: () => most }; };
const parts = l => l.filter(u => /part-/.test(u));

test('search in Greece: touching the field fetches the index once and nothing else', async () => {
  const { c, asked } = shop(); await c.warm(); await new Promise(r => setTimeout(r, 60)); assert.deepEqual([...asked].sort(), ['/assets/greece-r20261208/index.json', '/assets/search-index-v118.json']);
  await c.search('γάλα'); assert.equal(asked.filter(u => /search-index/.test(u)).length, 1, 'the answer uses the same file'); assert.equal(asked.filter(u => /index\.json/.test(u)).length, 1);
});
test('search in Greece: after the stop in the word, Enter asks for nothing more and finds the same', async () => {
  const a = shop(); await a.c.warm('γιαούρτι'); const n = a.asked.length; assert.ok(parts(a.asked).length > 1); const got = await a.c.search('γιαούρτι'); assert.equal(a.asked.length, n);
  const plain = await shop().c.search('γιαούρτι'); assert.deepEqual(got.products.map(p => p.barcode), plain.products.map(p => p.barcode)); assert.equal(got.total, plain.total);
});
test('search: only files of the app, only in Greece, not for one or two letters, and a failure is quiet', async () => {
  const a = shop(); await a.c.warm('γιαούρτι'); await a.c.warm('φέτα'); assert.ok(a.asked.every(u => u.startsWith('/assets/')), 'no question to the server'); assert.ok(a.most() <= 5);
  const b = shop(); await b.c.warm('milk', { country: 'germany' }); assert.equal(b.asked.length, 0); await b.c.warm('γι'); assert.equal(parts(b.asked).length, 0);
  let bad = true; const d = shop({ fail: () => bad }); await d.c.warm('φέτα'); bad = false; assert.ok((await d.c.search('φέτα')).products.length > 5, 'the next question starts anew');
});
test('search: the first foods are told before the page is complete, in order, once, and the answer stays the same', async () => {
  for (const q of ['γιαούρτι', 'μέλι', 'τόνος', 'ION']) { const plain = (await shop().c.search(q)).products.map(p => p.barcode), a = shop(), told = []; let open = 0; const r = await a.c.search(q, { seen: l => { told.push(l.map(p => p.barcode)); open = parts(a.asked).length; } });
    assert.deepEqual(r.products.map(p => p.barcode), plain, q); assert.equal(told.length, 1, q); assert.ok(told[0].length > 2 && told[0].length <= plain.length, q); assert.deepEqual(told[0], plain.slice(0, told[0].length), q + ': an unbroken beginning'); assert.ok(open <= 5, q); }
  const s = read('assets/fs-search-v119.js'); assert.match(s, /kept = all\.length && !part \?/, 'half a page is never kept for Back'); assert.match(s, /if \(!more\) \{ maybe = as|part = 0; if \(!more\)/);
});
test('search: one file that does not come is named, the foods of the others stay in their order', async () => {
  const all = await shop().c.search('τυρί'), a = shop({ fail: u => u.includes(all.products.length ? 'part-cheese' : 'x') }), r = await a.c.search('τυρί'); assert.equal(r.partial, true); assert.ok(r.catalogue.failedFiles.length > 0 && r.unavailable > 0);
  const left = r.products.map(p => p.barcode), order = all.products.map(p => p.barcode).filter(x => left.includes(x)); assert.deepEqual(left, order);
});
test('home and search page: warm on touch and at a stop, never for a number, never when data is to be saved', () => {
  const h = read('assets/fs-home-v119.js'), f = read('assets/fs-find-v119.mjs'), s = read('assets/fs-search-v119.js'); assert.match(h, /addEventListener\('focus', \(\) => ready\(\), \{ once: true \}\)/); assert.match(h, /q\.length > 2 && !typed\(q\)/); assert.match(h, /return \(\) => \{ clearTimeout\(pause\);/);
  assert.match(f, /saveData/); assert.match(f, /marketCatalogue\.warm\?\.\(q\)/); assert.doesNotMatch(f + h, /\/api\//); assert.match(s, /if \(!q\.trim\(\) \|\| here\) warmSearch\(country\)/);
});
test('the message "On your list" goes with its page and before a sheet; "Undo" stays', () => {
  const c = read('assets/chunk-4O7IN74N-v119.js'), u = read('assets/fs-ui-v119.js'), a = read('assets/fs-app-v119.js'); assert.match(c, /o\?\.here&&\(n\.dataset\.here=""\)/); assert.match(c, /#toast \[data-here\]/); assert.match(a, /#toast \[data-here\]/); assert.match(css, /body\.has-sheet #toast\{bottom:auto;top:/);
  for (const f of fs.readdirSync(path.join(ROOT, 'assets')).filter(x => /^fs-.*-v119\.m?js$/.test(x))) assert.doesNotMatch(read('assets/' + f), /here: true, label: s\('Undo'/, f); assert.match(u, /here: true, label: s\('See the list'/);
});
test('a phone on its side: lower bars, the camera beside the answer; the wide layout from 900 is untouched', () => {
  const m = css.match(/@media \(max-height:480px\) and \(orientation:landscape\) and \(max-width:899px\)\{([\s\S]*?)\n\}/)?.[1] || ''; assert.match(m, /--dock:50px/); assert.match(m, /\.d-scan\{flex-direction:row\}/); assert.doesNotMatch(m, /\.gc|\.d-rail\{[^}]*(?:background|color)/, 'the card and its colours stay');
  for (const x of m.matchAll(/min-height:(\d+)px/g)) assert.ok(+x[1] === 0 || +x[1] >= 44, x[0]);
});
test('fields have letters of 16 pixels on the pages beside the app, and the challenge none under 12', () => {
  assert.match(read('prices/prices-v109.css'), /:is\(input:not\(\[type=checkbox\],\[type=radio\]\),select,textarea\)\{font-size:max\(1rem,16px\)\}/); assert.match(read('daily-v98.css'), /750 max\(1rem,16px\)/);
  const c = read('challenge/challenge.css'); assert.match(c, /\.input-card input\{[^}]*font-size:max\(1rem,16px\)/); for (const x of c.matchAll(/font-size:(0?\.\d+)rem/g)) assert.ok(+x[1] >= 0.75, x[0]);
  const v = read('challenge/index.html').match(/challenge\.css\?v=\d+/)[0]; assert.ok(v && fs.existsSync(path.join(ROOT, 'challenge/challenge.css')), 'challenge stylesheet exists and caches on demand when /challenge/ is opened');
});
