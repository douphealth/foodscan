/* The quickest honest record of a food, then the newest one; and the visitor's own corrections, which stay on this device.
 * Order for a known food: what this device keeps -> the bundled catalogue (a file per 32nd of the codes, about 90 ms) -> the live record. The first is shown at once with its own date; the live one
 * replaces it when it says something else. A correction made here wins over both, is always marked as the visitor's own, and is never sent anywhere. */
import { d as lookup, peekProduct } from './chunk-BIWX2LG4-v119.js';
import { t as stored } from './chunk-JOUXBJOG-v119.js';
import { q as stale, j as validCode } from './chunk-6K6QREZY-v119.js';
import { marketCatalogue } from './market-catalogue-v119.mjs';
import { parseProduct } from './domain-v119.mjs';
import { gradeFromLabel } from '../prices/label-reader-v85.mjs';

export const FIX_KEY = 'foodscan:fix:v1';
const N = ['kj', 'kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'];
const TAG = { kj: 'energy-kj', kcal: 'energy-kcal', fat: 'fat', saturatedFat: 'saturated-fat', carbohydrates: 'carbohydrates', sugars: 'sugars', fiber: 'fiber', protein: 'proteins', salt: 'salt' };
export const KINDS = { general: [], beverage: ['en:beverages'], water: ['en:beverages', 'en:waters', 'en:unsweetened-beverages'], cheese: ['en:dairies', 'en:cheeses'], fat: ['en:fats', 'en:vegetable-oils'], nuts: ['en:nuts'] };
const fin = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const read = () => { try { const v = JSON.parse(localStorage.getItem(FIX_KEY) || 'null'); return v && typeof v.items === 'object' && v.items ? v.items : {}; } catch { return {}; } };
const write = items => { try { localStorage.setItem(FIX_KEY, JSON.stringify({ v: 1, items })); return true; } catch { globalThis.dispatchEvent?.(new CustomEvent('fs:full')); return false; } };

/** Only what a label can say: numbers per 100 g or ml, a name, the ingredient list, the kind of food. */
export function cleanFix(f) {
  if (!f || typeof f !== 'object') return null; const n = {}; for (const k of N) if (fin(f.n?.[k])) n[k] = Math.round(f.n[k] * 1000) / 1000;
  const t = (v, m) => String(v ?? '').replace(/[<>\u0000-\u001f]/g, ' ').trim().slice(0, m), ing = t(f.ingredients, 3000), name = t(f.name, 140);
  const asKind = f.asKind === true && f.kind in KINDS; if (!Object.keys(n).length && !ing && !name && !asKind) return null;
  return { at: fin(f.at) ? f.at : Date.now(), how: f.how === 'photo' ? 'photo' : 'typed', n, ingredients: ing, name, brand: t(f.brand, 80), basis: f.basis === 'ml' ? 'ml' : 'g', kind: f.kind in KINDS ? f.kind : 'general', fvl: fin(f.fvl) && f.fvl <= 100 ? f.fvl : null, whole: f.whole === true, ...(asKind ? { asKind: true } : {}) };
}
export const fixOf = code => cleanFix(read()[String(code)]) || null;
export function setFix(code, f) { const c = cleanFix(f), items = read(); if (!c) return false; items[String(code)] = c; const keys = Object.keys(items); if (keys.length > 300) for (const k of keys.sort((a, b) => (items[a].at || 0) - (items[b].at || 0)).slice(0, keys.length - 300)) delete items[k]; return write(items); }
export function dropFix(code) { const items = read(); delete items[String(code)]; return write(items); }
export const fixes = () => Object.entries(read()).map(([code, f]) => ({ code, ...cleanFix(f) })).filter(x => x.n);

/** Numbers that cannot be true for 100 g or 100 ml. Said to the person who types them, before anything is saved. */
export function impossible(n) {
  const out = [], g = ['fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'], has = k => fin(n?.[k]);
  for (const k of g) if (has(k) && n[k] > 100) out.push({ why: 'over100', k });
  if (has('saturatedFat') && has('fat') && n.saturatedFat > n.fat + 0.15) out.push({ why: 'part', k: 'saturatedFat', of: 'fat' });
  if (has('sugars') && has('carbohydrates') && n.sugars > n.carbohydrates + 0.15) out.push({ why: 'part', k: 'sugars', of: 'carbohydrates' });
  const sum = ['fat', 'carbohydrates', 'protein', 'salt', 'fiber'].reduce((a, k) => a + (has(k) ? n[k] : 0), 0); if (sum > 104) out.push({ why: 'sum' });
  const kcal = has('kcal') ? n.kcal : has('kj') ? n.kj / 4.184 : null; if (kcal !== null && kcal > 905) out.push({ why: 'energy' });
  if (kcal !== null && has('fat') && has('carbohydrates') && has('protein')) { const e = n.fat * 9 + n.carbohydrates * 4 + n.protein * 4 + (has('fiber') ? n.fiber * 2 : 0); if (Math.abs(e - kcal) > Math.max(45, kcal * 0.25) && !out.length) out.push({ why: 'mismatch' }); }
  if (has('kj') && has('kcal') && n.kcal > 5 && Math.abs(n.kj / n.kcal - 4.184) > 0.5) out.push({ why: 'units' });
  return out;
}
/** A food made only from what its owner wrote. Goes through the same reading and the same Nutri-Score 2023 rules as every other record. */
export function ownProduct(code, f) {
  const nutriments = {}; for (const k of N) if (fin(f.n[k])) nutriments[TAG[k] + '_100g'] = f.n[k]; if (!fin(f.n.kcal) && fin(f.n.kj)) nutriments['energy-kcal_100g'] = Math.round(f.n.kj / 4.184); if (fin(f.fvl)) nutriments['fruits-vegetables-legumes-estimate-from-ingredients_100g'] = f.fvl;
  const p = parseProduct({ status: 1, code, product: { code, product_name: f.name || '', brands: f.brand || '', lang: 'el', categories_tags: KINDS[f.kind], ingredients_text: f.ingredients || '', nutriments, nutrition_data_per: f.basis === 'ml' ? '100ml' : '100g', last_modified_t: Math.floor(f.at / 1000), countries_tags: ['en:greece'] } }, code);
  return { ...p, basis: f.kind === 'beverage' || f.kind === 'water' ? 'ml' : f.basis, provenance: 'own', own: { at: f.at, how: f.how, keys: Object.keys(f.n), all: true, kind: f.kind, fvl: f.fvl }, fetchedAt: f.at, sourceModified: f.at };
}
/** A record with the visitor's corrections laid over it. The source's letter belonged to other numbers, so it goes and the grade is worked out again. */
export function withFix(p, f = fixOf(p?.barcode)) {
  if (!p || !f || p.own) return p; if (f.whole) return { ...ownProduct(p.barcode, { ...f, name: f.name || p.name, brand: f.brand || p.brand }), image: p.image, quantity: p.quantity, categories: p.categories?.length ? p.categories : KINDS[f.kind], labels: p.labels, stores: p.stores };
  const only = f.asKind && !Object.keys(f.n).length && !f.ingredients && !f.name; if (only && p.nutriScore) return p; // the source has a letter by now: it is the one that counts
  const nutrition = { ...p.nutrition, ...f.n }, moved = f.asKind || Object.keys(f.n).some(k => p.nutrition?.[k] !== f.n[k]); if (fin(f.n.kj) && !fin(f.n.kcal)) nutrition.kcal = Math.round(f.n.kj / 4.184); if (fin(f.n.kcal) && !fin(f.n.kj)) nutrition.kj = Math.round(f.n.kcal * 4.184); if (fin(f.n.salt)) nutrition.sodium = f.n.salt / 2.5 * 1000;
  return { ...p, name: f.name || p.name, nameMissing: p.nameMissing && !f.name, ingredients: f.ingredients || p.ingredients, nutrition, ...(moved ? { nutriScore: null, nutriScoreValue: null, nutriScoreData: p.nutriScoreData ? { ...p.nutriScoreData, components: undefined, grade: undefined, score: undefined } : null, nutriScoreConflict: false, qualityWarnings: [], nutritionInvalid: false } : {}), own: { at: f.at, how: f.how, keys: [...Object.keys(f.n), ...(f.ingredients ? ['ingredients'] : []), ...(f.name ? ['name'] : [])], all: false, moved, fvl: f.fvl, ...(f.asKind ? { kind: f.kind, onlyKind: only } : {}) }, ...(f.asKind && ['beverage', 'water'].includes(f.kind) ? { basis: 'ml' } : {}) };
}

/** The letter for a food with the visitor's own numbers: the existing Nutri-Score 2023 rules for labels. What the label does not say is not guessed: if it could change the letter, there is a range and no letter. */
export function gradeOwn(p) {
  const c = (p.categories || []).join(' '), kind = p.own?.kind && p.own.kind !== 'general' ? p.own.kind : /en:(waters|spring-waters|mineral-waters)\b/.test(c) && !/flavoured|sweetened/.test(c) ? 'water' : p.basis === 'ml' || /en:beverages\b/.test(c) ? 'beverage' : /en:cheeses\b/.test(c) ? 'cheese' : /en:(fats|vegetable-oils|olive-oils|butters|margarines|nuts|seeds)\b/.test(c) ? 'fat' : 'general', n = p.nutrition || {};
  const r = gradeFromLabel({ kj: n.kj ?? null, kcal: n.kcal ?? null, fat: n.fat ?? null, sat: n.saturatedFat ?? null, carbs: n.carbohydrates ?? null, sugars: n.sugars ?? null, fibre: n.fiber ?? null, protein: n.protein ?? null, salt: n.salt ?? null }, { kind: kind === 'nuts' ? 'fat' : kind, fvlBand: (p.own?.fvl ?? 0) > 80 ? 'gt80' : (p.own?.fvl ?? 0) > 60 ? 'b60' : (p.own?.fvl ?? 0) > 40 ? 'b40' : 'le40', sweeteners: (p.additives || []).some(a => /e9(?:50|51|52|54|55|57|59|60|61|62|69)/i.test(String(a?.id || a?.key || a))) });
  return { status: r.ok && r.grade ? 'estimated' : 'missing', grade: r.ok ? r.grade : null, score: r.ok ? r.score : null, range: r.ok && !r.grade ? r.range : null, missing: r.missing || [], confidence: 'own', caveats: [], reasons: [], anatomy: null, own: true };
}

const old = p => !p || p.partial || stale(p) || Date.now() - (p.fetchedAt || 0) > 7 * 864e5;
/** What can be shown now, without the network: { product, from: 'own' | 'kept' | 'catalogue' } or null. */
export async function first(code, { country = 'greece' } = {}) {
  const kept = peekProduct(code) || stored(code); if (kept && !old(kept)) return { product: withFix(kept), from: 'kept' };
  let c = null; if (country === 'greece' || country === 'cyprus' || !country) try { const r = await marketCatalogue.product(code, { country: 'greece' }); c = r?.product || r || null; } catch {}
  if (c?.barcode && !c.partial) return { product: withFix(c), from: 'catalogue' };
  if (kept) return { product: withFix(kept), from: 'kept', old: true };
  const f = fixOf(code); return f ? { product: ownProduct(code, f), from: 'own' } : null;
}
/** The newest record; a food the database does not have is answered from the visitor's own label, when there is one. */
export async function newest(code, { signal } = {}) {
  try { const r = await lookup(code, { signal }); return { ...r, product: withFix(r.product) }; } catch (e) { const f = e?.code === 'not_found' && fixOf(code); if (f) return { product: ownProduct(code, f), via: 'own', cache: 'none' }; throw e; }
}
export { validCode };
