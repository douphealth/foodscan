/* The daily webclaw job: its price code must load and run on its own, look again at products whose only price is old, and never take a discount for a price. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadRules, pricedFrom, plan } from '../price-refresh/tools/webclaw-prefill.mjs';

const q = { code: '05200000000019', market: 'GR', currencies: ['EUR'], name: 'Ζάχαρη καστανή', brand: 'Demo', quantity: '500 g' };
const page = text => ({ url: 'https://shop.example.gr/p/5200000000019', title: 'Demo ζάχαρη καστανή 500g', site: '', text });

test('the daily job can really search: the answer of the service is read (it failed after every paid search from 108.6 to 113.0.0)', async () => {
  const R = loadRules(), real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); return new Response(JSON.stringify(/search$/.test(String(url)) ? { results: [{ url: 'https://shop.example.gr/p/5200000000019', title: 'Demo 5200000000019' }] } : { markdown: '# Demo ζάχαρη καστανή 500g\n\nBarcode 5200000000019\n\n2,54 €' })); };
  try {
    const pages = await R.fsWebclawSearch({ WEBCLAW_API_KEY: 'k', FS_WEBCLAW_SERIAL: '1' }, q, AbortSignal.timeout(5000));
    assert.equal(calls.length, 2); assert.equal(pages.length, 1);
    assert.equal(R.fsWebFromPage(q, pages[0])?.price, 2.54);
  } finally { globalThis.fetch = real; }
});
test('money off in a product heading is never the price', () => {
  const R = loadRules(), price = t => R.fsWebFromPage(q, page(t))?.price ?? null;
  assert.equal(price('# Demo 500G (-0,30€) ζάχαρη καστανή\n\nBarcode 5200000000019'), null);
  assert.equal(price('# Demo ζάχαρη καστανή 500g -0,30€\n\nBarcode 5200000000019\n\n1,72 €'), 1.72);
  assert.equal(price('# Demo ζάχαρη καστανή 500g\n\nBarcode 5200000000019\n\n- 1,72 €'), 1.72); // a list bullet is not a minus
});
test('a product whose only price is old is searched again, before products no shop is known to sell', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-daily-')), now = Date.parse('2026-12-31T12:00:00Z');
  const put = (s, f, j) => { fs.mkdirSync(path.join(dir, s), { recursive: true }); fs.writeFileSync(path.join(dir, s, f), JSON.stringify(j)); };
  put('bz', '01.json', { products: { '05200000000101': { p: 1.5, d: '2026-11-24' } } });
  put('li', '01.json', { products: { '05200000000201': { p: 1.5, d: '2026-12-30' } } });
  put('pk', '01.json', { source: { snapshot: '2026-12-31' }, products: { '05200000000301': { p: [] } } });
  const known = new Set(), priced = pricedFrom(dir, now, known);
  assert.deepEqual([...priced], ['05200000000201']); assert.equal(known.size, 3);
  const cat = ['5200000000001', '5200000000101', '5200000000201', '5200000000301'].map(code => ({ code, brands: 'x' }));
  assert.deepEqual(plan(cat, priced, new Map(), now, { known }).map(d => d.k), ['05200000000101', '05200000000301', '05200000000001']);
  fs.rmSync(dir, { recursive: true, force: true });
});
