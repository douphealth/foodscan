#!/usr/bin/env node
/** The name linker is ONE piece of code with two users: the daily job (price-refresh/refresh/src/matcher.mjs + namelink.mjs) and the site's server, which
 *  matches a barcode it has never listed at scan time. This writes src/worker/namelink.js from the two source files, so they can never drift apart.
 *    node tools/namelink-worker.mjs          write it (then: node build.mjs --update-manifest && node build.mjs)
 *    node tools/namelink-worker.mjs --check  fail when it is not what the sources say (qa/prices116.test.mjs runs this) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = 'price-refresh/refresh/src/', OUT = 'src/worker/namelink.js';
export function workerSource(root = ROOT) {
  const plain = f => fs.readFileSync(path.join(root, SRC + f), 'utf8').replace(/\r\n/g, '\n').replace(/^import [^\n]*\n/gm, '').replace(/^export (?=(?:const|function|async) )/gm, '');
  const body = plain('matcher.mjs') + '\n' + plain('namelink.mjs'); if (/^(?:import|export)\b/m.test(body)) throw new Error('namelink: an import or export is left');
  return `\n// price-refresh/refresh/src/namelink.mjs (written by tools/namelink-worker.mjs: do not edit here)\nconst fsNames = /* @__PURE__ */ (() => {\n${body}\nreturn { link, brandsIn, fromRows, firmsOf, nameShard, read, idea };\n})();\n`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const want = workerSource(), file = path.join(ROOT, OUT);
  if (process.argv.includes('--check')) { const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === want; console.log(same ? 'OK: ' + OUT : 'DIFFERENT: run node tools/namelink-worker.mjs'); process.exit(same ? 0 : 1); }
  fs.writeFileSync(file, want); console.log('wrote', OUT, want.length, 'bytes');
}
