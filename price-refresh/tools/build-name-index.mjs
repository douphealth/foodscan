#!/usr/bin/env node
/** Writes the day's observatory prices by barcode and by name (n-NN.json, b-NN.json, b-index.json): see lib/name-index.mjs.
 *
 *   node tools/build-name-index.mjs --pk <observatory snapshot.json[.gz]> --off <off-extract.json> --seeds <dir with the 4 monolithic seeds> --out <dir> [--now 2027-01-02]
 *
 * Every price is copied from the snapshot with its own date; nothing is modelled. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNameIndex } from './lib/name-index.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; }, here = path.dirname(fileURLToPath(import.meta.url));
const read = f => { const b = fs.readFileSync(f); return JSON.parse(b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b); };
const pk = read(arg('pk')), off = read(arg('off')), dir = arg('seeds'), out = arg('out'), webDir = arg('web', null), now = arg('now', new Date().toISOString().slice(0, 10)), seed = f => read(path.join(dir, f));
const web = { products: {} };
if (webDir && fs.existsSync(webDir)) for (const f of fs.readdirSync(webDir)) if (/^(?:d\d|\d{2})\.json$/.test(f)) Object.assign(web.products, read(path.join(webDir, f)).products || {});
const review = read(path.join(here, '../refresh/data/ean-posokanei-map-v2.json')), notThis = read(path.join(here, '../refresh/data/name-links-rejected.json'));
const linked = Object.fromEntries(Object.entries(seed('posokanei-latest.json').products).filter(([, p]) => p?.id).map(([c, p]) => [c, p.id]));
const { files, stats } = buildNameIndex({ products: pk.products, off: off.rows, linked, now, snapshot: String(pk.date || '').slice(0, 10), built: new Date().toISOString(), web,
  shops: { bz: seed('bazaar-eshop-latest.json'), ek: seed('ekatanalotis-latest.json'), li: seed('lidl-eshop-latest.json') }, rejected: [...(review.rejected_in_review || []), ...(notThis.pairs || [])] });
if (stats.products < 4000) throw new Error('name index: only ' + stats.products + ' observatory products could be read');
fs.mkdirSync(out, { recursive: true });
let bytes = 0; for (const [f, d] of Object.entries(files)) { const s = JSON.stringify(d); bytes += s.length; fs.writeFileSync(path.join(out, f), s); }
console.error('name index:', JSON.stringify(stats), Object.keys(files).length, 'files', Math.round(bytes / 1024), 'KB');
