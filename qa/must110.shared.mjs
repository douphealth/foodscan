/* Shared by must110.test.mjs and must110-home.test.mjs. 110: what a person must not eat. For every such setting, in all six languages, over the whole Greek catalogue: when the food contains it, may contain it, or it is not known,
 * no sentence says how often or how much of it to eat. The same check is also run without a setting, to prove that it does find such sentences when they are there. */
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const store = new Map(); globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.document ||= { getElementById: () => null, querySelector: () => null, documentElement: { lang: 'el', dataset: {} }, addEventListener() {} }; globalThis.addEventListener ||= () => {}; globalThis.dispatchEvent ||= () => true; globalThis.CustomEvent ||= class { constructor(t, o) { this.type = t; this.detail = o?.detail; } }; globalThis.matchMedia ||= () => ({ matches: false }); globalThis.location ||= { hash: '', pathname: '/', origin: 'http://x' };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = f => import('../assets/' + f), read = f => fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8');
const L = await A('chunk-6K6QREZY-v119.js'), T = await A('chunk-TTXUOT36-v119.js'), C = await A('fs-core-v119.mjs'), SH = await A('fs-shelf-v119.mjs'), ST = await A('fs-store-v119.mjs'), M = await A('fs-must-v119.mjs'), UI = await A('fs-ui-v119.js'), P = await A('fs-product-v119.js'), SC = await A('fs-scan-v119.js'), FX = await A('fs-fix-v119.js'), { parseProduct } = await A('domain-v119.mjs'), { familyOf } = await A('fs-facts-v119.mjs'), { ownProduct, cleanFix } = await A('fs-fast-v119.mjs');
const LANGS = ['el', 'en', 'fr', 'de', 'es', 'it'], speak = async l => { await L.f(l); await UI.loadWords(); assert.equal(UI.lang(), l); };

/* how often, how much: the app's own phrases and the plain words for them, in each language */
const OFTEN = {
  el: /κάθε μέρα|καθημεριν|πού και πού|πότε πότε|σπάνια|συχνά|μερίδ|λίγο(?! αλάτι| λιγότερ| περισσότερ)|(?<!\p{L})εντάξει|της ημέρας|τη μέρα/iu,
  en: /every ?day|daily|now and then|rarely|often|occasional|portion|serving|\ba little\b|\bfine\b|of a day|a day\b/i,
  fr: /tous les jours|chaque jour|de temps en temps|rarement|souvent|portion|un peu\b(?! de (?:sucre|sel|prot))|et peu\b|du jour|par jour/i,
  de: /jeden tag|täglich|ab und zu|selten|\boft\b|portion|\bwenig(?! salz| zucker| eiwei)|vom tag|am tag/i,
  es: /cada día|a diario|de vez en cuando|rara vez|a menudo|ración|\bpoco\b(?! az| sal)|del día|al día/i,
  it: /ogni giorno|tutti i giorni|ogni tanto|di rado|spesso|porzion|\bpoco\b(?! zuc| sale)|del giorno|al giorno/i };
/* 111: the words quoted from the pack's own ingredient list are not ours ("soya in varying proportions") */
const QUOTE = [['Its ingredient list says: ', '.'], ['Στα συστατικά του γράφει: ', '.'], ...(await A('fs-words-v119.mjs')).WORDS['Its ingredient list says: {w}.'].map(x => x.split('{w}'))], quoted = t => { for (const [a, b] of QUOTE) t = t.split(a).map((x, i) => i ? x.slice(x.indexOf(b) + 1) : x).join(' '); return t; };
const advice = (t0, l, t = quoted(String(t0))) => OFTEN[l].exec(String(t).replace(/<[^>]*>/g, ' ')) || (l !== 'el' && OFTEN.en.exec(String(t).replace(/<[^>]*>/g, ' ')));
const PACK = { el: /^Δεν γράφει .+\. Κοίτα και τη συσκευασία\.$/, en: /Check the pack too\.$/, fr: /Regarde aussi l’emballage\.$/, de: /Schau auch auf die Packung\.$/, es: /Mira también el envase\.$/, it: /Guarda anche la confezione\.$/ };
const plain = t => (typeof t === 'object' && t ? t.__raw ?? JSON.stringify(t) : String(t ?? ''));

const D = fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /^greece-r\d+$/.test(f)).sort().at(-1), ALL = [];
for (const f of fs.readdirSync(path.join(ROOT, 'assets', D)).filter(f => f.startsWith('part-'))) for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', D, f), 'utf8')).products) { const p = parseProduct({ status: 1, code: r.code, product: r }, r.code); if (p) ALL.push({ p, a: UI.assess(p), family: familyOf(p) }); }
const SETTINGS = [...T.g.map(o => ({ name: o.key, avoids: [o.key], diet: 'none' })), { name: 'vegetarian', avoids: [], diet: 'vegetarian' }, { name: 'vegan', avoids: [], diet: 'vegan' }, { name: 'gluten+milk+eggs', avoids: ['gluten', 'milk', 'eggs'], diet: 'none' }, { name: 'nuts+vegan', avoids: ['nuts'], diet: 'vegan' }];
const setMe = r => { ST.setProfile({ avoids: r.avoids, diet: r.diet, country: 'greece' }); assert.deepEqual([...ST.profile().avoids], r.avoids); assert.equal(ST.profile().diet, r.diet); }, home = l => ST.setPeople(l);

/** Everything these screens say about one food, with the settings now stored. */
function said({ p, a, family }) {
  const held = a.status === 'withheld', x = { code: p.barcode, product: p, grade: a.grade, score: null, held, doubts: a.doubts || [], family, at: 1 };
  x.verdict = C.judge({ product: SH.trusted(p, x.doubts), grade: a.grade, held, check: T.o(p, ST.profile()), me: ST.me() }); x.ans = SC.tidyVerdict(x);
  const own = ownProduct(p.barcode, cleanFix({ n: { sugars: 31, saturatedFat: 7.5, salt: 0.4 }, at: 1, basis: 'g', kind: 'general' })), ov = C.judge({ product: own, grade: null, check: T.o(own, ST.profile()), me: ST.me() }), oa = P.answer(ov, own);
  return { x, texts: { band: x.ans.h, under: x.ans.sub, label: plain(P.labelLine(x.verdict)), mine: P.forPerson(x.verdict, p).join(' '), theirs: ST.people().map(q => P.forPerson(C.judge({ product: p, grade: a.grade, held, check: T.o(p, M.rulesOf(q)), me: q }), p, q).join(' ')).join(' '), reason: SC.gapWords(SH.gaps(x, ST.me())), home: plain(SC.household(p, a)), list: M.silent(p) ? P.warnLine(p).h : '', short: SC.short(x.verdict, M.anyMust() ? a.grade || '?' : ''), typed: oa.must ? oa.h + ' ' + oa.sub : FX.ownWords(ov, own)?.h, points: x.verdict.points.map(k => P.POINT(k.key, k.band)).join('. ') } };
}
/* One food stands for all that lead to the same sentences: same letter, same answer, same names. (With an open answer sugar and salt only change the fact lines; those are all checked once, below.) */
const sign = (f, rules) => { const c = T.o(f.p, rules), l = C.labelOf(c); return [l.state, f.a.grade, f.a.status, f.a.doubts?.length ? 1 : 0, !!String(f.p.ingredients || '').trim(), l.hits.map(h => h.kind + h.key), l.traces.map(h => h.key), l.open.avoids, l.open.diet].join('|'); };
/* The record is checked once for each food and setting; both runs below use it. */
const GROUPS = new Map(); const groups = r => { if (!GROUPS.has(r.name)) { const reps = new Map(), n = {}; for (const f of ALL) { const k = sign(f, { avoids: r.avoids, diet: r.diet, country: 'greece' }), s = k.split('|')[0]; n[s] = (n[s] || 0) + 1; if (!reps.has(k)) reps.set(k, f); } GROUPS.set(r.name, { reps, n }); } return GROUPS.get(r.name); };
/* tools/qa-parts.mjs deals the settings out to several runs at the same time: QA_SHARD=2/4 is the second quarter. Without it one run does them all. */
const [K, OF] = (process.env.QA_SHARD || '1/1').split('/').map(Number);
async function run(prepare) {
  const seen = { foods: 0, kinds: 0, by: {} }, bad = [];
  for (const r of SETTINGS.filter((_, i) => i % OF === K - 1)) {
    prepare(r); const { reps, n } = groups(r); seen.foods += ALL.length; for (const s in n) seen.by[s] = (seen.by[s] || 0) + n[s];
    for (const l of LANGS) { await speak(l); for (const f of reps.values()) { seen.kinds++; const { x, texts } = said(f); const none = C.labelOf(T.o(f.p, { ...r, country: 'greece' })).state === 'nohit'; if (none ? M.silent(f.p) || x.ans.must || !x.ans.pack || x.ans.h !== P.packLine(r.avoids, r.diet, !ST.profile().avoids.length && ST.profile().diet === 'none') || !PACK[l].test(x.ans.h) || !x.ans.sub : !M.silent(f.p) || !x.ans.must) bad.push([r.name, l, f.p.barcode, none ? 'title is not the pack line' : 'not marked', x.ans.h]); for (const [where, t] of Object.entries(texts)) { const m = advice(t, l); if (m) bad.push([r.name, l, f.p.barcode, where, m[0], plain(t).replace(/<[^>]*>/g, ' ').slice(0, 90)]); } } }
  }
  return { seen, bad };
}

export { assert, fs, path, ROOT, read, LANGS, speak, advice, plain, ALL, SETTINGS, setMe, home, said, run, T, C, ST, M, P, SC };
