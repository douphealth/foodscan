/* FoodScan 112.0.3: a search with a typing mistake. Pure functions, no DOM, no network.
 * Asked only when nothing at all (or next to nothing) was found for the words as they were written, so typing is not slowed down and a real word is never changed behind somebody's back.
 *   speller(words, { form })         words: [[key, how many foods have it], ...]; form(key): how it is written, when that is known  ->  near(key, written): the closest words, the best first
 *   mend(typed, { near, known, count })  the words that find something, with the fewest changes, or null. count(keys) says how many foods have all of them.
 *   mendText(query, { names })       the same against the short word list below: kinds of food, makers, fresh foods. For places without a list of foods of their own.
 *   mender(query)                    what the Greek index asks when it found next to nothing (market-catalogue mend); told(query, answer) puts its answer into words
 *   keyed(query)                     the written words, each with its key (search-rank skeleton: accents, Greek or Latin letters and doubled letters do not count)
 *   say(key, ...), written(...)      a key, or the whole question, as people read it, in the letters the visitor used */
import { skeleton, distance, KINDS, BRANDS, CLAIM_WORDS, SAME_WORDS } from './search-rank-v119.mjs';

export const wordsOf = q => String(q || '').normalize('NFC').match(/[\p{L}\p{N}%]+/gu) || [];
export const keyed = q => wordsOf(q).flatMap(w => skeleton(w).split(' ').filter(Boolean).map((k, i, l) => ({ k, w: l.length === 1 ? w : k })));
const bare = w => String(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ'), GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
/* one sound, several spellings: k c q, z s, y j i, v b, a silent h */
const sound = k => k.replace(/q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/z/g, 's').replace(/[jy]/g, 'i').replace(/[vw]/g, 'b').replace(/h/g, '').replace(/(.)\1+/g, '$1');
const bits = k => { let m = 0; for (let i = 0; i < k.length; i++) m |= 1 << (k.charCodeAt(i) % 31); return m; }, ones = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
/** wrong letters that are forgiven: none in a word of three, one up to five, two from six */
export const reach = n => (n >= 6 ? 2 : n >= 4 ? 1 : 0);
const SOUND = 0.4, FIRST = 0.5;

export function speller(words, { form = () => '' } = {}) {
  const list = [], seen = new Map(); for (const [w, n] of words) if (w.length >= 3 && !/\d/.test(w)) { const s = sound(w); list.push({ w, n, s, b: bits(s) }); }
  return function near(key, raw = key, max = 5) {
    if (/\d|%/.test(raw) || key.length < 3) return []; const id = key + '|' + raw; if (seen.has(id)) return seen.get(id);
    const own = bare(raw), most = Math.min(reach(own.length), key.length > 3 ? 2 : 0), wide = most ? most + 1 : 0, s = sound(key), b = bits(s), greek = GREEK.test(own); let out = [];
    for (const x of list) {
      if (x.w === key || Math.abs(x.w.length - key.length) > wide + 1) continue; let cost;
      if (x.s === s) cost = SOUND; else { if (!most || ones(x.b ^ b) > wide * 2) continue; const d = Math.min(distance(key, x.w, wide), distance(s, x.s, wide) + SOUND); if (d > wide) continue; cost = d + (s[0] === x.s[0] ? 0 : FIRST); if (d > 1 && x.w.length < 4) continue; }
      out.push({ w: x.w, n: x.n, cost, score: cost - 0.22 * Math.log10(1 + x.n) });
    }
    /* the letters as they are written decide between words that sound alike: "cheerois" is nearer to cheerios than to cherry */
    out = out.sort((a, b) => a.score - b.score).slice(0, 14).map(x => { const f = bare(form(x.w, raw) || ''); if (!f || GREEK.test(f) !== greek) return x; const r = distance(own, f, 4) + (f[0] === own[0] ? 0 : FIRST), cost = r < x.cost ? r : x.cost + 0.25 * (r - x.cost); return { ...x, cost, score: x.score - x.cost + cost }; })
      .filter(x => x.cost <= most + SOUND + 0.2).sort((a, b) => a.score - b.score || a.w.length - b.w.length || (a.w < b.w ? -1 : 1)).slice(0, max);
    if (seen.size > 60) seen.clear(); seen.set(id, out); return out;
  };
}

/** typed: from keyed(). -> { words: [{ w, i }], cost, hits }: w the word to look for, i the place of the written word it is (-1: another one). At most two words change. */
export function mend(typed, { near, known, count, tries = 24 }) {
  if (!typed.length || typed.length > 7) return null; const all = [];
  const spread = (row, base) => {
    const cands = row.map(x => { const own = x.fixed || known(x.k) || /\d|%/.test(x.w) || x.k.length < 3; return { own, l: [...(own ? [{ w: x.k, cost: 0, score: 0, i: x.i }] : []), ...(x.fixed ? [] : near(x.k, x.w).map(c => ({ ...c, i: -1 })))] }; });
    if (cands.some(c => !c.l.length) || cands.filter(c => !c.own).length > 2) return; let part = [{ l: [], cost: base, score: base, n: 0 }];
    for (const c of cands) part = part.flatMap(p => c.l.map(x => ({ l: [...p.l, { w: x.w, i: x.i }], cost: p.cost + x.cost, score: p.score + x.score, n: p.n + (x.i < 0 ? 1 : 0) }))).filter(p => p.n <= 2).sort((a, b) => a.score - b.score).slice(0, 40);
    all.push(...part.filter(p => p.n));
  };
  const row = typed.map(({ k, w }, i) => ({ k, w, i })), put = (from, to, parts) => spread([...row.slice(0, from), ...parts.map(k => ({ k, w: k, i: -1, fixed: true })), ...row.slice(to)], 0.8); spread(row, 0);
  /* a space too many ("nu tella") or too few ("peanutbutter") */
  row.forEach(({ k }, i) => { if (row[i + 1] && known(k + row[i + 1].k)) put(i, i + 2, [k + row[i + 1].k]); if (k.length >= 6 && !known(k)) for (let c = 3; c <= k.length - 3; c++) if (known(k.slice(0, c)) && known(k.slice(c))) put(i, i + 1, [k.slice(0, c), k.slice(c)]); });
  let best = null, left = tries; const done = new Set([typed.map(t => t.k).join(' ')]);
  for (const c of all.sort((a, b) => a.score - b.score)) { const id = c.l.map(x => x.w).join(' '); if (done.has(id)) continue; done.add(id); if (left-- <= 0 || (best && c.cost > best.cost + 1)) break; const n = count(c.l.map(x => x.w), c.l); if (!n) continue; const v = c.cost - 0.35 * Math.log10(1 + n); if (!best || v < best.v) best = { words: c.l, cost: c.cost, hits: n, v }; }
  return best;
}
/** Is the other word worth naming when the written one did find something? Only when that is next to nothing, and the change is small. */
export const FEW = 3; export const worth = (m, hits) => Boolean(m && m.cost <= 1.3 && m.hits >= Math.max(8, 3 * hits));

/* ---- the short list: words everybody types, with the way they are written ---- */
const put = (m, text, n) => { for (const w of wordsOf(text)) { const k = skeleton(w); if (!k || k.includes(' ')) continue; const x = m.get(k) || { n: 0, say: [] }; x.n = Math.max(x.n, n); if (!x.say.includes(w)) x.say.push(w); m.set(k, x); } };
let base = null;
export function wordList(names = []) {
  if (!base) { base = new Map(); for (const k of KINDS) for (const w of [...k.words, ...k.narrow]) put(base, w, 300); for (const b of BRANDS) put(base, b, 100); for (const w of [...CLAIM_WORDS, ...SAME_WORDS]) put(base, w, 100); }
  if (!names.length) return base; const m = new Map([...base].map(([k, v]) => [k, { ...v, say: [...v.say] }])); for (const n of names) put(m, n, 200); return m;
}
const loud = w => w.length > 1 && w === w.toUpperCase(), marks = w => (w.normalize('NFD').match(/[\u0300-\u036f]/g) || []).length;
/** How a key is written: from the word list, else as the foods found write it; in the letters the visitor used, with its accents. */
export function say(key, like = '', texts = [], list = wordList()) {
  const want = GREEK.test(like), forms = (list.get(key)?.say || []).map(w => [w, 2]); for (const t of texts) for (const w of wordsOf(t)) if (skeleton(w) === key) forms.push([loud(w) ? w.toLowerCase() : w, 0]);
  if (!forms.length) return key; const rank = ([w, s]) => (GREEK.test(w) === want ? 10 : 0) + s + (want && marks(w) ? 1 : 0); return forms.reduce((a, b) => (rank(b) > rank(a) ? b : a))[0];
}
/** The whole question as it should have been written. words: from mend(); typed: from keyed(). */
export function written(words, typed, texts = [], list = wordList()) {
  const like = typed.map(t => t.w).join(' '), t = words.map(x => (x.i < 0 ? say(x.w, like, texts, list) : (list.get(x.w)?.say || []).find(w => bare(w) === bare(typed[x.i].w)) || typed[x.i].w)).join(' '); return like === like.toLowerCase() ? t.toLowerCase() : t;
}

/** Against the word list only: the question as it was meant, or ''. */
export function mendText(query, { names = [], count = () => 1, most = 2 } = {}) {
  const typed = keyed(query), list = wordList(names), near = speller([...list].map(([k, v]) => [k, v.n]), { form: (k, raw) => say(k, raw, [], list) }), m = mend(typed, { near, known: k => list.has(k), count: (ks, l) => count(written(l, typed, [], list)) });
  return m && m.cost <= most ? written(m.words, typed, [], list) : '';
}

/* ---- the Greek index ---- */
const nears = new WeakMap(), nearOf = n => { let f = nears.get(n); if (!f) { const list = wordList(); f = speller(n, { form: (k, raw) => (list.has(k) ? say(k, raw, [], list) : '') }); nears.set(n, f); } return f; };
/** (n: how many foods have each word, count, found) -> the words to look for instead, or null */
export const mender = query => (n, count, found = 0) => { const list = wordList(), m = mend(keyed(query), { near: nearOf(n), known: k => (found && !list.has(k) ? n.get(k) > FEW : n.has(k)), count }); return !m || (found && !worth(m, found)) ? null : m.words; };
/** The answer's other words as people write them. maybe is only named when we know how it is written. */
export function told(query, { mended = null, maybe = null, products = [] } = {}) {
  const typed = keyed(query), texts = products.map(p => (p.name || '') + ' ' + (p.brand || '')), list = wordList(), can = x => x.i >= 0 || list.has(x.w) || texts.some(t => keyed(t).some(k => k.k === x.w));
  return { used: mended ? written(mended, typed, texts, list) : '', maybe: maybe?.every(can) ? written(maybe, typed, texts, list) : '' };
}
