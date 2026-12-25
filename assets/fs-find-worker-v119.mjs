/* Everything heavy about finding a food, away from the page: the better choices (one small file per country and kind) and the search in one country's foods.
 * Opening a country's search takes 0.2 to 0.7 s on a computer, so it would freeze a phone's page. The answers are plain data. The same functions run without a worker too (fs-find). */
import { findChoices, loader, openFile, choose, pathOf, homeOf, MARKETS } from './choices-v119.mjs';
import { judgeSwap, kindOf, sameKind, clearRecord, soldIn } from './better-rules-v119.mjs';
import { openSearch, searchPath } from './search-light-v119.mjs';
import { alike, near as nearly, WEAK } from './fs-alike-v119.mjs';
import { bookPath, findable, fame, like, SWAPS, plainEnough, onlyNuts, tierOf } from './fs-findable-v119.mjs';
const limit = ms => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined), load = loader((u, o) => fetch(u, { ...o, signal: limit(10000) }));
/* How easy a food of this country is to find: Greece has a book of its own (recorded prices), the others count look-ups in the choices files. No book on the server: null, and nothing is refused for it. */
const bookOf = async country => { const p = bookPath(country); if (!p) return null; const b = await load(p); if (b && (b.schema !== 1 || !b.foods || !b.pure)) throw new TypeError('find file'); return b; };
/* clash: the food in the hand has something this person must not eat. Then a food that is hard to find, or of another sort, is not refused: it stands behind all the others. */
const ranker = (base, country, book, clash = false) => (c, group) => { const f = findable(c, country, book), least = clash ? 0.1 : 0; return f && { like: Math.max(like(base, c, group), least), tier: Math.max(tierOf(c, f), least), fame: fame(f) }; };
/* Nothing of the kind is clearly better and easy to find. Then: the best of the kind with the same letter (less sugar, salt or saturated fat), or a simple change of kind. Only foods of our files that are easy to find. */
async function insteadOf(base, r, { country, baseGrade, watch }, book) {
  if (!book && country === 'greece') return []; const row = (x, step, more) => ({ product: x, grade: x.grade, step, near: 0.5, better: [], instead: true, ...more }), out = [];
  if (!WEAK.has(r.group)) { const file = await load(pathOf(country, r.group)), foods = openFile(file, { market: country, group: r.group }), l = choose(base, foods, { country, baseGrade, watch, max: 40, level: true, rank: ranker(base, country, book) }).offers.filter(x => x.tier > 1).slice(0, 2); out.push(...l.map(x => row(x.product, 'best', { better: x.better, tier: x.tier }))); }
  const swap = SWAPS[r.group]; if (swap && (!swap.from || swap.from(base))) { const file = await load(pathOf(country, swap.to)), l = file ? openFile(file, { market: country, group: swap.to }) : [];
    out.push(...l.map(x => [x, findable(x, country, book)]).filter(([x, f]) => f && tierOf(x, f) > 1 && (swap.least || 'AB'.includes(x.grade)) && 'ABCDE'.indexOf(baseGrade) - 'ABCDE'.indexOf(x.grade) >= (swap.least || 2) && plainEnough(x, swap, book) && clearRecord(x).ok && soldIn(x, country).ok).sort((a, b) => b[1].tier - a[1].tier || a[0].grade.localeCompare(b[0].grade) || fame(b[1]) - fame(a[1])).slice(0, 3).map(([x, f]) => row(x, 'kind', { pure: onlyNuts(x, book), tier: tierOf(x, f) }))); }
  return out;
}
/** Better choices from the country's file. In the weak kinds only a food of the same type and form stays; when none does, there is no comparison (never "nothing better"). */
export async function choices({ base, max = 24, clash = false, ...o }) {
  const book = MARKETS.includes(o.country) ? bookOf(o.country) : null, rank = book && book.then(b => ranker(base, o.country, b, clash)); rank?.catch(() => {});
  const r = await findChoices(base, { ...o, load, max: 400, rank }), weak = WEAK.has(r.group); if (weak && r.offers.length) { const same = r.offers.filter(x => alike(base, x.product, r.group)); r.offers = (same.length ? same : r.offers.filter(x => nearly(base, x.product, r.group))).map(x => ({ ...x, similar: true })); if (!r.offers.length) Object.assign(r, { state: 'no-comparison', reason: 'type or form' }); else r.state = r.offers[0].step === 'clear' ? 'better' : 'small-step'; }
  if (weak && r.state === 'nothing' && r.refused?.['another sort']) Object.assign(r, { state: 'no-comparison', reason: 'type or form' });
  let instead = []; if (clash) return { ...r, offers: r.offers.slice(0, max), instead }; if (r.state === 'nothing' || (r.state === 'no-comparison' && /^(type or form|too few)/.test(r.reason))) try { instead = await insteadOf(base, r, o, await book); } catch { /* the first answer stands */ }
  return { ...r, offers: r.offers.slice(0, max), instead };
}
/** The second step's foods (the live search) by the same rules. clash: the food in the hand has something this person must not eat, so the same kind without it is enough. */
export const judge = ({ base, list, clash = false, country = '', baseGrade = null }) => list.map(({ product, grade }) => { const g = kindOf(base).group, near = (!WEAK.has(g) || alike(base, product, g)) && like(base, product, g) > 0; return clash ? sameKind(base, product).ok && clearRecord(product).ok : near && judgeSwap(base, product, { country, baseGrade, grade }).ok; }).map((ok, i) => ({ ok, similar: WEAK.has(kindOf(base).group), home: homeOf(list[i].product.barcode, country) === 1 }));
const books = new Map();
/** One country's foods, opened once. */
export function book(country) {
  if (!books.has(country)) { const job = (async () => { const r = await fetch(searchPath(country), { signal: limit(25000) }); if (!r.ok) throw new Error('http ' + r.status); return openSearch(await r.json()); })(); books.set(country, job); job.catch(() => books.delete(country)); }
  return books.get(country);
}
/** best: the letters first, among the 80 foods that fit the words best. */
export async function search({ country, q, offset = 0, limit = 24, best = false, exact = false }) {
  const b = await book(country); if (!best) return b.search(q, { limit, offset, exact });
  const r = b.search(q, { limit: 80, exact }), at = p => 'ABCDE'.indexOf(p.grade || 'x') + 1 || 9; return { ...r, total: r.products.length, products: r.products.map((p, i) => [p, i]).sort((x, y) => at(x[0]) - at(y[0]) || x[1] - y[1]).map(x => x[0]).slice(offset, offset + limit) };
}
export const warm = async ({ country }) => { await book(country); return true; };
export const JOBS = { choices, judge, search, warm };
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') self.onmessage = async e => { const { id, job, data } = e.data || {}; try { self.postMessage({ id, ok: true, value: await JOBS[job](data) }); } catch (x) { self.postMessage({ id, ok: false, error: String(x?.message || x).slice(0, 120) }); } };
