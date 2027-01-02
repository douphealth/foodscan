/* The rules of the shelf, of the household and of the usual basket. Plain functions, no page and no storage: tested in qa/daily110.test.mjs.
 *
 * Ranking. Foods are compared only with foods of the same kind and the same measure (100 g or 100 ml). A food can be called the best only when
 *   1. nothing in it is on this person's "avoid" list, and with such a list its record answers the question,
 *   2. it has a Nutri-Score 2023 letter that was not held back, and
 *   3. sugar, salt and saturated fat are all stated (and whatever else this person watches).
 * Otherwise it stands apart with the name of what is missing. Order: first what this person watches, then the letter, then its points, then sugar, salt and saturated fat together.
 * No number is invented for it: the reasons shown are the differences themselves. Too close to tell is said as such. */
import { judge, bandOf, differences, finite, RANK, BANDS, cleanMe, watchKeys, cleanWords } from './fs-core-v119.mjs';
import { disagreements } from './domain-v119.mjs';

const BASICS = ['sugars', 'salt', 'saturatedFat'], LV = { low: 0, medium: 1, high: 2 };
/* Values that do not look right. Three tests: more than 100 g in 100 g (or a part larger than its whole), an energy that the other numbers cannot give, and a value far outside its kind of food.
 * The limits by kind are wide on purpose (checked against the Greek catalogue, tools/doubt-check.mjs): they catch a slipped comma, not an unusual recipe. [salt, sugars, fibre] in 100 g or ml. */
const WIDE = { milk: [0.6, 15, 3], kefir: [0.6, 16, 4], yogurt: [0.8, 22, 6], cream: [1, 12, 3], cheese: [9, 15, 8], 'plant-drink': [0.6, 12, 4], bread: [3.5, 25, 22], rusk: [4, 30, 25], croissant: [2.5, 40, 12], cracker: [5, 25, 25], cereal: [2.5, 50, 45], biscuit: [2.6, 60, 22], cake: [2.5, 65, 14], chocolate: [1.5, 75, 40], spread: [1.5, 75, 20], nutbutter: [2.5, 45, 20], honey: [0.5, 90, 3], jam: [0.5, 80, 8], pasta: [2.5, 12, 18], 'rice-grain': [3, 15, 20], juice: [0.5, 20, 4], soda: [0.4, 16, 2], energy: [0.6, 18, 2], tea: [0.4, 14, 2], water: [0.5, 9, 1], beer: [0.3, 12, 2], oil: [0.3, 1, 1], butter: [3.5, 8, 20], tomato: [4, 20, 8], fish: [12, 12, 6], meat: [5, 15, 8], ham: [7, 12, 8], pulse: [3, 15, 35], fruit: [1, 30, 15], vegetable: [6, 20, 20], nut: [4, 45, 20], 'ice-cream': [1, 45, 12], dessert: [1.5, 50, 10], 'coffee-tea': [3, 75, 45] };
/** [{ k, why }]; k is '*' when the numbers together do not fit and we cannot tell which one is wrong. */
export function doubts(p, family = '') {
  const n = p?.nutrition || {}, out = [], has = k => finite(n[k]), g = ['fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'];
  for (const k of g) if (has(k) && n[k] > 100) out.push({ k, why: 'over100' });
  if (has('saturatedFat') && has('fat') && n.saturatedFat > n.fat + 0.5) { out.push({ k: 'saturatedFat', why: 'part' }); out.push({ k: 'fat', why: 'part' }); }
  if (has('sugars') && has('carbohydrates') && n.sugars > n.carbohydrates + 0.5) { out.push({ k: 'sugars', why: 'part' }); out.push({ k: 'carbohydrates', why: 'part' }); }
  if (['fat', 'carbohydrates', 'protein', 'salt'].reduce((a, k) => a + (has(k) ? n[k] : 0), 0) > 105 || ['fat', 'carbohydrates', 'protein', 'salt', 'fiber'].reduce((a, k) => a + (has(k) ? n[k] : 0), 0) > 112) out.push({ k: '*', why: 'sum' });
  if (has('kcal') && has('fat') && has('carbohydrates') && has('protein')) {
    const low = n.fat * 9 + n.carbohydrates * 4 + n.protein * 4, high = low + (has('fiber') ? n.fiber * 2 : 60), text = String(p.ingredients || '') + (p.additives || []).join(' '), polyol = /e4(20|21)|e9(53|6[5-8])|maltitol|sorbitol|xylitol|erythritol|μαλτιτόλη|σορβιτόλη|ξυλιτόλη|ερυθριτόλη/i.test(text) || (['', 'sweets', 'chocolate', 'biscuit', 'bar'].includes(family) && has('sugars') && n.sugars < n.carbohydrates * 0.1 && n.kcal >= n.fat * 9 + n.protein * 4 + n.carbohydrates * 2), slack = Math.max(40, n.kcal * 0.2);
    if (n.kcal > 905 || (n.kcal < low - slack && !polyol) || (n.kcal > high + slack && !['beer'].includes(family) && !/αλκοόλ|alcohol|κρασί|wine|rum/i.test(text))) out.push({ k: '*', why: 'energy' });
  } else if (has('kcal') && n.kcal > 905) out.push({ k: 'kcal', why: 'energy' });
  const w = WIDE[family], dry = ['milk', 'plant-drink', 'juice', 'soda', 'tea', 'energy'].includes(family) && has('kcal') && n.kcal > 120; /* powder or condensed: another food */ if (w && !dry) ['salt', 'sugars', 'fiber'].forEach((k, i) => { if (has(k) && n[k] > w[i] && !out.some(o => o.k === k)) out.push({ k, why: 'kind' }); });
  return p?.own ? out.filter(o => o.why !== 'kind') : out;
}
/** Numbers of the source that contradict each other (added sugar above all sugar, salt against sodium, kJ against kcal): the rule is in the engine. The source's own letter stays and is marked; such a food is never ranked, never "better". */
export const clashes = p => p?.clash || disagreements(p);
/** The food without the numbers that do not look right: an answer never rests on them. */
export const trusted = (p, d) => { if (!p || !d?.length) return p; const all = d.some(x => x.k === '*'), n = {}; for (const k in p.nutrition || {}) n[k] = all || d.some(x => x.k === k) ? null : p.nutrition[k]; return { ...p, nutrition: n, clash: clashes(p) }; };
export const watched = me => [...watchKeys(me), ...(me?.needs?.includes('muscle') ? ['protein'] : [])];
/** What keeps a food out of the ranking for this person: list of { why, k }. Empty = it can be ranked. */
export function gaps(x, me = cleanMe()) {
  const n = x.product?.nutrition || {}, out = [];
  const clash = clashes(x.product), odd = x.doubts?.length ? x.doubts : [...(x.doubts || doubts(x.product, x.family)), ...clash];
  if (x.verdict?.tone === 'stop') return [{ why: 'stop' }]; if (x.verdict?.label?.state === 'traces') return [{ why: 'traces' }];
  if (x.verdict?.label?.state === 'unknown') out.push({ why: 'label' });
  if (x.held) out.push({ why: 'held' }); else if (!(x.grade in RANK)) out.push({ why: 'grade' });
  // one strange number is enough to keep the food out of the order: the letter was worked out from it too
  if (odd.length) { out.length = 0; out.push({ why: 'odd', k: odd[0].k, ...(clash.length && { clash: true }) }); return out; }
  for (const k of new Set([...BASICS, ...watched(me)])) if (!finite(n[k])) out.push({ why: 'number', k });
  return out;
}
const load = p => BASICS.reduce((a, k) => a + p.nutrition[k] / (BANDS[p.basis] || BANDS.g)[k][1], 0);
/* How much of what this person watches: low 0, medium 1, high 2. "Medium" is wide (5 to 22.5 g of sugar), so its upper half counts half a step more: 5 g and 20 g are not the same to somebody who watches sugar. */
const level = (p, k) => { if (k === 'protein') return (p.nutrition.protein >= 12 ? 0 : p.nutrition.protein >= 6 ? 1 : 2) * 0.5; const b = bandOf(p, k), t = (BANDS[p.basis] || BANDS.g)[k]; return (LV[b] ?? 2) + (b === 'medium' && p.nutrition[k] > (t[0] + t[1]) / 2 ? 0.5 : 0); };
function order(a, b, me) {
  const w = watched(me), lv = x => w.reduce((s, k) => s + level(x.product, k), 0);
  const less = w.reduce((s, k) => s || (k === 'protein' ? b.product.nutrition[k] - a.product.nutrition[k] : a.product.nutrition[k] - b.product.nutrition[k]), 0); // same level, same letter: the one with less of it
  return lv(a) - lv(b) || RANK[a.grade] - RANK[b.grade] || less || (finite(Math.abs(a.score)) && finite(Math.abs(b.score)) && a.score !== null && b.score !== null ? a.score - b.score : 0) || load(a.product) - load(b.product);
}
/** Too close to call: the same letter, the same level of what is watched, and sugar, salt and saturated fat within a tenth. */
function near(a, b, me) { if (a.grade !== b.grade) return false; for (const k of watched(me)) if (k !== 'protein' && level(a.product, k) !== level(b.product, k)) return false; const x = load(a.product), y = load(b.product); return Math.abs(x - y) <= Math.max(0.04, 0.1 * Math.max(x, y)); }

/** items: [{ product, grade, score, held, verdict, family }] in the order they were seen. Gives groups, the newest first. */
export function rankShelf(items, me = cleanMe()) {
  const groups = new Map();
  items.forEach((x, i) => { const key = x.family ? `${x.family}:${x.product.basis === 'ml' ? 'ml' : 'g'}` : `?:${x.product.barcode}`; if (!groups.has(key)) groups.set(key, { key, family: x.family || '', items: [], last: 0 }); const g = groups.get(key); g.items.push(x); g.last = Math.max(g.last, x.at ?? i); });
  return [...groups.values()].sort((a, b) => b.last - a.last).map(g => {
    const all = g.items.map(x => ({ ...x, gaps: gaps(x, me) })), ranked = all.filter(x => !x.gaps.length).sort((a, b) => order(a, b, me)), apart = all.filter(x => x.gaps.length).sort((a, b) => (a.gaps[0].why === 'stop') - (b.gaps[0].why === 'stop'));
    ranked.forEach((x, i) => { x.place = i && near(ranked[i - 1], x, me) ? ranked[i - 1].place : i + 1; });
    const tie = ranked.length > 1 && ranked[1].place === 1, best = ranked.length > 1 && !tie ? ranked[0] : null;
    return { ...g, items: [...ranked, ...apart], ranked, apart, best, tie, why: best ? whyBest(best, ranked[1], me) : [], low: best ? RANK[best.grade] >= 3 || best.verdict?.tone === 'care' : false };
  });
}
/** Why the first is ahead of the second: at most two differences in its favour and one against, for 100 g or ml. */
export function whyBest(a, b, me = null) { const w = watched(me).map(k => ({ sugars: 'sugar', saturatedFat: 'sat' })[k] || k), d = differences(b.product, a.product, 100).sort((x, y) => w.includes(y.key) - w.includes(x.key)); return [...d.filter(x => x.better).slice(0, 2), ...d.filter(x => !x.better).slice(0, 1)]; }

/* ---- the household ---- */
const AVOID = ['gluten', 'milk', 'eggs', 'nuts', 'peanuts', 'soy', 'fish', 'crustaceans', 'molluscs', 'sesame', 'celery', 'mustard', 'lupin', 'sulphites', 'seed_oil', 'sweeteners', 'azo_dyes', 'pork', 'alcohol'];
export function cleanPerson(p) {
  if (!p || typeof p !== 'object') return null; const name = String(p.name ?? '').replace(/[<>\u0000-\u001f]/g, ' ').trim().slice(0, 24); if (!name || typeof p.id !== 'string' || !p.id) return null;
  const m = cleanMe(p); return { id: p.id.slice(0, 20), name, needs: m.needs, age: m.age, kcal: false, avoids: AVOID.filter(k => Array.isArray(p.avoids) && p.avoids.includes(k)), diet: ['vegetarian', 'vegan'].includes(p.diet) ? p.diet : 'none', ...(cleanWords(p.words).length && { words: cleanWords(p.words) }) };
}
export const cleanPeople = v => (Array.isArray(v?.people) ? v.people : []).map(cleanPerson).filter(Boolean).slice(0, 7);
/** The same food for each person at home. check(product, rules) is the existing allergen and diet check. */
export const forEach = (people, { product, grade, held, check }) => people.map(p => ({ person: p, verdict: judge({ product, grade, held, me: p, check: check(product, { avoids: p.avoids, diet: p.diet, country: p.country, words: p.words }) }) }));

/* ---- what is usually bought ---- */
export function cleanBought(v) {
  const out = []; for (const b of Array.isArray(v?.items) ? v.items : []) { if (!/^\d{8,14}$/.test(b?.code || '') || !Array.isArray(b.on)) continue; const n = {}; for (const k of ['sugars', 'salt', 'saturatedFat', 'fiber', 'protein', 'kcal']) n[k] = finite(b.n?.[k]) ? b.n[k] : null;
    out.push({ code: b.code, name: String(b.name || '').slice(0, 140), brand: String(b.brand || '').slice(0, 80), image: /^https:\/\//.test(b.image || '') ? b.image.slice(0, 300) : '', grade: b.grade in RANK ? b.grade : null, family: String(b.family || '').slice(0, 30), basis: b.basis === 'ml' ? 'ml' : 'g', n, on: b.on.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-24) }); }
  return out.filter(b => b.on.length).slice(0, 200);
}
/** One purchase: the same food twice on one day counts once. */
export function buy(list, item, day) {
  const old = list.find(b => b.code === item.code), on = [...new Set([...(old?.on || []), day])].sort().slice(-24), c = cleanBought({ items: [{ ...item, on }] })[0]; if (!c) return list;
  return [c, ...list.filter(b => b.code !== item.code)].slice(0, 200);
}
export const unbuy = (list, code, day) => list.map(b => b.code === code ? { ...b, on: b.on.filter(d => d !== day) } : b).filter(b => b.on.length);
/** Bought on two days or more, most often first, then most recent. */
export const usual = list => list.filter(b => b.on.length >= 2).sort((a, b) => b.on.length - a.on.length || (b.on.at(-1) < a.on.at(-1) ? -1 : 1));
/** What the label says now against what it said when it was bought last. Small rounding is not a change. */
export function changed(b, p) {
  if (!b || !p || String(p.barcode) !== b.code || p.own) return []; const out = [];
  for (const [k, min] of [['sugars', 1], ['salt', 0.15], ['saturatedFat', 0.6], ['fiber', 1]]) { const x = b.n[k], y = p.nutrition?.[k]; if (finite(x) && finite(y) && Math.abs(x - y) >= Math.max(min, x * 0.12)) out.push({ k, from: x, to: y, better: k === 'fiber' ? y > x : y < x }); }
  return out;
}
/** Is the food in the hand better than what this person usually takes of the same kind? Uses the same ranking as the shelf; null when it cannot be said. */
export function againstUsual(x, list, me = cleanMe()) {
  if (!x?.family) return null; const mine = list.filter(b => b.family === x.family && b.code !== String(x.product.barcode) && b.basis === (x.product.basis === 'ml' ? 'ml' : 'g')).sort((a, b) => b.on.length - a.on.length)[0]; if (!mine) return null;
  const p = { barcode: mine.code, name: mine.name, brand: mine.brand, basis: mine.basis, nutrition: mine.n, categories: [] }, y = { product: p, grade: mine.grade, score: null, held: false, family: x.family, verdict: judge({ product: p, grade: mine.grade, me }) };
  const g = rankShelf([{ ...x, score: null }, y], me)[0]; if (!g?.best) return null; return { usual: mine, better: g.best.product.barcode === x.product.barcode, why: g.why };
}

/** The one place where a later release may add "read the whole shelf from one photo". A reader takes a picture and answers with [{ code, x, y, sure }]; none is registered and nothing is called. */
let shelfReader = null; export const setShelfReader = r => { shelfReader = typeof r?.read === 'function' ? r : null; }; export const shelfReaderReady = () => !!shelfReader;
