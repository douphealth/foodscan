/* 108.8.0: the "Healthier swaps" search runs in a worker (prices/swaps-work-v108.mjs) instead of blocking the page, and the
 * product-family check remembers its answer per record instead of recomputing it for every candidate. Same answers as before. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = p => fs.readFileSync(ROOT + p, 'utf8');
const imp = p => import(new URL('../' + p, import.meta.url));
const W = await imp('prices/swaps-v88.mjs'), V = await imp('tools/swaps-validate.mjs');
const G = await imp('assets/comparison-guards-v116.mjs');
const INDEX_URL = read('prices/swaps-ui-v88.js').match(/const INDEX_URL = '([^']+)'/)[1];

// The worker module in Node: a stand-in for the worker's global scope, and a fetch that reads the index from disk.
const posted = [], fetched = [];
globalThis.self = { postMessage: m => posted.push(m) };
const realFetch = globalThis.fetch;
globalThis.fetch = async url => {
  fetched.push(String(url));
  const file = ROOT + String(url).replace(/^\//, '').replace(/\?.*$/, '');
  return fs.existsSync(file) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) } : { ok: false, json: async () => null };
};
await imp('prices/swaps-work-v108.mjs');
const ask = async data => { const n = posted.length; await self.onmessage({ data }); return posted.slice(n); };

test('the worker gives exactly the swaps the page computed itself, and the answer survives the trip between threads', async () => {
  const data = V.load(), prep = data.prep;
  const targets = ['5201004023360', ...data.items.filter(x => /^[CDE]$/.test(x.p.nutriScore || '')).slice(0, 40).map(x => x.raw.code)];
  let compared = 0;
  for (const code of targets) {
    const item = data.items.find(x => x.raw.code === code); if (!item) continue;
    const target = V.targetOf(item);
    const [msg] = await ask({ id: code, url: INDEX_URL, target });
    assert.equal(msg.id, code); assert.equal(msg.ok, true);
    const onPage = W.findSwaps(target, prep);
    assert.deepEqual(structuredClone(msg.res), onPage, `same swaps for ${code}`);
    assert.equal(msg.n, prep.rows.length);
    compared++;
  }
  assert.ok(compared >= 30, `compared ${compared}`);
  assert.equal(fetched.filter(u => u === INDEX_URL).length, 1, 'the index is fetched and prepared once, then reused');
});

test('the worker answers nothing to a warm-up, and refuses any address outside /assets/ without fetching it', async () => {
  assert.deepEqual(await ask({ id: 0, url: INDEX_URL }), [], 'a warm-up only prepares the index');
  const before = fetched.length;
  for (const url of ['https://evil.example/x.json', '//evil.example/x.json', '/api/prices/x', '../assets/x.json', 42, undefined]) {
    const [msg] = await ask({ id: 'x', url, target: { code: '1', grade: 'E' } });
    assert.deepEqual(msg, { id: 'x', ok: false }, `refused ${String(url)}`);
  }
  assert.equal(fetched.length, before, 'no fetch for a refused address');
});

test('the page searches in the worker, warms it before its first await, and falls back to its own thread when the worker fails', () => {
  const ui = read('prices/swaps-ui-v88.js');
  assert.match(ui, /new Worker\(new URL\('\.\/swaps-work-v108\.mjs', import\.meta\.url\), \{ type: 'module' \}\)/);
  const compute = ui.slice(ui.indexOf('async function compute('));
  assert.ok(compute.indexOf('warmSwaps()') < compute.indexOf('await '), 'warm-up starts before the first await');
  assert.match(compute, /if \(!found \|\| found\.error\) \{ const prep = await index\(W\); found = prep \? \{ ok: true, res: W\.findSwaps\(target, prep\)/);
  assert.match(ui, /worker\.onerror = fail; worker\.onmessageerror = fail;/, 'a failed worker releases every waiting search');
});

test('the product family is worked out once per record, not once per comparison', () => {
  const label = Object.keys(G.FAMILY_LABELS)[0];
  let calls = 0; const legacy = () => { calls++; return ''; };
  const p = { name: 'Chocolate biscuits', categories: ['en:biscuits'], pnns: 'Biscuits and cakes' };
  const first = G.discoveryFamily(p, legacy, label);
  for (let i = 0; i < 200; i++) assert.equal(G.discoveryFamily(p, legacy, label), first);
  assert.equal(calls, 1, `the classifier ran ${calls} times for one record`);
});

test('a remembered family is never reused once the record, the classifier or the explicit choice changes', () => {
  const data = V.load(), legacy = () => '';
  const sample = data.items.filter((x, i) => i % 97 === 0).map(x => ({ name: x.raw.product_name || '', categories: x.raw.categories_tags || [], pnns: x.raw.pnns_groups_2 || '' }));
  assert.ok(sample.length > 100);
  for (let i = 0; i < sample.length; i++) {
    const p = sample[i], q = sample[(i + 1) % sample.length];
    G.discoveryFamily(p, legacy);
    p.name = q.name; assert.equal(G.discoveryFamily(p, legacy), G.discoveryFamily({ ...p }, legacy), 'name changed');
    p.categories = q.categories; assert.equal(G.discoveryFamily(p, legacy), G.discoveryFamily({ ...p }, legacy), 'categories changed');
    p.pnns = q.pnns; assert.equal(G.discoveryFamily(p, legacy), G.discoveryFamily({ ...p }, legacy), 'pnns changed');
  }
  const p = { name: 'Chocolate biscuits', categories: ['en:biscuits'], pnns: 'Biscuits and cakes' }, label = Object.keys(G.FAMILY_LABELS)[0];
  assert.equal(G.discoveryFamily(p, () => '', label), label);
  assert.equal(G.discoveryFamily(p, () => 'other', label), G.discoveryFamily({ ...p }, () => 'other', label), 'classifier changed');
  assert.equal(G.discoveryFamily(p, () => '', ''), G.discoveryFamily({ ...p }, () => '', ''), 'explicit choice changed');
});

test('folded names stay exact past the size of the remembered set', () => {
  const plain = v => String(v || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 45000; i++) { const s = `  Γιαούρτι ${i}  ΣΤΡΑΓΓΙΣΤΌ \t Crème `; assert.equal(G.folded(s), plain(s)); }
  for (const v of [undefined, null, 0, 12, '', 'Ά', ['a', 'B']]) assert.equal(G.folded(v), plain(v));
});

test.after(() => { globalThis.fetch = realFetch; delete globalThis.self; });
