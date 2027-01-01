/* FoodScan 111: better choices from small files, one per country and kind of food (FORMAT.md), the same for every country.
 *   packAll(records, { market, exportedAt })   for the packer: raw records -> { files: { group: file }, index }
 *   choose(base, foods, {...})                 the decision, no network
 *   findChoices(base, { country, load, ... })  loads the one file that is needed and decides
 * The answer always has a state, and a failure is never one of the first four:
 *   'better'         at least two letters better, or clearly less of what this person watches
 *   'small-step'     something better of the same kind exists, but only one letter: the screen says that it is a small step
 *   'already-good'   the food has an A and nothing this person watches is high
 *   'nothing'        the file was read in full and no food in it passes
 *   'no-comparison'  the kind of food or its numbers are not known, or this kind is not collected for this country
 *   'unavailable'    the file could not be read (network, refusal, damaged): try again; never to be shown as "nothing better"
 * With `rank` (fs-findable) the sort of food and how easy it is to find come first: a food nobody can find, or of another sort, is refused. `level` lets the same letter pass (the best of its kind).
 * Nothing here knows about allergens. For a person who avoids something `needsCheck` is true: read the full record first, and never call a food safe. */
import { skeleton } from './search-rank-v119.mjs';
import { LANDS, MARKETS } from './fs-lands-v119.mjs';
import { CYRILLIC } from './fs-core-v119.mjs';
import { kindOf, sameKind, sameProduct, trulyBetter, clearRecord, soldIn, HIGH, STEP, isDrink } from './better-rules-v119.mjs';
const LET = 'ABCDE', fin = v => typeof v === 'number' && Number.isFinite(v) ? v : null, two = v => v === null ? null : Math.round(v * 100) / 100;
export { MARKETS };
export const QUOTA = { A: 140, B: 120, C: 90, D: 50 }, WATCH = ['sugars', 'salt', 'saturatedFat'];

/** The rows of data/raw/<cc>.json {c,n,b,g,p,v,k,l,co,st,i,s,q,cm,t} as Open Food Facts records. v: kJ, sugars, saturated fat, salt, fibre, protein, fat, carbohydrate, kcal (found by comparing rows with their full records, not by a label in the file). */
export function fromRaw(r) {
  const v = r.v || [], n = {}; ['energy-kj', 'sugars', 'saturated-fat', 'salt', 'fiber', 'proteins', 'fat', 'carbohydrates', 'energy-kcal'].forEach((k, i) => { if (fin(v[i]) !== null) n[k + '_100g'] = v[i]; }); const tag = x => /^[a-z]{2}:/.test(x) ? x : 'en:' + x;
  return { code: String(r.c), product_name: r.n || '', brands: r.b || '', nutriscore_grade: r.g || '', nutriscore_score: fin(r.p), nutriments: n, categories_tags: (r.k || []).map(tag), labels_tags: (r.l || []).map(tag), countries_tags: (r.co || []).map(tag), image_front_small_url: r.i || '', unique_scans_n: r.s || 0, quantity: r.q || '' };
}
const plain = v => String(v || '').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&(?:lt|gt);|[<>]/g, ' ').replace(/\s+/g, ' ').trim();
/** A raw record in the short form the rules read. */
export function foodOf(raw) {
  const n = raw.nutriments || {}, g = k => fin(n[k + '_100g']);
  return { barcode: String(raw.code || ''), name: plain(raw.product_name || raw.product_name_en), brand: plain([].concat(raw.brands || []).join(', ').replace(/\bxx:/g, '')), categories: raw.categories_tags || [], countries: raw.countries_tags || [], grade: String(raw.nutriscore_grade || '').toUpperCase(), score: fin(raw.nutriscore_score), scans: raw.unique_scans_n || 0, nova: raw.nova_group || 0, image: raw.image_front_small_url || raw.image_front_url || '',
    nutrition: { kcal: g('energy-kcal'), kj: g('energy-kj'), fat: g('fat'), saturatedFat: g('saturated-fat'), carbohydrates: g('carbohydrates'), sugars: g('sugars'), fiber: g('fiber'), protein: g('proteins'), salt: g('salt') } };
}
const img = v => (/(front_[a-z]{2}\.\d+)/.exec(v) || [])[1] || '', TABLE = { water: 'w', cheese: 'c', 'white-cheese': 'c', 'fresh-cheese': 'c', 'cream-cheese': 'c', 'spread-fat': 'f', oil: 'f', cream: 'f', nuts: 'f', 'nut-butter': 'f' };
export const imgOf = img;
/* The number of scans is worldwide: sorted by it alone, the "best known" foods of the United States were Moroccan waters. A barcode given out in the country counts five times. */
/** 1 a barcode of this country, 0.5 a short barcode (says nothing), 0 another country's */
export const homeOf = (code, market) => { const c = String(code || '').replace(/^0+(?=\d{12}$)/, ''); if (c.length <= 8) return 0.5; const d = c.padStart(13, '0'); return LANDS[market]?.home.test(d) ? 1 : 0; };
export const known = (raw, market) => (raw.unique_scans_n || 0) * (1 + 4 * homeOf(raw.code, market));
/** A name in letters that the shops of this country do not use. */
export const foreign = (name, market) => /[\u0590-\u06FF\u0E00-\u0E7F\u3040-\u9FFF\uAC00-\uD7AF]/.test(name) || (/[\u0400-\u04FF]/.test(name) && !CYRILLIC.has(market));
/** One row, or a word that says why the food is left out. */
export function packRow(raw, cats, market) {
  const f = foodOf(raw), k = kindOf(f); if (!/^\d{8,14}$/.test(f.barcode)) return 'code'; if ((f.name.match(/\p{L}/gu) || []).length < 3 || foreign(f.name, market) || (!['greece', 'cyprus'].includes(market) && /[\u0370-\u03FF]/.test(f.name))) return 'name'; if (!'ABCD'.includes(f.grade) || !f.grade) return f.grade === 'E' ? 'never offered' : 'letter'; if (!k.group || k.from !== 'categories') return 'kind'; if (market && (!f.countries.includes('en:' + market) || !soldIn(f, market).ok)) return 'country'; const c = clearRecord(f); if (!c.ok) return 'numbers';
  const n = f.nutrition, own = f.categories.filter(x => x.length < 60).slice(-6).map(x => { let i = cats.indexOf(x); if (i < 0) i = cats.push(x) - 1; return i; });
  return [f.barcode, f.name.slice(0, 80), f.brand.split(',')[0].trim().slice(0, 40), f.grade, f.score, TABLE[k.group] || (isDrink(k.group) ? 'b' : 'g'), ...['kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'].map(x => two(n[x])), own, img(f.image), f.scans, f.nova];
}
export function packAll(records, { market, exportedAt, quota = QUOTA } = {}) {
  const by = new Map(), left = {}, met = {}; let taken = 0; const seen = new Set();
  for (const raw of [...records].sort((a, b) => known(b, market) - known(a, market) || String(a.code).localeCompare(String(b.code)))) {
    const f = foodOf(raw), group = kindOf(f).group, id = f.barcode.replace(/^0+/, ''), same = f.name.toLowerCase() + '|' + f.brand.toLowerCase(); if (seen.has(id) || seen.has(same)) { left.double = (left.double || 0) + 1; continue; }
    if (group && LET.includes(f.grade || '-') && (!market || f.countries.includes('en:' + market))) met[group] = (met[group] || 0) + 1; const s = by.get(group) || { cats: [], rows: [], n: {} }, row = (s.n[f.grade] || 0) >= (quota[f.grade] ?? 0) && 'ABCD'.includes(f.grade) && f.grade ? 'enough' : packRow(raw, s.cats, market); if (typeof row === 'string') { left[row] = (left[row] || 0) + 1; continue; }
    seen.add(id); seen.add(same); s.rows.push(row); s.n[f.grade] = (s.n[f.grade] || 0) + 1; by.set(group, s); taken++;
  }
  for (const g of Object.keys(met)) if (!by.has(g)) by.set(g, { cats: [], rows: [], n: {} }); const files = {}, groups = {}; for (const [group, s] of [...by].sort((a, b) => a[0].localeCompare(b[0]))) { s.rows.sort((a, b) => LET.indexOf(a[3]) - LET.indexOf(b[3]) || b[16] - a[16]); files[group] = { schema: 1, market, group, exportedAt, source: 'Open Food Facts', licence: 'ODbL-1.0', seen: met[group] || 0, cats: s.cats, rows: s.rows }; groups[group] = s.rows.length; }
  return { files, index: { schema: 1, market, exportedAt, source: 'Open Food Facts', licence: 'ODbL-1.0', groups }, taken, left };
}

export const photo = (code, i) => { if (!i) return ''; const c = code.padStart(13, '0'); return `https://images.openfoodfacts.org/images/products/${c.slice(0, 3)}/${c.slice(3, 6)}/${c.slice(6, 9)}/${c.slice(9)}/${i}.200.jpg`; };
/* Records filed under the wrong kind in the open database: nobody who asks for breakfast cereal wants spaghetti. */
const MISFILED = { cereal: /spaghett|σπαγγ[εέ]τ|μακαρ[οό]ν|macaron|πέν+ε|penne|fusilli|ζυμαρικ|rice cakes?|ρυζογκοφρ/i };
/** The foods of a file. Throws when the file is not what it should be: the caller turns that into 'unavailable'. */
export function openFile(file, { market = '', group = '' } = {}) {
  if (file?.schema !== 1 || !Array.isArray(file.rows) || !Array.isArray(file.cats) || (market && file.market !== market) || (group && file.group !== group)) throw new TypeError('choices file');
  return file.rows.filter(r => Array.isArray(r) && r.length >= 18 && !MISFILED[file.group]?.test(r[1])).map(r => ({ barcode: r[0], name: r[1], brand: r[2], grade: r[3], score: r[4], table: r[5], nutrition: { kcal: r[6], fat: r[7], saturatedFat: r[8], carbohydrates: r[9], sugars: r[10], fiber: r[11], protein: r[12], salt: r[13] }, categories: r[14].map(i => file.cats[i]).filter(Boolean), countries: ['en:' + file.market], image: photo(r[0], r[15]), scans: r[16], nova: r[17], partial: true, group: file.group }));
}
const words = s => new Set(String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}]{3,}/gu) || []);
/** base: a parsed product or foodOf(...). watch: what this person watches, of 'sugars', 'salt', 'saturatedFat'. */
export function choose(base, foods, { seen = Infinity, country = '', baseGrade = base?.grade || null, watch = [], avoids = false, max = 3, rank = null, level = false } = {}) {
  const k = kindOf(base), n = base?.nutrition || {}, look = watch.filter(w => WATCH.includes(w)), t = isDrink(k.group) ? 'drink' : 'food', out = [], done = (state, extra = {}) => ({ state, group: k.group, offers: [], looked: foods.length, needsCheck: Boolean(avoids), ...extra });
  if (!k.group) return done('no-comparison', { reason: 'kind not known' });
  if (k.group === 'water' && !(n.sugars > 0.5)) return done('already-good');
  if (!LET.includes(baseGrade || '-') || WATCH.filter(w => fin(n[w]) !== null).length < 2) return done('no-comparison', { reason: 'letter or numbers of this food are missing' });
  { const own = clearRecord(base); if (!own.ok && !/missing/.test(own.why)) return done('no-comparison', { reason: 'the numbers of this food do not fit: ' + own.why }); }
  const high = look.filter(w => fin(n[w]) !== null && n[w] > HIGH[t][w]); if (baseGrade === 'A' && !high.length) return done('already-good');
  const mine = new Set((base.categories || []).slice(-5)), my = words(base.name), refused = {};
  for (const c of foods) {
    const gain = LET.indexOf(baseGrade) - LET.indexOf(c.grade), no = why => { refused[why] = (refused[why] || 0) + 1; }; if (gain < 0 || (level ? gain > 0 : gain === 0 && !look.length)) { no('letter'); continue; } if (sameProduct(base, c)) { no('same product'); continue; } if (!sameKind(base, c).ok) { no('kind'); continue; } if (!soldIn(c, country).ok) { no('country'); continue; } if (!clearRecord(c).ok) { no('numbers'); continue; }
    const f = rank ? rank(c, k.group) : null; if (f && !f.like) { no('another sort'); continue; } if (f && !f.tier) { no('hard to find'); continue; }
    if (look.some(w => fin(c.nutrition[w]) === null || (fin(n[w]) !== null && c.nutrition[w] > n[w] + STEP[t][w] * 0.4) || c.nutrition[w] > HIGH[t][w])) { no('watched'); continue; }
    const less = look.filter(w => fin(n[w]) !== null && n[w] - c.nutrition[w] >= STEP[t][w] && c.nutrition[w] <= n[w] * 0.7), b = trulyBetter(base, c, { baseGrade, grade: c.grade }); const letters = !b.ok && f?.like === 2 && gain >= 2 && b.why === 'only the letter differs'; if (!b.ok && !less.length && !letters) { no('not truly better'); continue; } if (gain === 0 && !less.length && !level) { no('letter'); continue; }
    const near = mine.size ? c.categories.filter(x => mine.has(x)).length / mine.size : 0, name = [...words(c.name)].filter(x => my.has(x)).length;
    out.push({ product: c, grade: c.grade, gain, ...(f ? { like: f.like, tier: f.tier } : {}), step: (gain >= 2 && !letters) || less.length ? 'clear' : 'small', better: [...new Set([...b.better, ...less])], worse: b.worse, near, score: Math.min(gain, 3) * 1.5 + less.length * 1.5 + near * 4 + Math.min(name, 3) * 0.7 + b.better.length * 0.4 - b.worse.length + Math.min(2, Math.log10(1 + (c.scans || 0)) * 0.7) + homeOf(c.barcode, country) * 1.2 + (c.image ? 0.4 : 0) + (c.brand ? 0.4 : -0.6) + (f?.fame || 0) });
  }
  out.sort((a, b) => (b.like || 0) - (a.like || 0) || (b.tier || 0) - (a.tier || 0) || (a.step === b.step ? 0 : a.step === 'clear' ? -1 : 1) || b.score - a.score || String(a.product.barcode).localeCompare(String(b.product.barcode)));
  const makers = new Set(), twins = new Set(), first = [], rest = []; for (const o of out) { const m = skeleton(o.product.brand), x = o.product.nutrition, twin = [x.kcal, x.sugars, x.saturatedFat, x.salt, x.protein].join(); if (twins.has(twin)) continue; twins.add(twin); (m && makers.has(m) ? rest : first).push(o); makers.add(m); } const offers = [...first, ...rest].slice(0, max);
  return offers.length ? done(offers[0].step === 'clear' ? 'better' : 'small-step', { offers }) : seen < 20 ? done('no-comparison', { reason: 'too few foods of this kind are collected here', refused }) : done('nothing', { refused });
}

/* /assets/* is kept by browsers for a year (_headers: immutable), so a new harvest needs a new folder name: change REVISION and the folder together. */
export const REVISION = 'r20261224';
export const pathOf = (country, group, folder = '/assets/choices-' + REVISION) => `${folder}/${country}/${group}.json`;
/** load(path) -> the parsed JSON; null when the file does not exist; throws on anything else. */
export const loader = (fetcher = globalThis.fetch, memo = new Map()) => async (path, signal) => {
  if (memo.has(path)) return memo.get(path); const r = await fetcher(path, { signal, headers: { accept: 'application/json' } }); if (r.status === 404 || (r.ok && !/json/i.test(r.headers.get('content-type') || ''))) return null; if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json(); memo.set(path, j); return j;
};
/** rank: null, or a promise of the function that says how alike and how easy to find a food is; it is read together with the file. */
export async function findChoices(base, { country, load = loader(), signal, folder, rank = null, ...o } = {}) {
  const group = kindOf(base).group, none = (state, reason, retry = false) => ({ state, reason, retry, group, offers: [], looked: 0, needsCheck: Boolean(o.avoids) }); if (!group) return none('no-comparison', 'kind not known'); if (!MARKETS.includes(country)) return none('no-comparison', 'country not collected');
  try { const [file, how] = await Promise.all([load(pathOf(country, group, folder), signal), rank]); if (file === null || file === undefined) return none('no-comparison', 'this kind is not collected for this country'); return choose(base, openFile(file, { market: country, group }), { country, ...o, rank: how, seen: file.seen ?? Infinity }); }
  catch (e) { if (signal?.aborted) throw e; return none('unavailable', String(e?.message || e).slice(0, 80), true); }
}
