#!/usr/bin/env node
/** The test suite in parts of about a minute each, several at the same time.
 *   node tools/qa-parts.mjs            all parts, three at a time
 *   node tools/qa-parts.mjs 2          only part 2
 *   node tools/qa-parts.mjs all 5      all parts, five at a time
 *   node tools/qa-parts.mjs list       what is in each part
 * Files are dealt out by the seconds they take (measured on a busy machine, 24 December 2026), longest first. The two longest go over every food in six languages for every setting; they are split by setting. */
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PARTS = 14;
const SECONDS = { similar: 108, 'must110-both': 94, v101: 84, webclaw: 42, webprices109: 42, fill: 32, swaps: 22, 'quick-grade': 16, 'label-reader': 15, audit103: 14, audit105: 13, daily100: 12, codes110: 10, daily98: 10, release1086: 8, speed111: 8, release1087: 7, better111: 7, webprices: 7, release10901: 6, core: 6, location102: 5, audit109: 5 };
const SPLIT = { must110: [4, 'my own setting', 45], 'must110-home': [4, '', 45] }; // runs, the test that is split, seconds of one run
const units = fs.readdirSync(path.join(ROOT, 'qa')).filter(f => f.endsWith('.test.mjs')).flatMap(f => { const n = f.slice(0, -9), s = SPLIT[n]; return s ? Array.from({ length: s[0] }, (_, i) => ({ f, n: `${n} ${i + 1}/${s[0]}`, w: s[2], shard: `${i + 1}/${s[0]}`, only: i && s[1] })) : [{ f, n, w: SECONDS[n] || 3 }]; }).sort((a, b) => b.w - a.w || a.n.localeCompare(b.n));
const parts = Array.from({ length: PARTS }, () => ({ w: 0, units: [] })); for (const u of units) { const p = parts.reduce((a, b) => (b.w < a.w ? b : a)); p.units.push(u); p.w += u.w; }
const arg = process.argv[2]; if (arg === 'list') { parts.forEach((p, i) => console.log(i + 1, p.w + ' s:', p.units.map(u => u.n).join(', '))); process.exit(0); }
let bad = 0, pass = 0, fail = 0; const T0 = Date.now();
const node = (files, env, only) => new Promise(done => { const c = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...(only ? ['--test-name-pattern=' + only] : []), ...files], { cwd: ROOT, env: { ...process.env, ...env } }); let out = '', err = ''; c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; }); c.on('close', code => done({ code, out, err })); });
async function part(i) {
  const t0 = Date.now(), p = parts[i], plain = p.units.filter(u => !u.shard), runs = [...(plain.length ? [[plain.map(u => 'qa/' + u.f), {}, '']] : []), ...p.units.filter(u => u.shard).map(u => [['qa/' + u.f], { QA_SHARD: u.shard }, u.only])]; let ok = 0, no = 0, text = '';
  for (const r of runs) { const { code, out, err } = await node(...r), n = k => Number((out.match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1] || 0); ok += n('pass'); no += n('fail'); if (code) { bad = 1; const l = out.split('\n'); l.forEach((x, k) => { if (/^\s*not ok/.test(x) && !/\.test\.mjs/.test(x)) text += l.slice(k, k + 16).join('\n') + '\n'; }); text += err.slice(0, 1500); } }
  pass += ok; fail += no; console.log(`part ${i + 1}: ${ok} passed, ${no} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s${text ? '\n' + text : ''}`);
}
const todo = Number(arg) ? [Number(arg) - 1] : parts.map((_, i) => i), jobs = Number(arg) ? 1 : Number(process.argv[3]) || 3;
await Promise.all(Array.from({ length: jobs }, async () => { while (todo.length) await part(todo.shift()); }));
console.log(`total: ${pass} passed, ${fail} failed, ${((Date.now() - T0) / 1000).toFixed(0)} s`); process.exit(bad);
