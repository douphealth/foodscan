/* FoodScan 109 core: plain functions, no page and no storage, so every rule can be tested in qa/next-core.test.mjs.
 * Sources of the numbers (checked 23 Dec 2026):
 *  - WHO, Healthy diet: free sugars under 10% of energy (about 50 g), better under 5%; salt under 5 g; at least 400 g fruit and vegetables a day
 *    (350 g at 6-9 years, 250 g at 2-5); fibre at least 25 g (21 g at 6-9, 15 g at 2-5). who.int/news-room/fact-sheets/detail/healthy-diet
 *  - EFSA 2019, sodium for children: 1.1 g at 1-3, 1.3 g at 4-6, 1.7 g at 7-10 years (salt = sodium x 2.5).
 *  - NHS, sugar: free sugars at most 19 g (5 cubes) at 4-6 years, 24 g (6 cubes) at 7-10.
 *  - UK front-of-pack bands, low / high per 100 g and per 100 ml (gov.scot Supporting Healthy Choices, tables 1a and 1b).
 *  - EU 1924/2006 claims: fibre source 3 g, high 6 g per 100 g; protein source 12%, high 20% of energy.
 *  - EU 1169/2011 annex XIII reference intakes. USDA FoodData Central 173410: butter has 51.4 g saturated fat per 100 g. */
import { trustedNutrient } from './domain-v119.mjs';
export const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export const RI = Object.freeze({ kcal: 2000, saturatedFat: 20, sugars: 90, protein: 50, salt: 6, carbohydrates: 260, fat: 70 });
export const BANDS = Object.freeze({
  g: { sugars: [5, 22.5], saturatedFat: [1.5, 5], salt: [0.3, 1.5], fat: [3, 17.5] },
  ml: { sugars: [2.5, 11.25], saturatedFat: [0.75, 2.5], salt: [0.3, 0.75], fat: [1.5, 8.75] }
});
export const CUBE = 4, SPOON = 5, PAT = 10, PAT_SAT = 5.14;   // a sugar cube 4 g, a teaspoon of salt 5 g, a 10 g piece of butter
export const NUTRIENTS = ['kcal', 'protein', 'carbohydrates', 'sugars', 'fat', 'saturatedFat', 'salt', 'fiber'];
export const NEEDS = ['salt', 'sugar', 'heart', 'weight', 'muscle', 'child'];   // heart (114): cholesterol, so saturated fat first
/** 114: the daily limits a person may set for themselves, [lowest, highest, step]. What is not set follows the official values in limitsFor. */
export const OWN = Object.freeze({ salt: [1.5, 6, 0.5], sugar: [10, 50, 5], sat: [5, 30, 1], fiber: [15, 60, 1], plants: [160, 960, 80], protein: [30, 250, 5], kcal: [1200, 4500, 100] });
export const cleanOwn = v => { const o = {}; for (const [k, [a, b, step]] of Object.entries(OWN)) if (finite(v?.[k])) o[k] = Math.round(Math.min(b, Math.max(a, v[k])) / step) * step; return o; };
/** What this person watches, as nutrients. */
export const watchKeys = me => { const n = me?.needs || [], child = n.includes('child'); return [...(child || n.includes('salt') ? ['salt'] : []), ...(child || n.includes('sugar') ? ['sugars'] : []), ...(n.includes('heart') ? ['saturatedFat'] : [])]; };
/** Words of their own that a food must not name (114): plain text, looked for in the ingredient list and the name. */
export const cleanWords = v => { const out = []; for (const x of Array.isArray(v) ? v : []) { const w = String(x ?? '').replace(/[<>{}"\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30); if ((w.match(/[\p{L}\p{N}]/gu) || []).length >= 3 && !out.some(y => y.toLowerCase() === w.toLowerCase())) out.push(w); } return out.slice(0, 12); };
export const AGES = ['2-3', '4-6', '7-10', '11+'];
export const RANK = { A: 0, B: 1, C: 2, D: 3, E: 4 };

/* ---- the person ---- */
export function cleanMe(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return { v: 1, needs: NEEDS.filter(n => Array.isArray(r.needs) && r.needs.includes(n)), age: AGES.includes(r.age) ? r.age : '7-10',
    kcal: r.kcal === true, big: r.big === true, seen: r.seen === true, own: cleanOwn(r.own) };
}
/** The goals chosen in 108.8 and before (foodscan:lens:v98) become the new needs; unknown ones are ignored. */
export function needsFromLens(ids) {
  const map = { lowsalt: 'salt', lowsugar: 'sugar', highprot: 'muscle' };
  return [...new Set((Array.isArray(ids) ? ids : []).map(i => map[String(i).toLowerCase()]).filter(Boolean))];
}
export function limitsFor(me) {
  const child = me?.needs?.includes('child');
  const salt = !child ? 5 : { '2-3': 2.75, '4-6': 3.25, '7-10': 4.25, '11+': 5 }[me.age];
  const sugar = !child ? 50 : { '2-3': null, '4-6': 19, '7-10': 24, '11+': 50 }[me.age];
  const plants = !child ? 400 : { '2-3': 250, '4-6': 250, '7-10': 350, '11+': 400 }[me.age];
  const fiber = !child ? 25 : { '2-3': 15, '4-6': 15, '7-10': 21, '11+': 25 }[me.age];
  // a child's limits go by age; nobody sets others for them here
  return { salt, sugar, plants, fiber, sat: RI.saturatedFat, protein: RI.protein, kcal: RI.kcal, ...(child ? {} : cleanOwn(me?.own)), child: !!child };
}

/* ---- the product ---- */
const cats = p => (p?.categories || []).join(' ').toLowerCase();
export const isDrink = p => p?.nutriScoreData?.beverage === true || p?.basis === 'ml';
/** The same guidance also looks at one portion: a drink over 150 ml or a food over 100 g can be high although 100 g of it are not. */
export const PORTION = { g: { over: 100, sugars: 27, salt: 1.8, saturatedFat: 6 }, ml: { over: 150, sugars: 13.5, salt: 0.9, saturatedFat: 3 } };
export function onePortion(p) {
  if (finite(p?.servingAmount) && p.servingAmount > 0 && (p.servingUnit || p.basis) === p.basis) return p.servingAmount;
  if (p?.basis !== 'ml') return 0; const k = packAmount(p.quantity); return k && k.unit === 'ml' && k.amount > 150 && k.amount <= 600 ? k.amount : 250;
}
export function overPortion(p, key) { const t = PORTION[p?.basis], v = p?.nutrition?.[key]; if (!t?.[key] || !finite(v)) return 0; const a = onePortion(p); return a > t.over && v * a / 100 > t[key] ? a : 0; }
export function bandOf(p, key) {
  const v = p?.nutrition?.[key], t = BANDS[p?.basis]?.[key];
  if (!finite(v) || !t) return 'unknown';
  return v > t[1] || overPortion(p, key) ? 'high' : v <= t[0] ? 'low' : 'medium';
}
/** Sugars that are mostly the food's own (milk, plain fruit and vegetables). They are never shown as added sugar. */
/** Sugar, syrup or honey named in the ingredient list. The source sometimes says "0 g added" for such a food: the list wins. */
const SUGAR_IN = /(^|[^\p{L}])(sugar|sucrose|dextrose|glucose|fructose|syrup|molasses|honey|zucker|sucre|az[uú]car|zucchero|ζάχαρη|ζαχαρη|ζάχαρης|σιρόπι|σιροπι|δεξτρόζη|γλυκόζη|φρουκτόζη|μέλι|μελάσα|ιμβερτοσάκχαρο)(?![\p{L}])/iu;
export const namesSugar = p => SUGAR_IN.test(String(p?.ingredients || '').replace(/(χωρίς|χωρις|no|without|0%)\s+(added\s+|πρόσθετη\s+|προσθήκη\s+)?(sugars?|ζάχαρης?)/giu, ' '));
export function ownSugars(p) {
  if (namesSugar(p)) return false;
  const c = cats(p), added = p?.addedSugars, s = p?.nutrition?.sugars;
  if (finite(added) && finite(s) && s > 0) return added / s < 0.35;
  if (/chocolate|dessert|ice-cream|flavoured|sweetened|syrup|jam|juice|nectar|soda|candies|biscuit|confection/.test(c)) return false;
  return /en:(plain-|natural-)?(milks|yogurts|cheeses|fresh-fruits|fruits|vegetables|fresh-vegetables|frozen-vegetables|frozen-fruits|legumes|greek-style-yogurts|strained-yogurts)\b/.test(c) && !/en:beverages/.test(c.replace(/en:milks/g, ''));
}
export function proteinClaim(n) { if (!finite(n?.protein) || !finite(n?.kcal) || n.kcal < 20) return ''; const s = n.protein * 4 / n.kcal; return s >= 0.2 && n.protein >= 8 ? 'high' : s >= 0.12 ? 'source' : ''; }
export const fiberClaim = p => p?.basis === 'g' && finite(p?.nutrition?.fiber) ? p.nutrition.fiber >= 6 ? 'high' : p.nutrition.fiber >= 3 ? 'source' : '' : '';

/** What an amount really holds, in things people know. null means the label does not say. */
export function contents(n, amount) {
  const at = k => finite(n?.[k]) && finite(amount) ? n[k] * amount / 100 : null;
  const sugar = at('sugars'), salt = at('salt'), sat = at('saturatedFat');
  return { sugar, cubes: sugar === null ? null : sugar / CUBE, salt, spoons: salt === null ? null : salt / SPOON, sat, pats: sat === null ? null : sat / PAT_SAT,
    kcal: at('kcal'), protein: at('protein'), fiber: at('fiber'), carbohydrates: at('carbohydrates') };
}
export const half = v => v === null ? null : v >= 10 ? Math.round(v) : Math.round(v * 2) / 2;

/** A sensible first amount: the pack's own serving, a small pack, or the usual amount for the kind of food. */
export function packAmount(q) {
  const m = String(q || '').toLowerCase().replace(',', '.').match(/(?:(\d{1,2})\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|l|dl|cl|ml|γρ|γραμμάρια|λίτρ)/);
  if (!m) return null;
  const k = { kg: 1000, l: 1000, 'λίτρ': 1000, dl: 100, cl: 10 }[m[3]] || 1, a = Number(m[2]) * k;
  return a >= 5 && a <= 5000 ? { amount: Math.round(a), unit: /^(l|dl|cl|ml|λίτρ)$/.test(m[3]) ? 'ml' : 'g', count: m[1] ? Number(m[1]) : 1 } : null;
}
const USUAL = [[/spreads|honeys|jams|nut-butters/, 15, 'spoon'], [/oils|butters|margarines|dressings|mayonnaises|ketchup|mustards|sauces/, 10, 'smallspoon'], [/breakfast-cereals|mueslis|flakes/, 40, 'bowl'], [/yogurts|desserts/, 170, 'pot'], [/milks/, 250, 'glass'],
  [/cheeses/, 30, 'slice'], [/breads/, 40, 'slice'], [/pastas|rices|legumes|lentils/, 80, 'dry'], [/crisps|chips|salty-snacks|crackers|biscuits|chocolates|candies|nuts/, 30, 'handful'], [/hams|sausages|prepared-meats|salami/, 30, 'slice'], [/pizzas|meals|soups/, 300, 'plate'], [/ice-creams/, 60, 'scoop']];
// The only amount shown beside a warning. Never pick it out of portions(): a serving of exactly 100 takes its place there.
export const hundred = p => [{ kind: 'hundred', amount: 100, unit: p?.basis === 'ml' ? 'ml' : 'g' }];
export function portions(p) {
  const unit = p?.basis === 'ml' ? 'ml' : 'g', out = [], add = (kind, amount) => { amount = Math.round(amount * 10) / 10; if (amount >= 1 && amount <= 2000 && !out.some(o => o.amount === amount || (kind !== 'hundred' && kind !== 'pack' && kind !== 'one' && Math.abs(o.amount - amount) <= 0.15 * o.amount))) out.push({ kind, amount, unit }); };
  if (finite(p?.servingAmount) && p.servingAmount > 0 && (p.servingUnit || unit) === unit) add('serving', p.servingAmount);
  const pack = packAmount(p?.quantity), c = cats(p), usual = unit === 'g' && USUAL.find(([re]) => re.test(c));
  // canned or cooked pulses, rice and pasta are not weighed dry
  if (usual && !(usual[2] === 'dry' && finite(p?.nutrition?.kcal) && p.nutrition.kcal < 220)) add(usual[2], usual[1]);
  if (unit === 'ml') { if (pack && pack.unit === 'ml' && pack.amount <= 600) add(pack.count > 1 ? 'one' : 'pack', pack.amount); add('glass', 250); }
  add('hundred', 100);
  if (pack && pack.unit === unit && pack.amount <= 1500) add(pack.count > 1 ? 'one' : 'pack', pack.amount);
  if (out.length < 3) add('plain', unit === 'ml' ? 330 : 50);
  const first = out[0]; return out.slice(1).sort((a, b) => a.amount - b.amount).reduce((l, o) => (l.push(o), l), [first]).slice(0, 4);
}

/* ---- what a person must not eat ---- */
/** What the record says about it: none (nothing set), hit, traces, unknown, nohit. */
export function labelOf(check) {
  const hits = (check?.conflicts || []).filter(c => c.via !== 'traces'), traces = (check?.conflicts || []).filter(c => c.via === 'traces'), gap = check?.open || { avoids: [], diet: 'none' }, all = check?.conflicts || [], open = { avoids: gap.avoids.filter(k => !all.some(c => c.key === k)), diet: all.some(c => c.kind === 'diet') ? 'none' : gap.diet };   // open: what is not known, without what was found
  return { state: !check || check.status === 'none' ? 'none' : hits.length ? 'hit' : traces.length ? 'traces' : check.status === 'clear' ? 'nohit' : 'unknown', hits, traces, open };
}
/** Contains, may contain, or not known: then no advice about how often or how much, anywhere. */
export const isOpen = label => ['hit', 'traces', 'unknown'].includes(label?.state);

/* ---- the answer ---- */
/** One answer for one person. `check` is the existing profile check (allergens and diet), `grade` the existing engine's letter.
 *  Returns { tone, head, vars, points:[{ key, tone, band, value, focus }], label:{ state, hits, traces } }. It never says "safe". */
export function judge({ product: p, grade = null, held = false, check = null, me = cleanMe() } = {}) {
  const need = new Set(me.needs), n = p?.nutrition || {}, points = [];
  const label = labelOf(check), { hits, traces } = label;
  const own = ownSugars(p), focus = new Set();
  if (need.has('salt') || need.has('child')) focus.add('salt'); if (need.has('sugar') || need.has('child')) focus.add('sugars'); if (need.has('heart')) focus.add('saturatedFat');
  for (const key of ['sugars', 'salt', 'saturatedFat']) {
    const band = bandOf(p, key), f = focus.has(key);
    if (band === 'high') points.push({ key, band, tone: key === 'sugars' && own ? 'mild' : 'bad', value: n[key], focus: f });
    else if (f) points.push({ key, band, tone: band === 'low' ? 'good' : band === 'medium' ? 'mild' : 'unknown', value: finite(n[key]) ? n[key] : null, focus: true });
    else if (band === 'medium' && !['A', 'B'].includes(grade)) points.push({ key, band, tone: 'mild', value: n[key], focus: false });
    else if (band === 'low' && key !== 'saturatedFat') points.push({ key, band, tone: 'good', value: n[key], focus: false, weak: true });
  }
  if (isDrink(p) && (p?.additives || []).some(a => /e9(?:50|51|52|54|55|57|59|60|61|62|69)/i.test(String(a?.id || a?.key || a)))) points.push({ key: 'sweetener', band: 'info', tone: 'mild', value: null, focus: false });
  const pc = proteinClaim(n), fc = fiberClaim(p);
  if (pc === 'high' || (pc && need.has('muscle'))) points.push({ key: 'protein', band: pc, tone: 'good', value: n.protein, focus: need.has('muscle') });
  else if (need.has('muscle')) points.push({ key: 'protein', band: finite(n.protein) ? 'low' : 'unknown', tone: finite(n.protein) ? 'mild' : 'unknown', value: finite(n.protein) ? n.protein : null, focus: true });
  if (fc) points.push({ key: 'fiber', band: fc, tone: 'good', value: n.fiber, focus: need.has('weight') || need.has('sugar') || need.has('heart') });
  if (need.has('sugar') && finite(n.carbohydrates)) points.push({ key: 'carbohydrates', band: 'info', tone: 'info', value: n.carbohydrates, focus: true });
  if (need.has('weight') && me.kcal && finite(n.kcal)) points.push({ key: 'kcal', band: 'info', tone: 'info', value: n.kcal, focus: true });
  const w = x => (x.tone === 'bad' ? 0 : x.tone === 'unknown' ? 2 : x.tone === 'mild' ? 3 : x.tone === 'info' ? 4 : x.weak ? 8 : 6) - (x.focus ? 1.5 : 0);
  // What the person asked to watch comes first, as the settings promise. Three lines, and a fourth only so that a high value is never hidden.
  points.sort((a, b) => Number(b.focus) - Number(a.focus) || w(a) - w(b));
  const shown = points.slice(0, 3), missed = points.slice(3).filter(x => x.tone === 'bad');
  const bad = points.filter(x => x.focus && x.tone === 'bad'), good = grade === 'A' || grade === 'B';
  let tone, head, vars = {};
  if (label.state === 'hit') { tone = 'stop'; head = hits.some(h => h.kind === 'allergen') ? 'stopAllergen' : hits.some(h => h.kind === 'diet') ? 'stopDiet' : 'stopWish'; vars = { keys: hits.map(h => h.key) }; }
  else if (bad.length) { tone = 'care'; head = bad.length > 1 ? (bad.some(x => x.key === 'saturatedFat') ? 'careMany' : 'careBoth') : { salt: 'careSalt', saturatedFat: 'careFat' }[bad[0].key] || 'careSugar'; vars = { good, high: bad.map(x => x.key) }; }
  else if (held || !grade) { tone = 'unknown'; head = held ? 'held' : 'noGrade'; }
  else { tone = good ? 'good' : grade === 'C' ? 'ok' : 'care'; head = 'grade' + grade; }
  if (label.state === 'traces' && tone !== 'stop') { tone = 'care'; head = 'traces'; vars = { keys: traces.map(h => h.key) }; }
  // not known is an answer of its own and comes before sugar, salt and the letter: "rarely, and a little" would read as "a little is fine"
  if (label.state === 'unknown') { tone = 'unknown'; head = 'notKnown'; vars = { keys: label.open.avoids, diet: label.open.diet }; }
  if (p?.clash?.length && /^grade/.test(head)) tone = 'unknown';   // the source's letter over numbers that contradict each other (fs-shelf clashes): said, never praised or blamed
  return { tone, head, vars, points: tone === 'stop' ? [] : [...shown, ...missed], label, own, focus: [...focus] };
}

/* ---- a better choice ---- */
const CYR = /[\u0400-\u04FF]/, LETTERS = /\p{L}/gu;
/** Cyrillic names are for the shops where the packs say so (114). */
export const CYRILLIC = new Set(['bulgaria', 'serbia', 'ukraine', 'north-macedonia']);
export function readableName(name, lang = 'en', market = '') { const s = String(name || '').trim(); if (s.length < 3 || (CYR.test(s) && !CYRILLIC.has(market)) || (s.match(LETTERS) || []).length < 3 || /^product \d+$/i.test(s)) return false; return true; }
/** Score of one candidate against the food in the hand; null = must not be offered. Higher is better. */
/** The same food without gluten: [category pattern, English, Greek]. The food database answers the English words; the shopper reads their own. */
export const GLUTEN_FREE = [[/pasta|noodle/, 'pasta', 'μακαρόνια'], [/bread|toast|rusk/, 'bread', 'ψωμί'], [/biscuit|cookie/, 'biscuits', 'μπισκότα'], [/breakfast-cereal|muesli/, 'breakfast cereal', 'δημητριακά'], [/cracker|crispbread/, 'crackers', 'κράκερ'], [/flour/, 'flour', 'αλεύρι'], [/pizza/, 'pizza', 'πίτσα'], [/cake|croissant|pastr/, 'cake', 'κέικ'], [/beer/, 'beer', 'μπύρα']];
export const searchWords = v => { const m = /^(.+?)\s+χωρίς\s+γλουτένη$/i.exec(String(v).trim()), w = m && GLUTEN_FREE.find(x => x[2] === m[1].toLowerCase()); return w ? 'gluten free ' + w[1] : v; };
export function swapScore({ base, baseGrade, cand, grade, check, me = cleanMe(), sim = 0.5, price = null, lang = 'en', market = '', fits = false }) {
  if (!cand || !(grade in RANK) || !readableName(cand.name, lang, market) || cand.basis !== base?.basis) return null;
  if (check && !['clear', 'none'].includes(check.status)) return null;   // with an allergy or a diet set, an unclear record is never offered
  const gain = baseGrade in RANK ? RANK[baseGrade] - RANK[grade] : 0;
  const focus = watchKeys(me);
  let cut = 0;
  for (const k of focus) {
    const a = base.nutrition?.[k], b = cand.nutrition?.[k];
    if (!finite(b)) return null;
    if (finite(a) && b > a + ({ salt: 0.1, saturatedFat: 0.5 }[k] ?? 1)) return null;            // never trade the thing this person watches for a letter
    if (bandOf(cand, k) === 'high') return null;
    if (finite(a) && a > 0) cut += (a - b) / a;
  }
  // fits: the base has something this person cannot eat, so a food without it may be up to one letter lower, never D or E for an A or B
  if (fits ? gain < -1 : gain < 0 || (gain === 0 && !(focus.length && cut / focus.length >= 0.3))) return null;
  const s = cand.nutrition || {}, known = ['sugars', 'salt', 'saturatedFat'].filter(k => finite(s[k])).length;
  if (known < 2) return null;
  return gain * 2 + (focus.length ? 3 * cut / focus.length : 0) + sim * 4 + (grade === 'A' || grade === 'B' ? 1.5 : 0) + (cand.image ? 1 : 0) + (price ? 2 : 0) + (me.needs.includes('muscle') && proteinClaim(s) ? 0.8 : 0) + (cand.brand ? 0.4 : 0);
}
/** The differences a person can picture, for the same amount. Better and worse both appear: a swap is never sold on half the story. */
export function differences(a, b, amount) {
  const x = contents(a?.nutrition, amount), y = contents(b?.nutrition, amount), out = [];
  const MAP = { sugar: 'sugars', salt: 'salt', sat: 'saturatedFat', fiber: 'fiber', protein: 'protein' };
  const push = (key, from, to, min, less = true) => { if (from === null || to === null) return; const nk = MAP[key]; if (nk && (!trustedNutrient(a, nk) || !trustedNutrient(b, nk))) return; const d = to - from; if (Math.abs(d) < min) return; out.push({ key, from, to, d, better: less ? d < 0 : d > 0 }); };
  push('sugar', x.sugar, y.sugar, 1); push('salt', x.salt, y.salt, 0.1); push('sat', x.sat, y.sat, 0.5); push('fiber', x.fiber, y.fiber, 1, false); push('protein', x.protein, y.protein, 2, false);
  const size = o => Math.abs(o.d) / ({ sugar: 50, salt: 5, sat: 20, fiber: 25, protein: 50 })[o.key];
  return out.sort((p, q) => size(q) - size(p));
}

/* ---- the list ---- */
export function cleanItem(i) {
  if (!i || typeof i !== 'object' || !['pack', 'fresh', 'note'].includes(i.kind) || typeof i.ref !== 'string' || !i.ref) return null;
  const s = (v, n) => String(v ?? '').slice(0, n), nn = {}; for (const k of NUTRIENTS) nn[k] = finite(i.n?.[k]) ? i.n[k] : null;
  return { id: i.kind + ':' + i.ref, kind: i.kind, ref: s(i.ref, 80), name: s(i.name, 140), brand: s(i.brand, 80), grade: i.grade in RANK ? i.grade : null, image: /^https:\/\//.test(i.image || '') ? s(i.image, 300) : '', basis: i.basis === 'ml' ? 'ml' : 'g', n: nn, cats: (Array.isArray(i.cats) ? i.cats : []).slice(-6).map(c => s(c, 60)), qty: Number.isInteger(i.qty) && i.qty > 0 && i.qty < 100 ? i.qty : 1, done: i.done === true, at: finite(i.at) ? i.at : 0, was: s(i.was, 140) };
}
export function addItem(list, item) { const c = cleanItem(item); if (!c) return list; const old = list.find(x => x.id === c.id); return old ? list.map(x => x.id === c.id ? { ...x, ...c, qty: x.done ? 1 : x.qty, done: false } : x) : [c, ...list].slice(0, 100); }
/** The whole trolley in one line: how many foods, how many are good for every day. Fresh foods count as such, foods without a grade are named apart. */
export function trolley(list) {
  const food = list.filter(i => i.kind !== 'note'), g = { A: 0, B: 0, C: 0, D: 0, E: 0, fresh: 0, none: 0 };
  for (const i of food) i.kind === 'fresh' ? g.fresh++ : i.grade ? g[i.grade]++ : g.none++;
  const known = food.length - g.none, good = g.A + g.B + g.fresh;
  return { n: food.length, left: list.filter(i => !i.done).length, g, good, known, share: known ? good / known : null };
}
/** Which foods to look for a better choice for first: what this person watches, then the lowest letters. */
export function swapOrder(list, me = cleanMe()) {
  const v = i => { let s = i.grade ? RANK[i.grade] : 0; const p = { basis: i.basis, nutrition: i.n }; for (const k of watchKeys(me)) if (bandOf(p, k) === 'high') s += 3; return s; };
  return list.filter(i => i.kind === 'pack' && !i.done && v(i) >= 3).sort((a, b) => v(b) - v(a)).slice(0, 6);
}
/** Lists of 108.8 and before: the swap list and the price basket become items of the one list, once. */
export function listFromOld(swaps, basket, at = 0) {
  let out = [];
  for (const b of Array.isArray(basket) ? basket : []) if (/^\d{8,14}$/.test(b?.barcode || '')) out = addItem(out, { kind: 'pack', ref: b.barcode, name: b.name, qty: b.quantity, at });
  for (const s of Array.isArray(swaps) ? swaps : []) if (/^\d{8,14}$/.test(s?.code || '')) out = addItem(out, { kind: 'pack', ref: s.code, name: s.name, brand: s.brand, grade: s.grade, was: s.forName, at: s.at || at });
  return out;
}

/* ---- the day ---- */
const at100 = (n, a) => { const o = {}; for (const k of NUTRIENTS) o[k] = finite(n?.[k]) ? n[k] * a / 100 : null; return o; };
export function eatPack(p, amount, { day, at, grade = null }) {
  if (!finite(amount) || amount < 1 || amount > 2000 || !p) return null;
  const c = cats(p), plant = /en:(fresh-|frozen-|canned-)?(vegetables|fruits)\b/.test(c) && !/jam|juice|candied|crisps|chips|dessert|sauce|syrup/.test(c), pulse = /en:(legumes|pulses|lentils|chickpeas|beans)\b/.test(c) && !/chips|crisps|butter|spread/.test(c);
  const group = /en:(fishes|seafood|canned-fishes)\b/.test(c) ? 'fish' : pulse ? 'pulse' : /en:nuts\b/.test(c) && !/spread|chocolate/.test(c) ? 'nuts' : '';
  return { id: 'd' + at.toString(36) + Math.random().toString(36).slice(2, 5), day, at, kind: 'pack', ref: String(p.barcode), name: String(p.name || '').slice(0, 140), brand: String(p.brand || '').slice(0, 80), grade: grade in RANK ? grade : null, amount: Math.round(amount * 10) / 10, unit: p.basis === 'ml' ? 'ml' : 'g', n: at100(p.nutrition, amount), own: ownSugars(p), plants: plant ? amount : 0, group };
}
export function eatFresh(f, amount, { day, at, name }) {
  if (!f || !finite(amount) || amount < 1 || amount > 2000) return null;
  return { id: 'd' + at.toString(36) + Math.random().toString(36).slice(2, 5), day, at, kind: 'fresh', ref: f.id, name, brand: '', grade: null, amount: Math.round(amount * 10) / 10, unit: f.unit || 'g', n: at100(f.n, amount), own: !f.free, plants: f.plant ? amount : 0, group: f.group || '' };
}
export function cleanEntry(e) {
  if (!e || typeof e !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(e.day || '') || typeof e.id !== 'string' || !finite(e.amount)) return null;
  const n = {}; for (const k of NUTRIENTS) n[k] = finite(e.n?.[k]) ? e.n[k] : null;
  return { id: e.id.slice(0, 40), day: e.day, at: finite(e.at) ? e.at : 0, kind: e.kind === 'fresh' ? 'fresh' : 'pack', ref: String(e.ref || '').slice(0, 80), name: String(e.name || '').slice(0, 140), brand: String(e.brand || '').slice(0, 80), grade: e.grade in RANK ? e.grade : null, amount: e.amount, unit: e.unit === 'ml' ? 'ml' : 'g', n, own: e.own === true, plants: finite(e.plants) ? e.plants : 0, group: ['fish', 'pulse', 'nuts', 'grain'].includes(e.group) ? e.group : '', src: e.src || 'day' };
}
/** The two older diaries, read as they are (never copied, never changed), so nothing a visitor logged before is lost. */
export function fromOldDiaries(log, daily) {
  const out = [];
  for (const r of Array.isArray(log) ? log : []) { const e = cleanEntry({ id: 'a' + r?.id, day: r?.day, at: r?.at, kind: 'pack', ref: r?.barcode, name: r?.name, brand: r?.brand, grade: r?.grade, amount: r?.amount, unit: r?.unit, n: r?.nutrients }); if (e) out.push({ ...e, src: 'log', key: r.id }); }
  for (const r of Array.isArray(daily) ? daily : []) { const a = finite(r?.grams) ? r.grams : 0, m = k => finite(r?.[k]) ? r[k] * a / 100 : null; const e = cleanEntry({ id: 'b' + r?.at + r?.gtin, day: r?.day, at: r?.at, kind: 'pack', ref: r?.barcode, name: r?.name, grade: r?.grade, amount: a, unit: r?.basis, n: a ? { kcal: m('kcal'), sugars: m('sugars'), salt: m('salt'), saturatedFat: m('sat'), protein: m('protein') } : {} }); if (e) out.push({ ...e, src: 'daily', key: r.at }); }
  return out;
}
export function dayTotals(entries) {
  const t = { n: entries.length, sugar: 0, own: 0, salt: 0, sat: 0, fiber: 0, protein: 0, kcal: 0, plants: 0, miss: { sugar: 0, salt: 0, sat: 0, fiber: 0, protein: 0, kcal: 0 } }; let pulses = 0;
  for (const e of entries) {
    const s = e.n.sugars; s === null ? t.miss.sugar++ : e.own ? t.own += s : t.sugar += s;
    for (const [k, v] of [['salt', e.n.salt], ['sat', e.n.saturatedFat ?? null], ['fiber', e.n.fiber], ['protein', e.n.protein], ['kcal', e.n.kcal]]) v === null ? t.miss[k]++ : t[k] += v;
    if (e.group === 'pulse') pulses += e.amount; else t.plants += e.plants;
  }
  t.pulse = pulses > 0; t.fish = entries.some(e => e.group === 'fish'); t.plants += Math.min(80, pulses);   // beans and lentils count once a day, however much is eaten (NHS 5 A Day)
  t.portions = Math.floor(t.plants / 80 * 2 + 0.05) / 2;
  return t;
}
const DAY = 864e5, utc = d => Date.parse(d + 'T12:00:00Z'), iso = ms => new Date(ms).toISOString().slice(0, 10);
export const shiftDay = (d, n) => iso(utc(d) + n * DAY);
/** Seven days ending on `day`. Days without notes are empty, not failures: they never lower a number. */
export function week(entries, day) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(day, i - 6)).map(d => { const e = entries.filter(x => x.day === d); return { day: d, n: e.length, ...(e.length ? dayTotals(e) : {}) }; });
  const inside = entries.filter(e => days.some(d => d.day === e.day)), on = g => new Set(inside.filter(e => e.group === g).map(e => e.day)).size, noted = days.filter(d => d.n);
  return { days, noted: noted.length, pulse: on('pulse'), fish: on('fish'), nuts: on('nuts'), portions: noted.length ? noted.reduce((a, d) => a + d.portions, 0) / noted.length : null };
}
/** One kind next step, never a scolding. */
export function nextStep(t, w, limits, me = cleanMe(), skip = []) {
  const pulse = w.pulse < 2 && !t.pulse && !skip.includes('pulse'), fish = w.fish < 2 && !t.fish && !skip.includes('fish');   // not on the very day it was eaten
  if (!t.n) return 'start';
  if (t.plants + 40 < limits.plants) return pulse && t.portions >= 2 ? 'pulse' : 'plant';
  if (t.salt > limits.salt) return 'salt'; if (pulse) return 'pulse'; if (fish) return 'fish'; return 'fine';
}
