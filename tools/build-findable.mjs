#!/usr/bin/env node
/** Makes assets/find-<revision>/greece.json: which foods of the Greek choices files a person can really find, for the better choice (assets/fs-findable-v119.mjs).
 *
 *   node tools/build-findable.mjs                    prices from this repository, look-up counts kept from the present file
 *   node tools/build-findable.mjs --scans <folder>   look-up counts from saved pages s1.json, s2.json ... of the public search of Open Food Facts:
 *        https://search.openfoodfacts.org/search?q=countries:"en:greece"&sort_by=-unique_scans_n&page_size=100&page=N&fields=code,unique_scans_n,popularity_tags
 *
 * One line for each food that has something to show: code: [chains with a recorded price, month of the latest one, look-ups, looked up in Greece itself since 2022 (1/0)].
 * pure: nut butters whose own ingredient list names nothing but nuts (0.1 % of rosemary extract, which keeps the oil fresh, is allowed). Read each new one once by eye.
 * No price goes into the file: the screen always asks the price service. Files under /assets/ are kept for a year, so a new harvest needs a new BOOK in fs-findable-v119.mjs. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { BOOK } from '../assets/fs-findable-v119.mjs';
const A = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets'), long = f => path.toNamespacedPath(path.join(A, f)), J = f => JSON.parse(fs.readFileSync(long(f), 'utf8')), ls = f => fs.readdirSync(long(f)), bare = c => String(c).replace(/^0+/, ''), arg = process.argv.indexOf('--scans'), out = long(`find-${BOOK}/greece.json`), SINCE = 2022;
const price = new Map(), add = (c, shop, date) => { const e = price.get(bare(c)) || { shops: new Set(), date: '' }; e.shops.add(shop); if (date > e.date) e.date = date; price.set(bare(c), e); };
for (const s of ['pk', 'ek', 'bz', 'li']) for (const f of ls('gr-prices-v72/' + s)) for (const [c, v] of Object.entries(J(`gr-prices-v72/${s}/${f}`).products)) { if (Array.isArray(v.p)) v.p.forEach(x => add(c, x[0], x[2] || '')); else if (v.p > 0) add(c, s === 'bz' ? 'bazaar' : 'lidl', v.d || ''); }
const scans = new Map();
if (arg > -1) { const dir = process.argv[arg + 1]; for (const f of fs.readdirSync(dir).filter(f => /^s\d+\.json$/.test(f))) for (const x of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).hits) {
  const here = (x.popularity_tags || []).some(t => { const m = /^(?:at-least-(?:5|10)|top-(?:50|100|500|1000|5000))-gr-scans-(\d{4})$/.exec(t); return m && Number(m[1]) >= SINCE; }); scans.set(bare(x.code), [x.unique_scans_n || 0, here ? 1 : 0]); } }
else for (const [c, e] of Object.entries(JSON.parse(fs.readFileSync(out, 'utf8')).foods)) if (e[2]) scans.set(c, [e[2], e[3]]);
const foods = {}, nuts = new Set();
for (const g of ls('choices-r20261224/greece').filter(f => f !== 'index.json')) for (const r of J('choices-r20261224/greece/' + g).rows) { const c = bare(r[0]), p = price.get(c), s = scans.get(c); if (g === 'nut-butter.json') nuts.add(c); if (p || s) foods[c] = [p?.shops.size || 0, p?.date.slice(0, 7) || '', s?.[0] || 0, s?.[1] || 0]; }
/* what may stand in the list of a food that is "only nuts"; everything else disqualifies it. Sesame is a seed: tahini is not in here. */
const NUT = /(?:peanuts?|almonds?|hazelnuts?|cashews?|φ[υι]στ[ιί]κια?|αμ[υύ]γδαλα?|φουντο[υύ]κια?|αραχ[ιί]δε[σς])/giu, WORDS = /(?:roasted|ψημ[εέ]να?|unsalted|100\s?%|99[.,]9\s?%)/giu, TRACE = /(?:may contain|μπορε[ιί] να περι[εέ]χει|traces?).*$/isu, KEEPS = /(?:αντιοξειδωτικ[οό]:?\s*εκχ[υύ]λισμα δε(?:ν)?δρολ[ιί]βανου|antioxidant:?\s*rosemary extract)/iu;
const pure = [], told = []; for (const f of ls('greece-r20261208').filter(f => f.startsWith('part-'))) for (const p of J('greece-r20261208/' + f).products) { const c = bare(p.code); if (!nuts.has(c)) continue; const t = String(p.ingredients_text || '').replace(TRACE, ''); NUT.lastIndex = 0; if (NUT.test(t) && !/[\p{L}\p{N}]/u.test(t.replace(KEEPS, '').replace(NUT, '').replace(WORDS, ''))) { pure.push(c); told.push(`  ${c} ${p.product_name} | ${p.brands}: ${p.ingredients_text}`); } }
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ schema: 1, market: 'greece', built: new Date().toISOString().slice(0, 10), source: 'price files of assets/gr-prices-v72; look-ups and ingredients: Open Food Facts', licence: 'ODbL-1.0', pure: pure.sort(), foods }) + '\n');
const l = Object.values(foods); console.log(`find-${BOOK}/greece.json: ${l.length} foods, ${l.filter(e => e[0]).length} with a recorded price, ${l.filter(e => !e[0] && e[3]).length} more looked up in Greece; ${fs.statSync(out).size} bytes; only nuts: ${pure.length}\n${told.join('\n')}`);
