#!/usr/bin/env node
/** How much of the Greek catalogue's ingredient lists can be explained by fs-know, counted as people meet it: every word of every list once.
 *   node tools/know-coverage.mjs [how many unknown words to print] */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { pieces, flat, ADD, ING, addOf } from '../assets/fs-know-v118.mjs';
const A = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets'), D = fs.readdirSync(A).filter(f => /^greece-r\d+$/.test(f)).sort().at(-1), miss = new Map(), num = new Map();
/* what is printed near a list and is not an ingredient: addresses, storage, dates, table values, other headings */
const NOT = /^.{1,2}$|^\d|www|http|greece|ελλαδα|τηλ|\btel\b|\bfax\b|αναλωσ|best before|διατηρ|keep in|store in|συσκευασ|packag|net weight|βαροσ|kcal|\bkj\b|αθηνα|athens|αττικη|θεσσαλ|quot|^(lt|gt|org|com|min|uht|quote|and|και|zutaten|ingredient\S*|συστατικα|съставки|περιεχει|contains|may contain|αλλεργιογονα|topping|in varying proportions|σε μεταβαλλομενεσ αναλογιεσ|total solids|ολικα στερεα)$|εισαγωγ|παραγ|import|produced|προελευσ|origin|limonene|linalool|parfum|citronell|geraniol|coumarin|cinnamal|betaine|panthenol/;
let real = 0, realKnown = 0;
let lists = 0, words = 0, known = 0, full = 0, tags = 0, tagKnown = 0; const what = {};
for (const f of fs.readdirSync(path.join(A, D)).filter(f => f.startsWith('part-'))) for (const p of JSON.parse(fs.readFileSync(path.join(A, D, f))).products) {
  for (const t of new Set((p.additives_tags || []).map(t => t.match(/e(\d{3,4})/)?.[1]).filter(Boolean))) { tags++; if (addOf(t)) tagKnown++; else num.set('E' + t, (num.get('E' + t) || 0) + 1); }
  if (!p.ingredients_text) continue; lists++; const w = pieces(p.ingredients_text).filter(x => x.w), k = w.filter(x => x.m && x.m.t !== '?'); words += w.length; known += k.length; if (w.length && k.length / w.length >= 0.9) full++;
  for (const x of w) if (!NOT.test(flat(x.s))) { real++; if (x.m && x.m.t !== '?') realKnown++; }
  for (const x of w) if (!x.m || x.m.t === '?') { const s = flat(x.s); miss.set(s, (miss.get(s) || 0) + 1); } else { const id = x.m.n || x.m.k; what[id] = (what[id] || 0) + 1; }
}
export const result = { lists, words, known, share: known / words, real, shareReal: realKnown / real, full, tags, tagKnown, additives: Object.keys(ADD).length, ingredients: Object.keys(ING).length };
console.log(JSON.stringify(result, null, 1)); const n = Number(process.argv[2]) || 0;
if (n) { console.log('unknown words:', [...miss].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ':' + v).join(' | ')); console.log('unknown numbers:', [...num].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ':' + v).join(' ')); }
