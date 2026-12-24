/* One better choice that can be found on the shelf here. The rows come from the existing swap search (prices/swaps-work-v108.mjs, Greek catalogue, in a worker) or,
 * elsewhere, from the existing alternatives engine; then each candidate's full record is read and checked for this person before it is shown. */
import { d as lookup, e as find } from './chunk-BIWX2LG4-v117.js';
import { assess } from './fs-ui-v117.js';
import { k as marketOf, o as check } from './chunk-TTXUOT36-v117.js';
import { swapScore, readableName, RANK, GLUTEN_FREE } from './fs-core-v117.mjs';
import { me, profile, people } from './fs-store-v117.mjs'; import { fitsAll, silent, avoided } from './fs-must-v117.mjs';
import { b as lang } from './chunk-6K6QREZY-v117.js';
const INDEX = '/assets/swaps-off-csv-2026-12-08.json?v=108';
let worker = null, seq = 0; const wait = new Map();
function search(target) {
  try {
    if (!worker) { worker = new Worker('/prices/swaps-work-v108.mjs', { type: 'module' }); worker.onmessage = e => { wait.get(e.data?.id)?.(e.data); wait.delete(e.data?.id); }; worker.onerror = () => { for (const f of wait.values()) f(null); wait.clear(); worker = null; }; }
    const id = ++seq; return new Promise(r => { wait.set(id, r); setTimeout(() => { wait.delete(id); r(null); }, 12000); worker.postMessage({ id, url: INDEX, target }); });
  } catch { return Promise.resolve(null); }
}
export const inGreece = () => marketOf(profile()) === 'greece';
export const warm = () => { if (inGreece() && typeof Worker !== 'undefined') try { if (!worker) search({ code: '0', name: '', categories: [], grade: 'A', kind: 'general' }); } catch {} };
/** Recorded shelf prices for up to 5 barcodes a question: { code: { price, retailer, date, current } }. Greece only; nothing is estimated. */
const prices = new Map();
export async function peek(codes, signal) {
  const out = {}, ask = []; for (const c of [...new Set(codes)]) prices.has(c) ? prices.get(c) && (out[c] = prices.get(c)) : ask.push(c);
  if (!inGreece()) return out;
  for (let i = 0; i < ask.length; i += 5) {
    const part = ask.slice(i, i + 5);
    try {
      const r = await fetch(`/api/prices/peek?codes=${part.join(',')}&market=GR`, { signal, headers: { accept: 'application/json' } }); if (!r.ok) continue;
      const j = await r.json(), items = Array.isArray(j.items) ? j.items : Object.values(j.items || {});
      for (const c of part) { const it = items.find(x => String(x?.code || x?.barcode) === c), o = it?.best || it?.latest, v = o && Number(o.price) > 0 ? { price: Number(o.price), currency: it.currency || o.currency || 'EUR', shop: String(o.retailer || o.store || ''), date: o.date || '', now: !!it.best, unit: o.unitPrice || null } : null; prices.set(c, v); if (v) out[c] = v; }
    } catch (e) { if (signal?.aborted) throw e; }
  }
  return out;
}
/** What to type for the same food without gluten, in the shopper's language. '' when we do not know a good word. */
export function GF(p) {
  if (!profile().avoids.includes('gluten')) return ''; const c = (p.categories || []).join(' '), el = lang() === 'el', w = GLUTEN_FREE.find(x => x[0].test(c));
  return w ? (el ? `${w[2]} χωρίς γλουτένη` : `gluten free ${w[1]}`) : '';
}
/** Offered instead of a food somebody cannot eat: its ingredients must be on record and, for gluten, the package itself must claim gluten-free (EU 828/2014). */
const names = (p, r) => String(p.ingredients || '').length > 8 && (!r.avoids.includes('gluten') || (p.labels || []).some(l => /gluten-free|no-gluten/.test(l)));
const memo = new Map();
/** Up to `max` better choices, best first: [{ product, grade, check, price }]. Empty when nothing passes: the screen then says so. */
export async function better(base, { signal, max = 1 } = {}) {
  const a = assess(base), grade = a.grade, person = me(), rules = profile(), key = [base.barcode, grade, JSON.stringify(person), JSON.stringify(rules), JSON.stringify(people())].join('|');
  if (memo.has(key)) return memo.get(key).slice(0, max);
  const clash = check(base, rules).conflicts?.some(c => c.via !== 'traces') || false;
  if (!(grade in RANK) && !clash) return [];
  let rows = [];
  if (inGreece() && grade in RANK && grade !== 'A' && !clash) {
    const D = await import('./domain-v117.mjs'), k = D.ns23Kinds(base), found = await search({ code: base.barcode, name: base.name, brand: String(base.brand || '').split(',')[0], categories: base.categories || [], pnns: base.pnns || '', family: base.family || '', kind: k.kinds?.[0] || 'general', grade, estimate: null });
    rows = (found?.res?.ok ? found.res.swaps : []).filter(x => readableName(x.row.name, lang())).map(x => ({ code: x.row.code, sim: x.sim })).slice(0, 5);
  }
  const passes = async list => { const full = await Promise.all(list.map(async r => { try { return { product: r.product || (await lookup(r.code, { signal })).product, sim: r.sim }; } catch (e) { if (signal?.aborted) throw e; return null; } })), ok = full.filter(Boolean), tags = await peek(ok.map(x => String(x.product.barcode)), signal).catch(() => ({}));
    return ok.map(({ product, sim }) => { const g = assess(product).grade, c = check(product, rules), price = tags[product.barcode] || null, score = swapScore({ base, baseGrade: grade, cand: product, grade: g, check: c, me: person, sim, price, lang: lang(), fits: clash }); if ((clash || silent(base)) && !names(product, { avoids: avoided() })) return null; if (!fitsAll(product)) return null; return score === null ? null : { product, grade: g, check: c, price, score }; }).filter(Boolean).sort((x, y) => y.score - x.score); };
  // Two or three records first; the rest are asked only when none of those is good enough. The food database is shared: we ask gently.
  const step = async list => { const first = max > 1 ? 3 : 2, a = await passes(list.slice(0, first)); return a.length || list.length <= first ? a : passes(list.slice(first)); };
  let out = rows.length ? await step(rows) : [];
  if (!out.length) { try { const { e: engine } = await import('./chunk-57E5ZLYU-v117.js'); const r = await engine(base, rules, { signal, country: marketOf(rules) }), list = [...(r.better || []), ...(r.peers || [])].map(x => ({ product: x.product, sim: 0.6 })).filter(x => x.product).slice(0, 5); if (list.length) out = await step(list); } catch (e) { if (signal?.aborted) throw e; } }
  if (!out.length && clash && GF(base)) { try { const r = await find(GF(base), { signal, full: true }), list = r.products.filter(x => x.barcode !== base.barcode && readableName(x.name, lang())).map(product => ({ product, sim: 0.5 })).slice(0, 12); if (list.length) out = await passes(list); } catch (e) { if (signal?.aborted) throw e; } }
  memo.set(key, out); return out.slice(0, max);
}
