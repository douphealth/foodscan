#!/usr/bin/env node
/** The test suite in parts, so that each stays under about a minute on a busy machine.
 *   node tools/qa-parts.mjs            all parts, one after another
 *   node tools/qa-parts.mjs 2          only part 2
 *   node tools/qa-parts.mjs list       what is in each part
 * Files are dealt out by size of the work they do (measured), largest first. */
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PARTS = 10;
const HEAVY = ['quick-grade', 'similar', 'webprices.', 'webprices109', 'label-reader', 'audit103', 'worldwide', 'location102', 'v101', 'swaps', 'nutriscore-audit', 'daily-index', 'bars', 'source', 'must110', 'audit1061', 'core.', 'daily110', 'fill'];
const weight = f => { const i = HEAVY.findIndex(h => f.startsWith(h)); return i < 0 ? 1 : 5; };
const files = fs.readdirSync(path.join(ROOT, 'qa')).filter(f => f.endsWith('.test.mjs')).sort((a, b) => weight(b) - weight(a) || a.localeCompare(b));
const parts = Array.from({ length: PARTS }, () => ({ w: 0, files: [] }));
for (const f of files) { const p = parts.reduce((a, b) => (b.w < a.w ? b : a)); p.files.push('qa/' + f); p.w += weight(f); }
const arg = process.argv[2];
if (arg === 'list') { parts.forEach((p, i) => console.log(i + 1, p.files.map(f => f.slice(3, -9)).join(' '))); process.exit(0); }
let bad = 0, pass = 0, fail = 0;
for (const [i, p] of parts.entries()) {
  if (arg && Number(arg) !== i + 1) continue;
  const t0 = Date.now(), r = spawnSync(process.execPath, ['--test', '--test-concurrency=2', '--test-reporter=tap', ...p.files], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64e6 }), out = r.stdout || '';
  const n = k => Number((out.match(new RegExp(`^# ${k} (\\d+)`, 'm')) || [])[1] || 0); pass += n('pass'); fail += n('fail');
  console.log(`part ${i + 1}: ${n('pass')} passed, ${n('fail')} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (r.status) { bad = 1; const l = out.split('\n'); l.forEach((x, k) => { if (/^\s*not ok/.test(x) && !/\.test\.mjs/.test(x)) console.log(l.slice(k, k + 16).join('\n')); }); if (r.stderr) console.log(r.stderr.slice(0, 1500)); }
}
console.log(`total: ${pass} passed, ${fail} failed`); process.exit(bad);
