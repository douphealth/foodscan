/* 111 comes after 110: its files have their own names (v119); 110's (v117) and 109.0.2's (v116) stay as they were for open tabs, and what 109.0.2 repaired is here too. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, makeEnv, withNetwork, json, read, inBundle } from './helpers.mjs';
const A = fs.readdirSync(path.join(ROOT, 'assets')), of = g => A.filter(f => f.includes(g));
test('three generations side by side: v117 and v116 are complete and closed, nothing of 111 points to them', async () => {
  const kept = of('v116').filter(f => f !== 'gr-link-v116').length; assert.equal(kept, 70); assert.equal(of('v117').length, 86); assert.ok(of('v119').length >= 86);
  for (const f of [...of('v116'), ...of('v117')].filter(f => /js$/.test(f))) { const t = read('assets/' + f); assert.doesNotMatch(t, /v119/, f); for (const m of t.matchAll(/(?:from\s*|import\(?\s*)["']\.\/([^"']+)["']/g)) assert.ok(A.includes(m[1]), f + ' -> ' + m[1]); }
  for (const f of of('v119').filter(f => /js$/.test(f))) { const t = read('assets/' + f); assert.doesNotMatch(t, /-v11[567](?!\d)/, f); for (const m of t.matchAll(/(?:from\s*|import\(?\s*)["']\.\/([^"']+)["']/g)) assert.ok(A.includes(m[1]), f + ' -> ' + m[1]); }
  for (const f of ['index.html', 'how/index.html', 'demo/index.html', 'daily-v98.js', 'fridge-core.mjs', 'swap-impact-ui-v1.mjs', ...fs.readdirSync(path.join(ROOT, 'prices')).filter(f => /\.(m?js|html)$/.test(f)).map(f => 'prices/' + f)]) assert.doesNotMatch(read(f), /-v11[567]\./, f);
  const sw = read('sw.js'); assert.doesNotMatch(sw.split('const PRECACHE')[1], /v11[567]/); for (const f of ['fs-read-v119.mjs', 'fs-must-v119.mjs', 'fs-answer-v119.js']) assert.ok(sw.includes('/assets/' + f) || await inBundle('assets/' + f), f); assert.match(read('assets/fs-app-v116.js'), /109\.0\.2/); assert.match(read('assets/fs-app-v117.js'), /110\.0\.0/); assert.ok(A.includes('search-index-v117.json'));
});
test('the server page and the report say "not known" for a list that cannot be read; the server runs the same text as the app', async () => {
  assert.ok(read('src/domain/second-look.js').replace(/\r\n/g, '\n').includes(read('assets/fs-read-v119.mjs').replace(/\r\n/g, '\n').replace(/^export /gm, '').replace(/^import .*\n/gm, '')));
  const w = (await import(pathToFileURL(path.join(ROOT, '_worker.js')).href + '?after10902')).default, code = '4000000000013';
  const page = text => withNetwork([[/^https:\/\/world\.openfoodfacts\.org\//, async () => json({ status: 1, code, product: { code, product_name: 'Test', brands: 'Test', lang: 'hu', ingredients_text: text, countries_tags: ['en:greece'], categories_tags: ['en:sauces'], nutriments: { 'energy-kcal_100g': 350, sugars_100g: 3, salt_100g: 0.1 } } })], [/./, async () => new Response('no', { status: 404 })]], async () => (await w.fetch(new Request(`https://food-scan.test/p/${code}?t=${encodeURIComponent(text)}`), makeEnv(), { waitUntil() {} })).text());
  const hu = await page('cukor, búzaliszt, só'); assert.match(hu, /Found in the ingredient text but not listed: [^<]*[Gg]luten/, '114: Hungarian is read');
  const a = await page('sheqer, miell gruri, kripë'); assert.match(a, /allergens are not known\. Always read the pack/); assert.doesNotMatch(a, /None listed and none found/);
  assert.match(read('assets/chunk-I3TRV521-v119.js'), /n && !s\.unknown && !open \?/);
});
