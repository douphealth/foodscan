#!/usr/bin/env node
/** How well assets/fs-tongues-v119.mjs finds the allergens that the source itself declares, language by language, on every food of the daily export with such an ingredient list.
 *   node tools/tongues-check.mjs --extract off.csv.gz --rows eu.jsonl        once, about 2 minutes (the export: see tools/build-choices.mjs)
 *   node tools/tongues-check.mjs --rows eu.jsonl [--show pl:milk]            the table, or 25 foods whose declared allergen was not found in the text
 * A miss is not a danger by itself: a declared allergen is always shown. It tells how often a food whose source forgot to declare it would be read as "does not list it". */
import fs from 'node:fs'; import zlib from 'node:zlib'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { tonguesOf, named, flourOpen } from '../assets/fs-tongues-v119.mjs';
const arg = n => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : ''; };
const COLS = ['code', 'product_name', 'brands', 'quantity', 'categories_tags', 'labels_tags', 'countries_tags', 'ingredients_text', 'ingredients_tags', 'ingredients_analysis_tags', 'allergens', 'traces_tags', 'additives_tags'];
const EUROPE = new Set('greece cyprus germany austria switzerland france belgium luxembourg netherlands spain portugal italy malta ireland united-kingdom poland czech-republic slovakia hungary romania bulgaria croatia slovenia serbia bosnia-and-herzegovina north-macedonia montenegro albania lithuania latvia estonia sweden norway denmark finland iceland turkey ukraine moldova'.split(' ').map(x => 'en:' + x)), BIG = /^en:(?:france|germany|spain|italy|united-kingdom|switzerland|belgium)$/;
async function extract(from, to) {
  const gz = fs.createReadStream(from, { highWaterMark: 1 << 22 }).pipe(zlib.createGunzip({ chunkSize: 1 << 22 })), out = fs.createWriteStream(to); let head = null, rest = Buffer.alloc(0), kept = 0;
  for await (const ch of gz) { const b = rest.length ? Buffer.concat([rest, ch]) : ch, e = b.lastIndexOf(10); if (e < 0) { rest = b; continue; } rest = b.subarray(e + 1); let t = '';
    for (const line of b.toString('utf8', 0, e).split('\n')) { const c = line.split('\t'); if (!head) { head = COLS.map(k => c.indexOf(k)); continue; } const at = (c[head[6]] || '').split(',').filter(x => EUROPE.has(x)); if (!at.length || (c[head[7]] || '').length < 12 || (at.every(x => BIG.test(x)) && Number(c[0].slice(-3)) % 33)) continue; t += JSON.stringify(head.map(i => c[i] || '')) + '\n'; kept++; }
    if (t && !out.write(t)) await new Promise(r => out.once('drain', r)); }
  out.end(); console.log(`${kept} foods kept in ${to}`);
}
const KEY = { gluten: 'gluten', milk: 'milk', eggs: 'eggs', nuts: 'nuts', peanuts: 'peanuts', soybeans: 'soy', fish: 'fish', crustaceans: 'crustaceans', molluscs: 'molluscs', 'sesame-seeds': 'sesame', celery: 'celery', mustard: 'mustard', lupin: 'lupin', 'sulphur-dioxide-and-sulphites': 'sulphites' }, PARTS = 6;
/** one of six equal pieces of the file, each in its own thread */
function count({ rows, part, show }) {
  const fd = fs.openSync(rows, 'r'), all = fs.fstatSync(fd).size, from = Math.floor(all * part / PARTS), to = Math.floor(all * (part + 1) / PARTS), more = Math.min(all, to + 200000), buf = Buffer.alloc(more - from); fs.readSync(fd, buf, 0, buf.length, from);
  const first = part ? buf.indexOf(10) + 1 : 0, end = part === PARTS - 1 ? buf.length : buf.indexOf(10, to - from) + 1, r = { n: 0, size: {}, tab: {}, extra: {}, show: [] };
  for (const line of buf.toString('utf8', first, end).split('\n')) {
    if (!line) continue; const v = JSON.parse(line), text = v[7], ids = tonguesOf(text); r.n++; if (!ids.length) { r.size.none = (r.size.none || 0) + 1; if (show[0] === 'none' && v[6].includes(show[1])) r.show.push(v[0] + ' | ' + text.slice(0, 220)); continue; }
    const got = named(text, ids), id = ids.length > 1 ? 'several' : ids[0], said = new Set(v[10].split(',').map(x => KEY[x.trim().replace(/^en:/, '')]).filter(Boolean)); r.size[id] = (r.size[id] || 0) + 1; const tab = r.tab[id] ||= {}, extra = r.extra[id] ||= {};
    for (const k of said) { const c = tab[k] ||= [0, 0]; c[0]++; if (got.has(k) || (k === 'gluten' && flourOpen(text, ids))) c[1]++; else if (show[0] === id && show[1] === k) r.show.push(v[0] + ' | ' + text.slice(0, 420)); }
    for (const [en, k] of Object.entries(KEY)) if (got.has(k) && !said.has(k) && !v[11].includes(en)) { extra[k] = (extra[k] || 0) + 1; if (show[0] === id && show[1] === '+' + k) r.show.push(v[0] + ' | ' + text.slice(0, 420)); }
  }
  return r;
}
if (!isMainThread) parentPort.postMessage(count(workerData));
else if (arg('extract')) await extract(arg('extract'), arg('rows'));
else {
  const show = arg('show').split(':'), all = await Promise.all(Array.from({ length: PARTS }, (_, part) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { rows: arg('rows'), part, show } }).once('message', ok).once('error', no))));
  const sum = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = Array.isArray(v) ? [(a[k]?.[0] || 0) + v[0], (a[k]?.[1] || 0) + v[1]] : typeof v === 'object' ? sum(a[k] || {}, v) : (a[k] || 0) + v; return a; }, { show: lines, ...r } = all.reduce((a, b) => ({ ...sum(a, { n: b.n, size: b.size, tab: b.tab, extra: b.extra }), show: [...(a.show || []), ...b.show] }), {});
  if (show[1]) { const step = Math.max(1, Math.floor(lines.length / 25)); console.log(lines.length, 'in all'); lines.filter((_, i) => i % step === 0).slice(0, 25).forEach(l => console.log(l)); }
  else { console.log(r.n, 'lists;', JSON.stringify(r.size)); console.log('found again, of those declared (+ found and not declared)'); for (const id of Object.keys(r.tab).sort()) console.log(id.padEnd(8), Object.values(KEY).map(k => { const c = r.tab[id][k]; return c ? `${k} ${(c[1] / c[0] * 100).toFixed(1)}% of ${c[0]} (+${r.extra[id]?.[k] || 0})` : ''; }).filter(Boolean).join(' · ')); }
}
