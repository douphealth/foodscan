#!/usr/bin/env node
/** 109.0.2: how many answers over the Greek catalogue go from "nothing found" (109.0.1, assets v115) to "not known" (v116), per setting, with examples and the reason.
 *   node tools/none-to-unknown.mjs            counts and ten examples a setting, spread evenly over the changed foods
 *   node tools/none-to-unknown.mjs languages  the same counts in all six languages (the answer must not depend on the language of the app) */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Every food of the bundled catalogue, as the app reads it. */
export async function all(root = HERE) {
  const { parseProduct } = await import(pathToFileURL(path.join(root, 'assets/domain-v116.mjs')).href), d = fs.readdirSync(path.join(root, 'assets')).filter(f => /^greece-r\d+$/.test(f)).sort().at(-1), out = [];
  for (const f of fs.readdirSync(path.join(root, 'assets', d)).filter(f => f.startsWith('part-'))) for (const r of JSON.parse(fs.readFileSync(path.join(root, 'assets', d, f), 'utf8')).products) { const p = parseProduct({ status: 1, code: r.code, product: r }, r.code); if (p) out.push(p); }
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const at = f => import(pathToFileURL(path.join(HERE, 'assets', f)).href), old = await at('chunk-TTXUOT36-v115.js'), now = await at('chunk-TTXUOT36-v116.js'), L = await at('chunk-6K6QREZY-v116.js');
  const src = fs.readFileSync(path.join(HERE, 'assets/fs-read-v116.mjs'), 'utf8'), S = await import('data:text/javascript;base64,' + Buffer.from(src + '\nexport { MORE, flat, BREADY, diet, MEAT };').toString('base64'));
  const foods = await all(), RULES = [...now.g.map(o => [o.key, { avoids: [o.key], diet: 'none', country: 'greece' }]), ['vegetarian', { avoids: [], diet: 'vegetarian', country: 'greece' }], ['vegan', { avoids: [], diet: 'vegan', country: 'greece' }]];
  const why = (p, k) => { if (!['vegetarian', 'vegan'].includes(k) && !S.readable(p.ingredients)) return ['language', p.ingredients.slice(0, 80)]; const t = S.flat(p.ingredients), res = k in S.MORE ? [S.MORE[k]] : S.diet; for (const re of res) { const m = re.exec(t); if (m) return ['word', t.slice(Math.max(0, m.index - 35), m.index) + '[' + m[0] + ']' + t.slice(m.index + m[0].length, m.index + m[0].length + 30)]; } const c = p.categories.find(c => S.BREADY.test(String(c?.id || c))); return c ? ['category', String(c?.id || c) + ' | ' + p.ingredients.slice(0, 70)] : ['label', p.ingredients.slice(0, 80)]; };
  const run = () => RULES.map(([k, r]) => { let clear = 0, other = 0; const moved = []; for (const p of foods) { const a = old.o(p, r).status, b = now.o(p, r).status; if (a === 'clear') clear++; if (a !== b) a === 'clear' && b === 'unconfirmed' ? moved.push(p) : other++; } return { k, clear, moved, other }; });
  if (process.argv[2] === 'languages') { for (const l of ['el', 'en', 'fr', 'de', 'es', 'it']) { await L.f(l); console.log(l, run().map(x => `${x.k} ${x.moved.length}`).join(', ')); } process.exit(0); }
  console.log(`${foods.length} foods`);
  for (const { k, clear, moved, other } of run()) { const w = moved.map(p => [p, why(p, k)]), n = {}; for (const [, [c]] of w) n[c] = (n[c] || 0) + 1; console.log(`\n${k}: nothing found ${clear} -> ${clear - moved.length}; now not known ${moved.length} ${JSON.stringify(n)}; any other change ${other}`);
    const step = Math.max(1, w.length / 10); for (let i = 0; i < Math.min(10, w.length); i++) { const [p, [c, t]] = w[Math.floor(i * step)]; console.log(`  ${p.barcode} ${p.name.slice(0, 32)} | ${c}: ${t.replace(/\s+/g, ' ')}`); } }
}
