/* The one better choice, and what to say when there is none. For the seven countries with files of their own (assets/choices-r…) it comes from the one small file of that country and kind
 * of food, read in a worker; only when that gives nothing is the live search asked, and its foods pass the same rules (better-rules). Every food is then checked for this person and for
 * everybody at home: with something to avoid, its full record is read first. The answer has a state: better, small-step, already-good, nothing, no-comparison, unavailable.
 * A refusal (429, 503, no connection) is "unavailable" and can be tried again. It is never "nothing better". */
import { d as lookup, e as find } from './chunk-BIWX2LG4-v119.js';
import { assess, s, u, num } from './fs-ui-v119.js';
import { k as marketOf, o as check } from './chunk-TTXUOT36-v119.js';
import { swapScore, readableName, RANK, GLUTEN_FREE } from './fs-core-v119.mjs';
import { me, profile, people } from './fs-store-v119.mjs'; import { clashes } from './fs-shelf-v119.mjs'; import { fitsAll, silent, avoided, anyMust } from './fs-must-v119.mjs';
import { ask, prepare } from './fs-find-v119.mjs';
import { b as lang } from './chunk-6K6QREZY-v119.js';
export const inGreece = () => marketOf(profile()) === 'greece';
export const warm = prepare;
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
const memo = new Map(), not = new Set(), pair = (a, b) => a.barcode + '|' + b.barcode;
/** "Not a good match": this one is not offered for that one again while the app is open. Nothing is sent. */
export const notThis = (base, cand) => { not.add(pair(base, cand)); };
const slim = p => ({ barcode: String(p.barcode), name: p.name || '', brand: p.brand || '', basis: p.basis, categories: p.categories || [], countries: p.countries || [], nutrition: { ...p.nutrition }, image: p.image || '' });
/* a food of the country's file: its letter and numbers are the dated ones of that file; its own page reads the full record */
const listed = (x, base) => ({ ...x.product, basis: base.basis, letter: x.grade, partial: true, allergens: [], traces: [], labels: [], analysis: [], ingredients: '', quantity: '' });
/** -> { state, offers: [{ product, grade, check, step: 'clear' | 'small', similar }], looked, retry, must } */
export async function choice(base, { signal, max = 1 } = {}) {
  const a = assess(base), grade = a.grade, person = me(), rules = profile(), key = [base.barcode, grade, JSON.stringify(person), JSON.stringify(rules), JSON.stringify(people()), lang()].join('|');
  const give = r => { const l = r.offers.filter(o => !not.has(pair(base, o.product))); return { ...r, state: r.offers.length && !l.length ? 'nothing' : r.state, offers: l.slice(0, max) }; };
  if (memo.has(key)) return give(memo.get(key));
  const clash = check(base, rules).conflicts?.some(c => c.via !== 'traces') || false, must = clash || anyMust(), country = marketOf(rules), child = person.needs.includes('child');
  const watch = [...(child || person.needs.includes('sugar') ? ['sugars'] : []), ...(child || person.needs.includes('salt') ? ['salt'] : [])];
  if ((!(grade in RANK) || clashes(base).length) && !clash) return { state: 'no-comparison', offers: [], looked: 0, retry: false, must };
  let first, refused = 0, seen = 0, out = [];
  try { first = await ask('choices', { base: slim(base), country, baseGrade: grade, watch, avoids: must }, { signal }); } catch (e) { if (signal?.aborted) throw e; first = { state: 'unavailable', offers: [], looked: 0 }; }
  const passes = async list => { const full = await Promise.all(list.map(async r => { try { return { ...r, product: r.product || (await lookup(r.code, { signal })).product }; } catch (e) { if (signal?.aborted) throw e; refused++; return null; } })), ok = full.filter(Boolean);
    return ok.map(r => { const { product, sim } = r, own = assess(product), g = clashes(product).length ? null : product.partial ? (own.doubts?.length ? null : product.letter || null) : own.grade, c = check(product, rules), score = swapScore({ base, baseGrade: grade, cand: product, grade: g, check: c, me: person, sim, price: null, lang: lang(), fits: clash }); if ((clash || silent(base)) && !names(product, { avoids: avoided() })) return null; if (!fitsAll(product)) return null;
      return score === null ? null : { product, grade: g, check: c, score, similar: !!r.similar, step: RANK[grade] - RANK[g] >= 2 || (r.step === 'clear' && r.better?.some(k => watch.includes(k))) ? 'clear' : 'small' }; }).filter(Boolean); };
  // Two or three records first; the rest are asked only when none of those is good enough. The food database is shared: we ask gently.
  const step = async list => { const n = must ? (max > 1 ? 3 : 2) : list.length, x = await passes(list.slice(0, n)); return x.length || list.length <= n ? x : passes(list.slice(n)); }, order = l => l.map((o, i) => [o, i]).sort((x, y) => (x[0].step === 'clear' ? 0 : 1) - (y[0].step === 'clear' ? 0 : 1) || x[1] - y[1]).map(x => x[0]);
  const mine = (first.offers || []).filter(x => readableName(x.product.name, lang())).map(x => ({ ...(must ? { code: x.product.barcode } : { product: listed(x, base) }), sim: x.near, step: x.step, better: x.better, similar: x.similar })).slice(0, must ? 8 : 24);
  if (mine.length) out = order(await step(mine));
  if (!out.length && (clash || first.state !== 'already-good')) {
    try { const { e: engine } = await import('./chunk-57E5ZLYU-v119.js'), r = await engine(base, rules, { signal, country, budgetMs: first.state === 'nothing' ? 6000 : 12000 }); if (r.error || r.partialSearch) refused++; seen = r.candidateCount || 0;
      let list = [...(r.better || []), ...(r.peers || [])].map(x => ({ product: x.product, sim: 0.6 })).filter(x => x.product).slice(0, 8);
      if (list.length) { const fine = await ask('judge', { base: slim(base), list: list.map(x => ({ product: slim(x.product), grade: assess(x.product).grade })), clash, country, baseGrade: grade }, { signal }); list = list.map((x, i) => ({ ...x, similar: fine[i].similar, ok: fine[i].ok })).filter(x => x.ok); out = order(await step(list)); }
    } catch (e) { if (signal?.aborted) throw e; refused++; }
  }
  if (!out.length && clash && GF(base)) { try { const r = await find(GF(base), { signal, full: true }), list = r.products.filter(x => x.barcode !== base.barcode && readableName(x.name, lang())).map(product => ({ product, sim: 0.5 })).slice(0, 12); if (list.length) out = await passes(list); } catch (e) { if (signal?.aborted) throw e; refused++; } }
  // the country's file was read in full and nothing in it passes: that is an answer, also when the live search was busy. With something to avoid, a record that could not be read is not one.
  const state = out.length ? (out[0].step === 'clear' ? 'better' : 'small-step') : first.state === 'already-good' && !clash ? 'already-good' : must && refused ? 'unavailable' : first.state === 'nothing' ? 'nothing' : refused || first.state === 'unavailable' ? 'unavailable' : first.offers?.length || (first.state === 'no-comparison' && seen && first.reason !== 'type or form') ? 'nothing' : 'no-comparison';
  const r = { state, offers: out, looked: first.looked || 0, retry: state === 'unavailable', must }; if (state !== 'unavailable') memo.set(key, r); return give(r);
}
/** Only the foods, best first; empty when there is none. */
export const better = async (base, o) => (await choice(base, o)).offers;
/** One sentence for the screen when there is no choice to show. */
export const whyNone = r => r.state === 'unavailable' ? u('We could not check now.', 'Δεν μπορέσαμε να ελέγξουμε τώρα.') : r.state === 'already-good' ? u('Already a good one. No need to look for another.', 'Είναι ήδη καλό. Δεν χρειάζεται να ψάξεις άλλο.') : r.state === 'no-comparison' ? u('We cannot compare this one fairly with others.', 'Αυτό δεν μπορούμε να το συγκρίνουμε δίκαια με άλλα.') : r.looked >= 20 && !r.must ? u('Nothing better in the {n} foods of its kind that we checked.', 'Τίποτα καλύτερο στα {n} τρόφιμα του είδους που ελέγξαμε.', { n: num(r.looked, 0) }) : s('We found nothing better that we can stand behind.', 'Δεν βρήκαμε καλύτερο που να μπορούμε να στηρίξουμε.');
/** What to call a choice: clearly better, one small step, or only similar (the kinds of fs-alike). */
export const choiceWord = o => o.similar ? u('Similar, better letter', 'Παρόμοιο, καλύτερο γράμμα') : o.step === 'small' ? u('A small step', 'Ένα μικρό βήμα') : u('Better choice', 'Καλύτερη επιλογή');
