#!/usr/bin/env node
/** Makes the small files a phone downloads from the readable modules in assets/ and prices/. The modules stay the source: edit them, then run this again.
 *
 *   node tools/bundle.mjs --esbuild <folder of node_modules that has esbuild>     write assets/b-<id>/ and point index.html, how/, demo/ and sw.js at it
 *   --drop-old removes every earlier b- folder; without it they stay. A release keeps the folder of the release before it: a tab still open asks for its screens there.
 *   --sizes also lists what core.js consists of
 *   node tools/bundle.mjs --sources                                                 list the modules it is made of (no esbuild needed)
 *   node tools/bundle.mjs --check                                                   fail when a source changed after the last run (no esbuild needed)
 *
 * What it writes (<id> is a checksum of every source file, so a changed file always gets a new address):
 *   core.js      everything the first screen needs, in one file (was 24 modules and 3 round trips)
 *   fs-*.js      one file per screen, c-*.js what several screens share; a screen's shared files are asked for together with it
 *   l-<lang>.js  the sentences the new screens use, for ONE language; r-<lang>.js the sentences only the older report, compare and method pages use
 *   fs-<gen>.css the stylesheet without comments and spaces
 *   fs-codes-worker.js, swaps-work-v108.mjs, fs-find-worker.js   the background workers, each in one file
 * One copy of every module: a screen that needs something from core.js imports it from there, so settings, language and saved foods are never held twice.
 * The older report's price scripts are part of the same set for the same reason. /prices/ and /challenge/ keep loading the source modules. */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), slash = p => p.split(path.sep).join('/'), rel = p => slash(path.relative(ROOT, p));
const GEN = Number(fs.readdirSync(path.join(ROOT, 'assets')).map(f => f.match(/^fs-app-v(\d+)\.js$/)?.[1]).filter(Boolean).sort((a, b) => b - a)[0]), g = f => `assets/${f.replace('@', 'v' + GEN)}`;
const APP = g('fs-app-@.js'), CSS = g('fs-@.css'), CSS_LATER = [g('fs-confirm-@.css')] /* asked for by a screen, not by the page */, DICT = { el: g('chunk-BQKWV521-@.js'), fr: g('i18n-fr-@.js'), de: g('i18n-de-@.js'), es: g('i18n-es-@.js'), it: g('i18n-it-@.js') }, WORDS = g('fs-words-@.mjs'), COL = ['fr', 'de', 'es', 'it'];
const OLD_JS = ['prices/native-v83.js', 'prices/reader-v85.js', 'prices/swaps-ui-v88.js', 'prices/fill-v89.js', 'prices/list-prices-v90.js'], OLD_PAGES = [g('fs-report-@.js'), g('chunk-AMKGV521-@.js'), g('chunk-FKD7WWRO-@.js'), g('fs-lab-@.mjs')];
const WORKERS = { 'fs-codes-worker.js': g('fs-codes-worker-@.js'), 'swaps-work-v108.mjs': 'prices/swaps-work-v108.mjs', 'fs-find-worker.js': g('fs-find-worker-@.mjs') };

/* the module graph, from the import lines */
const deps = new Map();
function importsOf(f) { if (deps.has(f)) return deps.get(f); const t = read(f), st = new Set(), dy = new Set(), at = x => slash(path.posix.normalize(x.startsWith('/') ? x.slice(1) : path.posix.join(path.posix.dirname(f), x))), ok = x => /^(\.{1,2}|)\/[\w./-]+\.m?js$/.test(x);
  for (const m of t.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w${}\s,*]+?from\s*)?["']([^"'\n]+)["']/g)) if (ok(m[1])) st.add(at(m[1])); for (const m of t.matchAll(/\bimport\(\s*["']([^"'\n]+)["']\s*\)/g)) if (ok(m[1])) dy.add(at(m[1]));
  const o = { st: [...st], dy: [...dy].filter(x => !st.has(x)) }; deps.set(f, o); return o; }
const closure = (start, { dynamic = false, cut = [] } = {}) => { const s = new Set(start), q = [...start]; while (q.length) { const d = importsOf(q.pop()); for (const x of dynamic ? [...d.st, ...d.dy] : d.st) if (!s.has(x) && !cut.includes(x)) { s.add(x); q.push(x); } } return s; };
const dicts = [...Object.values(DICT), WORDS], CORE = closure([APP, g('fs-home-@.js')]), ALL = closure([APP, ...OLD_JS, ...Object.values(WORKERS)], { dynamic: true });
// the worker's answers use sentences too: which ones is part of the checksum (not the worker's code), so a file never changes under the same address
const heard = fs.readdirSync(path.join(ROOT, 'src/worker')).filter(f => f.endsWith('.js')).sort().map(f => read('src/worker/' + f)).join('\n'), holds = (t, k) => t.includes(k) || t.includes(JSON.stringify(k).slice(1, -1)) || t.includes(k.replace(/'/g, "\\'"));
const spoken = [...new Set((await Promise.all([DICT.el, DICT.fr].map(f => import(pathToFileURL(path.join(ROOT, f)).href)))).flatMap(m => Object.keys(m.default)))].filter(k => holds(heard, k));
const sources = [...ALL, CSS, ...CSS_LATER, 'tools/bundle.mjs'].sort(), sum = () => crypto.createHash('sha256').update(sources.map(f => f + '\0' + read(f).replace(/\r\n/g, '\n')).join('\0') + '\0' + spoken.join('\0')).digest('hex').slice(0, 10);
const ID = sum(), DIR = `assets/b-${ID}`, PAGES = ['index.html', 'how/index.html', 'demo/index.html'];

if (process.argv.includes('--sources')) { console.log(JSON.stringify(sources)); process.exit(0); }
if (process.argv.includes('--check')) { const bad = [...PAGES, 'sw.js'].filter(p => !read(p).includes(`/${DIR}/core.js`)); if (bad.length || !fs.existsSync(path.join(ROOT, DIR, 'core.js'))) { console.error(`the bundle is older than its sources (${DIR} expected in ${bad.join(', ') || 'assets/'}): run node tools/bundle.mjs --esbuild <node_modules>`); process.exit(1); } console.log(`OK: ${DIR} belongs to the ${sources.length} source files`); process.exit(0); }

const { build, transform } = createRequire(pathToFileURL(path.resolve(arg('--esbuild') || path.join(ROOT, 'node_modules'), 'x.js')))('esbuild');
const base = f => path.posix.basename(f).replace(/-v\d+(?=\.m?js$)/, '').replace(/\.mjs$/, '.js'), coreList = [...CORE], NS = f => 'm' + coreList.indexOf(f);
const ENTRIES = [...new Set([...ALL].flatMap(f => importsOf(f).dy).concat(OLD_JS))].filter(f => !CORE.has(f) && !dicts.includes(f)); // every module that is loaded on demand
const names = Object.fromEntries(ENTRIES.map(f => [f, base(f)])), outNames = new Set(Object.values(names)); if (outNames.size !== ENTRIES.length) throw new Error('two on-demand modules share a name');
const exportsOf = (await build({ entryPoints: coreList.map(f => path.join(ROOT, f)), bundle: false, write: false, metafile: true, format: 'esm', outdir: path.join(ROOT, 'x'), logLevel: 'silent', absWorkingDir: ROOT })).metafile;
const EXP = Object.fromEntries(Object.values(exportsOf.outputs).filter(o => o.entryPoint).map(o => [slash(o.entryPoint), o.exports]));
const chunksOf = {};
/** import('…') of a dictionary, of a core module, of an on-demand module */
function rewrite(f, text, inCore) {
  const at = x => slash(path.posix.normalize(x.startsWith('/') ? x.slice(1) : path.posix.join(path.posix.dirname(f), x)));
  text = text.replace(/\bimport\(\s*["']([^"'\n]+)["']\s*\)/g, (all, x) => { const t = at(x), l = Object.keys(DICT).find(k => DICT[k] === t); if (l) return `import("./l-${l}.js")`; if (t === WORDS) return `import(new URL("./l-"+lang()+".js",import.meta.url).href)`;
    if (!inCore) return all; if (CORE.has(t)) return `globalThis.__fsLate(${JSON.stringify(NS(t))})`; if (names[t]) return `(globalThis.__fsAsk(${JSON.stringify(names[t])}),import(${JSON.stringify('./' + names[t])}))`; return all; });
  // a screen's import { a as b } from a module that core.js holds becomes import { m7_a as b } from "./core.js"
  if (!inCore) text = text.replace(/\b(import|export)\s*(?:(\{[^}]*\})\s*from\s*)?["'](\.{1,2}\/[^"'\n]+)["']/g, (all, w, list, x) => { const t = at(x); if (!CORE.has(t)) return all; if (!list) return w === 'import' ? '' : all;
    return `${w}{${list.slice(1, -1).split(',').map(p => p.trim()).filter(Boolean).map(p => { const [a, b] = p.split(/\s+as\s+/); if (!EXP[t].includes(a)) throw new Error(`${f} asks ${t} for ${a}`); return `${NS(t)}_${a} as ${b || a}`; }).join(',')}}from"./core.js"`; });
  if (f === APP) for (const h of OLD_JS) text = text.replace(`'/${h}'`, `new URL('./${base(h)}',import.meta.url).href`);
  for (const c of CSS_LATER) text = text.replaceAll(`'/${c}'`, `new URL('./${path.posix.basename(c)}',import.meta.url).href`);
  for (const [out, w] of Object.entries(WORKERS)) text = text.replace(`new Worker('/${w}'`, `new Worker(new URL('./${out}', import.meta.url)`);
  return text;
}
const plugin = inCore => ({ name: 'foodscan', setup(b) {
  b.onResolve({ filter: /^\.\/(?:[lr]-[a-z]{2}\.js|core\.js)$/ }, a => ({ path: a.path, external: true }));
  b.onResolve({ filter: /^\.{1,2}\// }, a => { if (inCore) return outNames.has(a.path.slice(2)) ? { path: a.path, external: true } : undefined; const t = rel(path.resolve(a.resolveDir, a.path)); return CORE.has(t) ? { path: t, namespace: 'core', sideEffects: false } : undefined; });
  b.onLoad({ filter: /.*/, namespace: 'core' }, a => ({ contents: EXP[a.path].map(x => `export { ${NS(a.path)}_${x} as ${x} } from "./core.js";`).join('\n') || 'export {};', resolveDir: ROOT }));
  b.onLoad({ filter: /\.m?js$/, namespace: 'file' }, a => ({ contents: rewrite(rel(a.path), fs.readFileSync(a.path, 'utf8'), inCore), loader: 'js', resolveDir: path.dirname(a.path) }));
} });
const OPT = { bundle: true, format: 'esm', minify: true, target: 'es2022', charset: 'utf8', legalComments: 'none', write: false, metafile: true, logLevel: 'warning', logOverride: { 'ignored-bare-import': 'silent' }, absWorkingDir: ROOT, outdir: 'out' };
const files = new Map(), put = r => { for (const o of r.outputFiles) files.set(path.basename(o.path), Buffer.from(o.contents)); return r; };

// 1. the screens (and the older pages), without anything that core.js holds
const routes = put(await build({ ...OPT, entryPoints: ENTRIES.map(f => ({ in: path.join(ROOT, f), out: names[f].replace(/\.js$/, '') })), splitting: true, chunkNames: 'c-[hash]', plugins: [plugin(false)] }));
const outs = Object.fromEntries(Object.entries(routes.metafile.outputs).map(([k, v]) => [path.basename(k), v]));
for (const n of outNames) { const seen = new Set(), q = [n]; while (q.length) for (const i of outs[q.pop()].imports) { const b = path.basename(i.path); if (i.kind === 'import-statement' && !i.external && !seen.has(b)) { seen.add(b); q.push(b); } } if (seen.size) chunksOf[n] = [...seen]; }
// 2. core.js, which hands out exactly the names the screens ask for
const used = new Set([...files.values()].flatMap(b => [...b.toString('utf8').matchAll(/\b(m\d+)_([\w$]+)/g)].filter(m => EXP[coreList[m[1].slice(1)]]?.includes(m[2])).map(m => m[0])));
const late = [...new Set([...CORE].flatMap(f => importsOf(f).dy.filter(x => CORE.has(x))))];
const head = `const ns={},need=${JSON.stringify(chunksOf)},asked=new Set;
globalThis.__fsLate=k=>Promise.resolve().then(()=>ns[k]);
globalThis.__fsAsk=n=>{if(typeof document>"u"||asked.has(n))return;asked.add(n);for(const f of[n,...(need[n]||[])]){const l=document.createElement("link");l.rel="modulepreload";l.href=new URL("./"+f,import.meta.url).href;document.head.append(l)}};
export const give=(k,v)=>{ns[k]=v};`;
const entry = [`import { give } from "fs-head";`, `import "./${APP}";`, ...late.map(f => `import * as ${NS(f)}ns from "./${f}";`), ...late.map(f => `give(${JSON.stringify(NS(f))},${NS(f)}ns);`), ...[...used].map(n => { const [, k, x] = n.match(/^m(\d+)_(.*)$/); return `export { ${x} as ${n} } from "./${coreList[k]}";`; })].join('\n');
{ const r = await build({ ...OPT, stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'core.js' }, plugins: [{ name: 'head', setup(b) { b.onResolve({ filter: /^fs-head$/ }, () => ({ path: 'fs-head', namespace: 'head' })); b.onLoad({ filter: /.*/, namespace: 'head' }, () => ({ contents: head })); } }, plugin(true)] }); files.set('core.js', Buffer.from(r.outputFiles[0].contents)); if (process.argv.includes('--sizes')) for (const [f, x] of Object.entries(Object.values(r.metafile.outputs)[0].inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput)) console.log(String(x.bytesInOutput).padStart(8), f); }
// 3. the workers
for (const [out, f] of Object.entries(WORKERS)) files.set(out, Buffer.from((await build({ ...OPT, entryPoints: [path.join(ROOT, f)] })).outputFiles[0].contents));
// 4. sentences: the new screens' own ones first (every key that stands in the text of their modules, or in the worker's answers), the rest for the older pages
const mine = [...closure([APP], { dynamic: true, cut: [...OLD_PAGES, ...dicts] })].map(read).join('\n') + heard;
const inText = k => holds(mine, k);
const W = (await import(pathToFileURL(path.join(ROOT, WORDS)).href)).WORDS, sizes = {}, small = async code => Buffer.from((await transform(code, { minify: true, charset: 'utf8', format: 'esm', target: 'es2022' })).code);
for (const [l, f] of Object.entries(DICT)) {
  const all = (await import(pathToFileURL(path.join(ROOT, f)).href)).default, first = {}, rest = {}; for (const [k, v] of Object.entries(all)) (inText(k) ? first : rest)[k] = v; sizes[l] = [Object.keys(first).length, Object.keys(rest).length];
  const c = COL.indexOf(l), words = c < 0 ? null : Object.fromEntries(Object.entries(W).filter(([, v]) => v[c]).map(([k, v]) => [k, v[c]]));
  /* __fsWords(): adds the older pages' sentences to the same dictionary; if one of them was already asked for and missing, the screen is painted once more */
  files.set(`l-${l}.js`, await small(`const d=${JSON.stringify(first)};let p;globalThis.__fsWords=()=>p||(p=import("./r-${l}.js").then(m=>{let a=false;const x=globalThis.__fsMissing;for(const k in m.default){if(!(k in d))d[k]=m.default[k];if(x&&x.delete(k))a=true}if(a)dispatchEvent(new Event("fs:language"))},()=>{p=null}));export default d;${words ? `export const WORDS=${JSON.stringify(words)};` : ''}`));
  files.set(`r-${l}.js`, await small(`export default ${JSON.stringify(rest)}`));
}
// 5. the stylesheets
for (const c of [CSS, ...CSS_LATER]) files.set(path.posix.basename(c), Buffer.from((await transform(read(c), { loader: 'css', minify: true, charset: 'utf8', target: 'esnext' })).code));

for (const d of fs.readdirSync(path.join(ROOT, 'assets')).filter(d => /^b-[0-9a-f]{10}$/.test(d) && (d === `b-${ID}` || process.argv.includes('--drop-old')))) fs.rmSync(path.join(ROOT, 'assets', d), { recursive: true });
fs.mkdirSync(path.join(ROOT, DIR), { recursive: true }); for (const [n, b] of files) fs.writeFileSync(path.join(ROOT, DIR, n), b);

/* pages: one stylesheet, one module; the worker turns the fs-lang note into a preload of the visitor's language */
for (const p of PAGES) { const h = read(p).replace(/<link rel="modulepreload"[^>]*>\s*/g, '').replace(/<!--fs-lang[^>]*-->\s*/g, '').replace(/<link rel="stylesheet" href="\/assets\/(?:b-\w+\/)?fs-v\d+\.css">\s*/, () => `<link rel="stylesheet" href="/${DIR}/${path.posix.basename(CSS)}">\n<link rel="modulepreload" href="/${DIR}/core.js"><!--fs-lang /${DIR}/l-*.js-->\n`).replace(/<script type="module" src="\/assets\/[^"]+"><\/script>/, () => `<script type="module" src="/${DIR}/core.js"></script>`); fs.writeFileSync(path.join(ROOT, p), h); }
/* offline copy: lean startup + offline-reading precache (core shell, main screens and their direct static chunks).
 * Auxiliary pages (/prices/, /challenge/, /how/, /demo/), pack galleries, OCR and older report scripts are cached on demand when used. */
{
  let sw = read('sw.js');
  const m = sw.match(/const PRECACHE = (\[.*?\]);/s);
  const SHELL = ['/', '/market-hint-v71.js', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/assets/market-v1/mark.svg', '/assets/commissioner-v1/commissioner-latin.woff2', '/assets/commissioner-v1/commissioner-greek.woff2'];
  const OFFLINE_SCREENS = ['core.js', path.posix.basename(CSS), 'fs-product.js', 'fs-list.js', 'fs-day.js', 'fs-me.js', 'fs-scan.js', 'fs-search.js'];
  const coreSet = new Set(OFFLINE_SCREENS.filter(n => files.has(n)));
  for (const n of [...coreSet]) for (const dep of chunksOf[n] || []) if (files.has(dep)) coreSet.add(dep);
  const b = [...coreSet].sort().map(n => `/${DIR}/${n}`);
  sw = sw.replace(m[0], () => `const PRECACHE = [${[...SHELL, ...b].map(f => `'${f}'`).join(', ')}];`).replace(/const WORDS_AT = '[^']*';/, () => `const WORDS_AT = '/${DIR}/';`);
  fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
}
let raw = 0; for (const b of files.values()) raw += b.length;
console.log(`${DIR}: ${files.size} files, ${raw} bytes, core.js ${files.get('core.js').length}; sentences first/later ${Object.entries(sizes).map(([l, s]) => l + ' ' + s.join('/')).join(', ')}`);
