#!/usr/bin/env node
/** The small files of a country (better choices, best of a kind, search) from the daily export of Open Food Facts (ODbL). Nothing is asked of their API.
 *
 *   curl -L -o off.csv.gz https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz       about 1.6 GB
 *   node tools/build-choices.mjs --extract off.csv.gz --rows rows.jsonl                    one pass, about 4 minutes; a slim copy of every food with a letter or a look-up
 *   node tools/build-choices.mjs --rows rows.jsonl --exported 2026-12-28 --market netherlands,belgium [--out assets]
 *   node tools/build-choices.mjs --rows rows.jsonl --exported 2026-12-28 --market france --out <empty folder> --compare       against the files in assets/
 *
 * It writes assets/choices-<REVISION>/<country>/<kind>.json + index.json and assets/search-<REVISION>/<country>.json, and prints the floor for assets/fs-lands-v119.mjs.
 * Browsers keep /assets/* for a year: files that were already published are never written over (--force does, for a folder that was not). A new harvest of the same country needs a new
 * REVISION in choices-v119.mjs, for all countries together. A country without a line in fs-lands gets one first (its barcodes); the floor is put there after the first run. */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import readline from 'node:readline'; import { fileURLToPath } from 'node:url';
import { packAll, homeOf, REVISION } from '../assets/choices-v119.mjs'; import { packSearch } from '../assets/search-light-v119.mjs'; import { LANDS } from '../assets/fs-lands-v119.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = n => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : ''; }, flag = n => process.argv.includes('--' + n);
const NUT = ['energy-kj', 'energy-kcal', 'fat', 'saturated-fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt'];
const COLS = ['code', 'product_name', 'brands', 'quantity', 'nutriscore_grade', 'nutriscore_score', 'nova_group', 'categories_tags', 'labels_tags', 'countries_tags', 'image_small_url', 'image_url', 'unique_scans_n', 'completeness', 'last_modified_t', ...NUT.map(n => n + '_100g')];

async function extract(from, to) {
  const gz = fs.createReadStream(from, { highWaterMark: 1 << 22 }).pipe(zlib.createGunzip({ chunkSize: 1 << 22 })), out = fs.createWriteStream(to, { highWaterMark: 1 << 22 }); let head = null, rest = Buffer.alloc(0), n = 0, kept = 0;
  for await (const chunk of gz) {
    const buf = rest.length ? Buffer.concat([rest, chunk]) : chunk, end = buf.lastIndexOf(10); if (end < 0) { rest = buf; continue; } rest = buf.subarray(end + 1); let text = '';
    for (const line of buf.toString('utf8', 0, end).split('\n')) {
      const c = line.split('\t'); if (!head) { head = COLS.map(k => c.indexOf(k)); const no = COLS.filter((_, i) => head[i] < 0); if (no.length) throw new Error('the export has no column ' + no.join(', ')); continue; }
      n++; const v = head.map(i => c[i] || ''); if (v[9] && v[1] && (/^[a-e]$/.test(v[4]) || v[12])) { text += JSON.stringify(v) + '\n'; kept++; }
    }
    if (text && !out.write(text)) await new Promise(r => out.once('drain', r));
  }
  out.end(); await new Promise((ok, no) => { out.once('finish', ok); out.once('error', no); }); console.log(`${n} foods read, ${kept} kept in ${to}`);
}

const num = v => (v === '' || !Number.isFinite(Number(v)) ? null : Number(v)), tags = v => (v ? v.split(',') : []);
/** one line of the slim copy as an Open Food Facts record */
export function record(v) {
  const n = {}; NUT.forEach((k, i) => { const x = num(v[15 + i]); if (x !== null) n[k + '_100g'] = x; });
  return { code: v[0], product_name: v[1], brands: v[2], quantity: v[3], nutriscore_grade: v[4], nutriscore_score: num(v[5]), nova_group: num(v[6]) || 0, categories_tags: tags(v[7]), labels_tags: tags(v[8]), countries_tags: tags(v[9]), image_front_small_url: v[10], unique_scans_n: num(v[12]) || 0, nutriments: n };
}

async function main() {
  if (arg('extract')) return extract(arg('extract'), arg('rows'));
  const markets = arg('market').split(',').filter(Boolean), exportedAt = arg('exported'), out = path.resolve(arg('out') || path.join(ROOT, 'assets'));
  if (!arg('rows') || !markets.length || !/^\d{4}-\d\d-\d\d$/.test(exportedAt)) { console.error('usage: see the top of tools/build-choices.mjs'); process.exit(2); }
  for (const m of markets) if (!LANDS[m]) throw new Error(`${m} has no line in assets/fs-lands-v119.mjs`);
  const by = new Map(markets.map(m => [m, []])), want = markets.map(m => ['en:' + m, m]);
  for await (const line of readline.createInterface({ input: fs.createReadStream(arg('rows'), { highWaterMark: 1 << 22 }), crlfDelay: Infinity })) {
    let r = null; for (const [t, m] of want) if (line.includes(t)) { r ||= record(JSON.parse(line)); if (r.countries_tags.includes(t)) by.get(m).push(r); }
  }
  for (const m of markets) {
    const list = by.get(m), dir = path.join(out, 'choices-' + REVISION, m), file = path.join(out, 'search-' + REVISION, m + '.json'); if (fs.existsSync(dir) && !flag('force')) throw new Error(`${dir} is there already: browsers keep it for a year (see the top of this file)`);
    const p = packAll(list, { market: m, exportedAt }), s = packSearch(list, { market: m, exportedAt }), known = []; let bytes = 0, photos = 0; const write = (f, j) => { const t = JSON.stringify(j); bytes += t.length; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
    for (const [g, f] of Object.entries(p.files)) { write(path.join(dir, g + '.json'), f); for (const r of f.rows) { known.push(r[16] * (1 + 4 * homeOf(r[0], m))); if (r[15]) photos++; } } write(path.join(dir, 'index.json'), p.index); write(file, s); known.sort((a, b) => a - b);
    const floor = Math.max(10, Math.round((known[known.length >> 1] || 0) / 5) * 5); console.log(`${m}: ${list.length} foods, ${p.taken} to choose from in ${Object.values(p.index.groups).filter(n => n > 2).length} kinds, ${s.rows.length} to search, photos ${Math.round(photos / p.taken * 100)}%, ${Math.round(bytes / 1024)} KB, floor ${floor}`);
    if (flag('compare')) {
      const old = path.join(ROOT, 'assets/choices-' + REVISION, m), rows = d => new Map(fs.readdirSync(d).filter(f => f !== 'index.json').flatMap(f => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).rows.map(r => [r[0], [f, r]]))), a = rows(old), b = rows(dir), both = [...a.keys()].filter(k => b.has(k)), same = f => both.filter(k => f(a.get(k), b.get(k))).length;
      console.log(`  published ${a.size}, new ${b.size}, in both ${both.length}; same kind ${same((x, y) => x[0] === y[0])}, same letter ${same((x, y) => x[1][3] === y[1][3])}, same numbers ${same((x, y) => x[1].slice(6, 14).join() === y[1].slice(6, 14).join())}, same photo ${same((x, y) => x[1][15] === y[1][15])}`);
    }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
