#!/usr/bin/env node
/** Writes the browser's search index (assets/search-index-v118.json) with a "how complete is this record" number for every row.
 * Why: the search ranked matches by how short their text is, so the barest records came first: a search for "γιαούρτι" opened on products called
 * just "Γιαούρτι", with no brand, no photo and no published grade, and the well-documented yogurts sat below them. Relevance still decides first
 * (the name starts with the query, then contains it); among equally relevant rows the complete ones now lead.
 *   row = [barcode, shard file, countries, folded text, q]     q = 4 (a real photo) + 2 (a published Nutri-Score) + 1 (a brand)
 * 108: every column is computed from the catalogue (search.json rows) with the app's own skeleton() fold, so a rebuilt catalogue with new products
 * gets a complete index; on the 30 Oct catalogue this reproduced all 12,137 existing rows exactly.
 * 111: written column by column (pack below, readIndex in market-catalogue). The countries column is gone: every row lists Greece and the search answers
 *   only for Greece; the build stops if a row does not. 1,111 KB became 395 KB (on the wire about 223 KB -> 147 KB) with the same rows, texts and order.
 *   node tools/build-search-index.mjs            writes the file
 *   node tools/build-search-index.mjs --check    fails when the file on disk differs from what would be written */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skeleton } from '../assets/market-catalogue-v119.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), assets = path.join(here, '../assets'), dir = path.join(assets, 'greece-r20261208');
export const FILE = path.join(assets, 'search-index-v118.json');
export const qOf = (rec, extraPhoto) => (rec?.image_front_small_url || rec?.image_front_url || extraPhoto ? 4 : 0) + (/^[a-e]$/i.test(String(rec?.nutriscore_grade || '')) ? 2 : 0) + (String(rec?.brands || '').trim() ? 1 : 0);

export function build() {
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const base = JSON.parse(fs.readFileSync(path.join(dir, 'search.json'), 'utf8'));
  const photos = JSON.parse(fs.readFileSync(path.join(assets, `photos-${index.revision}.json`), 'utf8')).photos || {};
  const recs = new Map();
  for (const f of fs.readdirSync(dir).filter(f => f.startsWith('part-')).sort()) for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).products) recs.set(String(r.code), r);
  const rows = base.rows.map(r => { const rec = recs.get(String(r[0])); if (!rec) throw new Error(`row ${r[0]} is not in the catalogue`); return [r[0], r[3], r[4], skeleton(r[1] + ' ' + r[2]), qOf(rec, photos[String(r[0])])]; });
  return { schema: 2, revision: index.revision, rows };
}

/** The compact form of build(): what is on disk. */
export function pack({ revision, rows }) {
  const files = []; let prev = 0;
  const codes = rows.map(r => { if (files.at(-1)?.[0] !== r[1]) files.push([r[1], 0]); files.at(-1)[1]++; if (!r[2].includes('en:greece')) throw new Error(`${r[0]} does not list Greece`); if (/\n/.test(r[3])) throw new Error('line break in ' + r[0]); const n = Number(r[0]), d = (n - prev).toString(36); prev = n; const l = r[0].length; if (![8, 13, 14].includes(l)) throw new Error('length of ' + r[0]); return d + (l === 8 ? '!' : l === 14 ? '~' : ''); });
  return { schema: 3, revision, files, codes: codes.join(','), text: rows.map(r => r[3]).join('\n'), q: rows.map(r => r[4]).join('') };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = build(), text = JSON.stringify(pack(data));
  if (process.argv.includes('--check')) { if (fs.readFileSync(FILE, 'utf8') !== text) { console.error('search-index-v118.json is out of date: run node tools/build-search-index.mjs'); process.exit(1); } console.log('OK: search index matches the catalogue'); }
  else { fs.writeFileSync(FILE, text); const rows = data.rows, n = b => rows.filter(r => r[4] & b).length; console.log(`${path.basename(FILE)}: ${rows.length} rows, photo ${n(4)}, published grade ${n(2)}, brand ${n(1)}`); }
}
