/* Everything heavy about finding a food, away from the page: the better choices (one small file per country and kind) and the search in one country's foods.
 * Opening a country's search takes 0.2 to 0.7 s on a computer, so it would freeze a phone's page. The answers are plain data. The same functions run without a worker too (fs-find). */
import { findChoices, loader } from './choices-v119.mjs';
import { judgeSwap, kindOf, sameKind, clearRecord } from './better-rules-v119.mjs';
import { openSearch, searchPath } from './search-light-v119.mjs';
import { alike, WEAK } from './fs-alike-v119.mjs';
const limit = ms => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined), load = loader((u, o) => fetch(u, { ...o, signal: limit(10000) }));
/** Better choices from the country's file. In the weak kinds only a food of the same type and form stays; when none does, there is no comparison (never "nothing better"). */
export async function choices({ base, max = 24, ...o }) {
  const r = await findChoices(base, { ...o, load, max: 400 }), weak = WEAK.has(r.group); if (weak && r.offers.length) { r.offers = r.offers.filter(x => alike(base, x.product, r.group)).map(x => ({ ...x, similar: true })); if (!r.offers.length) return { ...r, state: 'no-comparison', reason: 'type or form', offers: [] }; r.state = r.offers[0].step === 'clear' ? 'better' : 'small-step'; }
  return { ...r, offers: r.offers.slice(0, max) };
}
/** The second step's foods (the live search) by the same rules. clash: the food in the hand has something this person must not eat, so the same kind without it is enough. */
export const judge = ({ base, list, clash = false, country = '', baseGrade = null }) => list.map(({ product, grade }) => { const g = kindOf(base).group, near = !WEAK.has(g) || alike(base, product, g); return clash ? sameKind(base, product).ok && clearRecord(product).ok : near && judgeSwap(base, product, { country, baseGrade, grade }).ok; }).map(ok => ({ ok, similar: WEAK.has(kindOf(base).group) }));
const books = new Map();
/** One country's foods, opened once. */
export function book(country) {
  if (!books.has(country)) { const job = (async () => { const r = await fetch(searchPath(country), { signal: limit(25000) }); if (!r.ok) throw new Error('http ' + r.status); return openSearch(await r.json()); })(); books.set(country, job); job.catch(() => books.delete(country)); }
  return books.get(country);
}
/** best: the letters first, among the 80 foods that fit the words best. */
export async function search({ country, q, offset = 0, limit = 24, best = false }) {
  const b = await book(country); if (!best) return b.search(q, { limit, offset });
  const r = b.search(q, { limit: 80 }), at = p => 'ABCDE'.indexOf(p.grade || 'x') + 1 || 9; return { ...r, total: r.products.length, products: r.products.map((p, i) => [p, i]).sort((x, y) => at(x[0]) - at(y[0]) || x[1] - y[1]).map(x => x[0]).slice(offset, offset + limit) };
}
export const warm = async ({ country }) => { await book(country); return true; };
export const JOBS = { choices, judge, search, warm };
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') self.onmessage = async e => { const { id, job, data } = e.data || {}; try { self.postMessage({ id, ok: true, value: await JOBS[job](data) }); } catch (x) { self.postMessage({ id, ok: false, error: String(x?.message || x).slice(0, 120) }); } };
