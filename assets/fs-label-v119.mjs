/* From what a machine read on a food label to numbers a person can confirm. Pure functions, no network, no page.
 * Two ways give the same "reading": the server model copies the table row by row (fromServer), the device gives text (fromText). Both go through one row parser.
 * check() says for every field how sure it is:
 *   'high'  another number of the same photo proves it (energy sum, the serving column, a second reading)
 *   'fair'  it fits, but nothing else proves it: compare it
 *   'look'  something is wrong or repaired, the reason is in `why`
 *   'none'  not read
 * Nothing here is ever confirmed: only a person does that. */
export const FIELDS = ['kj', 'kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'];
const G = FIELDS.slice(2), fin = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, count = o => FIELDS.filter(k => fin(o?.[k])).length;

/** "4,2 g" "<0.5" "1.994 kJ" "0 , 5" "Og" -> { v, less, unit, raw } or null. A percentage is never an amount. */
export function amount(t, energy = false) {
  if (t === null || t === undefined) return null; const raw = String(t).trim(); if (!raw || /%/.test(raw)) return null;
  let s = raw.replace(/^(?:[~≈]|ca\.?|approx\.?)\s*/i, ''); const less = /^(?:<|≤|&lt;|less than|under|weniger als|moins de|λιγότερο από|κάτω από)/iu.test(s); s = s.replace(/^[^\d.,OoΟο]+/u, '');
  s = s.replace(/^[OoΟο](?=[.,\s]|g|$)/u, '0').replace(/(?<=\d[.,]?)[OoΟο]/gu, '0').replace(/(?<=\d)\s*([.,])\s*(?=\d)/, '$1');
  const m = /^(\d{1,3}(?:[ .,]\d{3})+(?!\d)|\d+(?:[.,]\d+)?|[.,]\d+)\s*(kj|kcal|mg|g|γρ?|ml)?/iu.exec(s); if (!m) return null; let d = m[1];
  if (/^\d{1,3}(?:[ .,]\d{3})+$/.test(d)) d = energy && !/^0/.test(d) ? d.replace(/[ .,]/g, '') : /\s/.test(d) ? d.replace(/\s.*/, '') : d; // 1.994 kJ is thousands, 0.125 g is not
  const v = Number(d.replace(',', '.')); return Number.isFinite(v) ? { v, less, unit: (m[2] || '').toLowerCase(), raw } : null;
}
/** "30 g", "250 ml", "2 Stück (28 g)" -> { n, unit, text } */
export function serving(t) { const s = String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 80); if (!s) return null; const m = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(g|gr|γρ|ml|cl|l)(?![\p{L}\d])/giu)].filter(x => Number(x[1]) !== 100 || !/(?:per|pro|pour|por|je|ανά|ανα)\s*$/iu.test(s.slice(0, x.index))).at(-1); if (!m) return { n: null, unit: null, text: s }; let n = Number(m[1].replace(',', '.')), u = m[2].toLowerCase(); if (u === 'cl') { n *= 10; u = 'ml'; } if (u === 'l') { n *= 1000; u = 'ml'; } if (u !== 'ml') u = 'g'; return { n: n > 0 && n <= 2000 ? n : null, unit: u, text: s }; }

/* ---- the row parser ---- */
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/ß/g, 'ss').replace(/：/g, ':');
const TW = { a: 'α', b: 'β', e: 'ε', h: 'η', i: 'ι', k: 'κ', m: 'μ', n: 'ν', o: 'ο', p: 'ρ', t: 'τ', u: 'υ', v: 'ν', x: 'χ', y: 'υ', z: 'ζ', w: 'ω' };
/* Greek comes back with Latin twins inside words (Koρεσμένα): one alphabet per word before matching */
const one = t => t.replace(/\p{L}+/gu, w => /[α-ω]{2}/u.test(w) && /[a-z]/.test(w) ? w.replace(/[a-z]/g, c => TW[c] || c) : w);
const LABEL = [
  ['skip', /mono-?\s?(?:un|in|ακ)|poly-?\s?(?:un|in|ol|al|ακ)|einfach|mehrfach|insatur|unsatur|ungesatt|ακορεστ|πολυολ|starch|starke|amidon|αμυλο|omega|(?<![a-z])trans(?![a-z])|cholest|calcium|vitamin|(?<![a-z])vit\.|potas|kalium|iron(?![a-z])|added sug/u],
  ['saturatedFat', /saturat|saturee?s?(?![a-z])|satures|saturi|saturad|(?<![a-z])sat\.?\s*fat|gesatt|gesaett|verzad|nasycen|κορεσμ|κορεσα|mattede|mattat/u],
  ['sugars', /sugar|sucres?(?![a-z])|zucker|zuccher|azucar|acucar|suiker|cukr|σακχαρ|ζαχαρ|socker|sukker/u], ['fiber', /fib(?:re|er|ra)|ballast|vezel|blonnik|vlaknin|(?<![α-ω])ιν(?:εσ|ων)(?![α-ω])|εδωδιμ|φυτικεσ ιν/u],
  ['carbohydrates', /carboh|(?<![a-z])carbs?(?![a-z])|glucid|clucid|kohlenh|carboidr|hidrat|koolh|weglow|sachar|υδατανθ|ατανθρ|kolhydr|kulhydr/u], ['protein', /prote[iln]|protid|e[il1]wei|eiwit|bialk|bilkov|πρωτε|πρατε|προτε/u],
  ['sodium', /(?<!(?:de|di|of) )sodium|natrium|(?<![a-z])sodio|νατριο/u], ['salt', /(?<![a-z])(?:salt|sel|salz|sale|sal|zout|sol|sul|suola)(?![a-z])|(?<![α-ω])α[λα]ατ[ιο]|αλασ(?![α-ω])/u],
  ['fat', /(?<![a-z])fats?(?![a-z])|lipid|grasas|gordur|(?<![a-z])fett(?![a-z])|ma[tj][a-z]*\.?,?\s*gras|grassi|vetten|(?<![a-z])vet(?![a-z])|tluszcz|tuky|λιπαρ|λυπαρ|λιποσ/u],
  ['energy', /energ|enerq|enery|brennw|brenw|calor|kalor|joul|ενερ|εεργ|(?<![a-z\d])k?cal(?![a-z])|(?<![a-z\d])kj/u] ];
const NUM = /(?:<|≤)?\s*(?<![\p{L}\d.,])(?:\d+(?:\s?[.,]\s?\d+)?|[oο][.,]\d+|[oο](?=\s?m?g))[ .]?\s*(?:kj|kcal|kca|mg|ml|gr|g|γρ|γ|%)?(?![\p{L}])/giu, nums = s => [...s.matchAll(NUM)].map(m => ({ t: m[0].trim().replace(/(?<=\d)\s*\.(?=\s*[a-z])/i, ''), i: m.index })).filter(x => !/%/.test(x.t));
const H100 = /(?:per|pro|pour|por|je|for|fur|voor|ανα|αvα|ava|για|[ø∅0oο]\s*[/p]?|\/|:)?\s*(?<!\d)1[0oο]{2}\s*(?:g|ml|γρ?|q)(?![a-z\d])|(?:per|pro|pour|por|je|ανα)\s*1[0oο]{2}(?!\d)/u, SRV = /serving|portion|portie|porcion|porzione|μεριδα|stuck|(?<![a-z])piece|scoop|τεμαχιο|\/2\s*pack|per\s*pack|dosing|eving/u;
const tidy = t => one(fold(t)).replace(/(?<=\p{L}{4})(?=\d)/gu, ' ').replace(/(?<=\d{2})\s?[1ij\]]{1,2}\s*\/\s*(?=\d+\s*kcal)/g, ' kj/').replace(/(?<=\d)\s?\.?\s?k(?:1|i|l|j|\])?(?=\s*[/(\d,;]|\s|$)/g, 'kj ').replace(/kj 1(?=\s|$)/g, 'kj').replace(/k[cε]a[1li|]?(?![a-z])/g, 'kcal').replace(/(?<=\d)[.,]?ka[l1](?![a-z])/g, 'kcal');
const HEADING = /nutrition|nutritiv|nutriti|nahrwert|valeurs?\s*(?:nutri|energ)|voedingsw|διατροφικ|διαθρεπτ|θρεπτικ/u;
const OF = /εκ\s*των\s*οπ|of\s*which|davon|(?<![a-z])dont(?![a-z])|waarvan|di cui/u;
const REF = /reference intake|referenzmenge|apports? de ref|προσλαμβανομενη|8\s?400\s*kj|2\s?000\s*kcal/u;

/** lines of label + numbers -> { col: [{field: {v,t,less}}, …], slip } , columns counted from the left */
function parse(L) {
  const col = [{}, {}], put = (f, ns, line) => {
    if (!ns.length) return false;
    if (f === 'energy') { const e = ns.map(x => ({ v: amount(x.t, true)?.v, u: /kcal|kca/.test(x.t) ? 'kcal' : /kj/.test(x.t) ? 'kj' : '' })).filter(x => x.v > 0), J = /kj|joul/.test(line), C = /kcal|calor|kalor/.test(line), list = [];
      if (J !== C && e.every(x => !x.u)) for (const x of e.slice(0, 2)) list.push(J ? { kj: x.v } : { kcal: x.v });
      else { const left = [...e]; for (let i = 0; i + 1 < left.length;) { const [a, b] = [left[i], left[i + 1]], ok = (p, q) => p.u !== 'kcal' && q.u !== 'kj' && p.v / q.v > (p.u && q.u ? 3.8 : 4.1) && p.v / q.v < (p.u && q.u ? 4.6 : 4.28); if (ok(a, b)) { list.push({ kj: a.v, kcal: b.v }); i += 2; } else if (ok(b, a)) { list.push({ kj: b.v, kcal: a.v }); i += 2; } else i++; }
        if (!list.length) { const kj = e.filter(x => x.u === 'kj'), kc = e.filter(x => x.u === 'kcal'); for (let i = 0; i < Math.min(2, Math.max(kj.length, kc.length)); i++) list.push({ ...(kj[i] ? { kj: kj[i].v } : {}), ...(kc[i] ? { kcal: kc[i].v } : {}) }); if (!list.length && e.length && C) list.push({ kcal: e[0].v }); } }
      list.slice(0, 2).forEach((p, i) => { for (const k of ['kj', 'kcal']) if (p[k] && !col[i][k]) col[i][k] = { v: p[k], t: String(p[k]) }; }); return list.length > 0; }
    const g = ns.filter(x => !/kj|kcal/.test(x.t)).slice(0, 2); if (!g.length) return false; const inG = /[)\s]g(?=\s{2,}|\s*[\d<])/.test(line.replace(NUM, m => ' ' + m)); g.forEach((x, i) => { const a = amount(x.t); if (a && !col[i][f]) col[i][f] = { v: a.unit === 'mg' ? a.v / 1000 : a.v, t: x.t, less: a.less, bare: !a.unit && !inG, mg: a.unit === 'mg' }; }); return true; };
  let open = null, last = null, held = null, lost = [], nameless = [];
  for (const raw of L) { const l = raw; if (REF.test(l) && !/1[0o]{2}\s*g/.test(l)) continue; // every label word opens a stretch that ends at the next one; a label without a number waits for the next line
    const hits = []; for (const [f, re] of LABEL) for (const m of l.matchAll(new RegExp(re.source, 'gu'))) hits.push({ f, i: m.index, e: m.index + m[0].length }); hits.sort((a, b) => a.i - b.i || b.e - a.e); const seq = [];
    for (const h of hits) { const p = seq.at(-1); if (p && h.i < p.e) continue; const near = p && !nums(l.slice(p.e, h.i)).length; if (near && p.f === h.f) { p.e = h.e; continue; } if (p?.f === 'energy' && h.f === 'energy') continue;
      if (near && ['saturatedFat', 'skip'].includes(p.f) && h.f === 'fat') { p.e = h.e; continue; } if (near && p.f === 'fat' && h.f === 'saturatedFat') { p.f = h.f; p.e = h.e; continue; } seq.push({ ...h }); }
    if (!seq.length) { const ns = nums(l), letters = l.replace(NUM, '').replace(/\([^)]*\)|\b(?:null|kj|kcal|g|mg)\b/g, '').replace(/[^\p{L}]/gu, '').length; if (ns.length && OF.test(l)) held = ns; else if (ns.length && open && letters < 14) { if (put(open, ns, l)) { lost = lost.filter(x => x !== open); open = null; } } else if (last === 'energy' && ns.length && /kcal|kj/.test(l)) put('energy', ns, l); else if (ns.length && letters < 3 && last && !H100.test(l) && ns.some(x => /[.,]|g$/.test(x.t))) nameless.push(ns); continue; }
    if (open && last !== 'energy') { const ns = nums(l.slice(0, seq[0].i)); if (ns.length && put(open, ns, l.slice(0, seq[0].i))) { lost = lost.filter(x => x !== open); open = null; } }
    seq.forEach((h, i) => { const to = i + 1 < seq.length ? seq[i + 1].i : l.length, before = h.f === 'energy' && /^(?:k?cal|kj)/.test(l.slice(h.i)) ? nums(l.slice(i ? seq[i - 1].e : 0, h.i + 5)).filter(x => !/g$/.test(x.t)) : []; let ns = before.length ? nums(l.slice(i ? seq[i - 1].e : 0, to)).filter(x => !/g$/.test(x.t)) : nums(l.slice(h.e, to)); if (h.f === 'skip') { open = null; last = 'skip'; return; } if (!ns.length && held && ['saturatedFat', 'sugars'].includes(h.f) && !col[0][h.f]) ns = held; held = null; if (put(h.f, ns, l.slice(before.length ? 0 : h.i, to))) { open = null; last = h.f; } else if (!col[0][h.f] && !(h.f === 'energy' && col[0].kj)) { open = h.f; last = h.f; lost.push(h.f); } }); }
  // numbers one line too low: a name with no number above, a number with no name below. Moving them up is tried, and the energy decides
  lost = [...new Set(lost)].filter(k => !col[0][k] && G.includes(k)); return { col, lost, nameless };
}
/** The trace "13g" -> "139", "8,6g" -> "8,69", "3,9g" -> "399", "02g" -> 0.2: every other number the printed one could have been, with a cost. */
export function variants(c, salt = false) { const s = String(c.t).replace(/[<≤\s]/g, '').replace(',', '.').replace(/[^\d.]/g, ''), out = new Map(), add = (v, cost) => { v = Number(v); if (Number.isFinite(v) && v <= 100 && (!out.has(v) || out.get(v) > cost)) out.set(v, cost); }, sep = s.includes('.'), odd = c.bare && /\d[689]$/.test(s.replace('.', '')) && s.replace('.', '').length > 1, d = s.slice(0, -1).replace(/\.$/, '');
  const p = v => salt ? (v > 20 ? 4 : v > 5 ? 1.2 : 0) : 0; if (/^0\d/.test(s) && !sep) { add('0.' + s.slice(1), 0.1); if (odd && s.length > 2) add('0.' + s.slice(1, -1), 0.2); return [...out].map(([v, cost]) => ({ v, cost })); }
  add(s, (odd ? 0.6 : 0) + p(Number(s))); if (odd) { add(d, 0.5 + p(Number(d))); if (!sep && d.length > 1) add(d.slice(0, -1) + '.' + d.slice(-1), 1.5); } if (!sep && s.length > 1 && !c.mg) add(s.slice(0, -1) + '.' + s.slice(-1), 2); return [...out].map(([v, cost]) => ({ v, cost })); }

const kjOf = v => 37 * v.fat + 17 * (v.carbohydrates + v.protein) + 8 * (v.fiber || 0);
/** Relative gap between the printed energy and the one the grams give; null when it cannot be worked out. Rounding, polyols and alcohol make small gaps normal. */
export function gap(v) { const e = fin(v.kj) ? v.kj : fin(v.kcal) ? v.kcal * 4.184 : null; return e === null || !['fat', 'carbohydrates', 'protein'].every(k => fin(v[k])) ? null : Math.abs(kjOf(v) - e) / Math.max(e, 80); }
export function faults(v) { const o = [];
  for (const k of G) if (fin(v[k]) && v[k] > 100) o.push({ why: 'over100', k: [k] }); if (fin(v.saturatedFat) && fin(v.fat) && v.saturatedFat > v.fat + 0.05) o.push({ why: 'part', k: ['saturatedFat', 'fat'] }); if (fin(v.sugars) && fin(v.carbohydrates) && v.sugars > v.carbohydrates + 0.05) o.push({ why: 'part', k: ['sugars', 'carbohydrates'] });
  if (['fat', 'carbohydrates', 'protein', 'fiber', 'salt'].reduce((s, k) => s + (v[k] || 0), 0) > 101) o.push({ why: 'sum', k: ['fat', 'carbohydrates', 'protein'] }); if ((v.kj || 0) > 3800 || (v.kcal || 0) > 910) o.push({ why: 'energy', k: ['kj', 'kcal'] });
  if (fin(v.kj) && fin(v.kcal) && Math.abs(v.kj - v.kcal * 4.184) > Math.max(6, 0.03 * v.kj)) o.push({ why: 'units', k: ['kj', 'kcal'] }); const g = gap(v); if (g !== null && g > 0.1) o.push({ why: 'mismatch', k: ['kj', 'kcal', 'fat', 'carbohydrates', 'protein'] }); return o; }

/** Least damage that makes the column fit: { v, changed: [fields] } */
function settle(c, other, q) {
  const v = {}, keys = G.filter(k => c[k]); for (const k of ['kj', 'kcal']) if (c[k]) v[k] = c[k].v; const list = keys.map(k => { let l = variants(c[k], k === 'salt'); if (!l.length) l = [{ v: c[k].v, cost: 0 }]; const o = other?.[k]; if (o && q) { const near = variants(o, k === 'salt').map(x => x.v); l = l.map(x => ({ v: x.v, cost: x.cost + (near.some(n => Math.abs(n - x.v * q) <= Math.max(0.06, 0.08 * n)) ? -0.4 : 0.9) })); } return l.sort((a, b) => a.cost - b.cost).slice(0, 4); });
  let best = null; const cur = { ...v }, walk = (i, cost) => { if (best && cost > best.score + 1) return; if (i === keys.length) { const f = faults(cur), g = gap(cur), score = cost + f.filter(x => x.why !== 'mismatch' && x.why !== 'units').length * 8 + (g === null ? 0 : g <= 0.04 ? g * 4 : 0.16 + Math.min(12, (g - 0.04) * 25)); if (!best || score < best.score) best = { score, v: { ...cur } }; return; } for (const x of list[i]) { cur[keys[i]] = x.v; walk(i + 1, cost + Math.max(0, x.cost)); } }; walk(0, 0);
  return { v: best.v, changed: keys.filter(k => Math.abs(best.v[k] - c[k].v) > 1e-9), odd: keys.filter(k => list[keys.indexOf(k)].length > 1 && c[k].bare && /[689]$/.test(c[k].t)) };
}
const blank = way => ({ way, table: false, basis: null, serving: null, per100: {}, perServing: {}, less: [], notes: [], repaired: [], ratio: null });
function build(L, way, given = null) {
  const r = blank(way), all = L.join('\n'), has100 = given ? given.has100 : H100.test(all), hasS = given ? given.hasS : SRV.test(all); r.basis = !has100 ? null : /1[0oο]{2}\s*ml/u.test(all) && !/1[0oο]{2}\s*(?:g|γρ)/u.test(all) ? 'ml' : 'g';
  const noH = l => l.replace(new RegExp(H100.source, 'gu'), ' '), sl = given ? given.serving : L.filter(l => SRV.test(l) || H100.test(l)).map(noH).find(l => /\d\s*(?:g|ml|γρ)(?![a-z])/u.test(l) && !nums(l).some(x => /[.,]\d/.test(x.t))); if (sl) { const s = serving(sl); if (s && (s.n || SRV.test(sl))) r.serving = s; }
  const { col, lost, nameless } = parse(L); if (count(Object.fromEntries(Object.entries(col[1]).map(([k, x]) => [k, x.v]))) < 3) col[1] = {}; const s = r.serving?.n, e = i => col[i].kj?.v ?? (col[i].kcal ? col[i].kcal.v * 4.184 : null), q = e(0) && e(1) ? e(1) / e(0) : null; let first = 'per100';
  if (!has100 && hasS) { if (!Object.keys(col[1]).length) first = 'perServing'; else { first = given ? given.first : 'per100'; r.notes.push('noHeader'); } } else if (has100 && Object.keys(col[1]).length) { if (s && s !== 100 && q && Math.abs(1 / q - s / 100) < 0.05 * s / 100) first = 'perServing'; else if (!(s && q && Math.abs(q - s / 100) < 0.05 * s / 100)) { if (given) first = given.first; else { const h = L.find(l => H100.test(l) && nums(noH(l)).some(x => /g$|ml$/.test(x.t))); if (h && noH(h).search(/\d+\s*(?:g|ml)/) < h.search(H100) && noH(h).search(/\d+\s*(?:g|ml)/) >= 0) first = 'perServing'; } } }
  const A = first === 'per100' ? col[0] : col[1], B = first === 'per100' ? col[1] : col[0], both = Object.keys(col[1]).length > 0, ratio = q ? (first === 'per100' ? q : 1 / q) : s ? s / 100 : null; r.ratio = both && ratio ? ratio : null;
  // sodium in mg is salt / 2.5
  for (const c of [A, B]) { if (!c.salt && c.sodium) { const v = c.sodium.mg || c.sodium.v <= 10 ? c.sodium.v : c.sodium.v / 1000; c.salt = { v: r3(v * 2.5), t: String(r3(v * 2.5)), bare: false }; r.fromSodium = true; } delete c.sodium; }
  if (lost.length && nameless.length && !both) { const flat = G.map(k => A[k]).filter(Boolean), up = { kj: A.kj, kcal: A.kcal }, from = Math.min(...lost.map(k => G.indexOf(k))), order = G.filter(k => A[k] || lost.includes(k)), cells = [...order.filter(k => G.indexOf(k) < from).map(k => A[k]), ...order.filter(k => G.indexOf(k) > from && A[k]).map(k => A[k]), ...nameless.map(ns => { const a = amount(ns[0].t); return a && { v: a.v, t: ns[0].t, bare: !a.unit, less: a.less }; })].filter(Boolean); if (cells.length === order.length && flat.length) { order.forEach((k, i) => { up[k] = cells[i]; }); const now = Object.fromEntries(Object.entries(A).filter(x => x[1]).map(([k, x]) => [k, x.v])), then = Object.fromEntries(Object.entries(up).filter(x => x[1]).map(([k, x]) => [k, x.v])), g0 = gap(now), g1 = gap(then); if (!faults(then).length && g1 !== null && g1 < 0.06 && (g0 === null || g1 < g0 || faults(now).length)) { Object.assign(A, up); r.notes.push('moved'); } else r.notes.push('slipped'); } else r.notes.push('slipped'); } else if (lost.length && nameless.length) r.notes.push('slipped');
  const a = settle(A, both ? B : null, r.ratio); r.per100 = a.v; r.repaired = a.changed; r.odd = a.odd; for (const k of Object.keys(B)) r.perServing[k] = B[k].v; r.less = Object.keys(A).filter(k => A[k]?.less); r.lessServing = Object.keys(B).filter(k => B[k]?.less); if (!has100 && !hasS && count(r.per100)) r.notes.push('noHeader'); r.table = Math.max(count(r.per100), count(r.perServing)) >= 3; return r;
}
/** Text read on the device, one printed row per line, columns two spaces apart. */
export function fromText(text) { let L = String(text || '').split('\n').map(tidy).filter(l => l.trim()); // salt and sugar are also ingredients: what stands before the heading of the table is not read
  const at = L.findIndex(l => HEADING.test(l)); if (at >= 0) { const rest = [L[at].slice(L[at].search(HEADING)), ...L.slice(at + 1)]; if (rest.some(l => /energ|enerq|enery|bren+w|calor|joul|ενερ|εεργ|kcal|kj/.test(l))) L = [...L.slice(Math.max(0, at - 2), at).filter(l => H100.test(l)), ...rest]; } return build(L, 'device'); }
/** The text a model wrote -> JSON. An answer cut off at the length limit keeps its complete rows. */
export function parseAnswer(text) { const t = String(text ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''); try { return JSON.parse(t); } catch {} const i = t.lastIndexOf('}'); if (i > 0 && /"rows"\s*:/.test(t)) for (const end of [']}', '}']) try { return { ...JSON.parse(t.slice(0, i + 1) + end), cut: true }; } catch {} return null; }
/** A serving size typed by the person turns a "per serving" table into numbers per 100 g. */
export const withServing = (reading, n, unit = 'g') => check({ ...reading, serving: { n, unit, text: `${n} ${unit}` } });
/** The server model's JSON { table, columns: [], rows: [{ label, cells: [] }] }. Anything of another shape counts as not read. */
export function fromServer(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.rows)) return blank('server'); const heads = (Array.isArray(j.columns) ? j.columns : []).map(c => String(c ?? '').slice(0, 80)), pct = heads.map(h => /%|(?<![\p{L}])(?:RI|NRV|GDA|AR|DV|ΠΠΑ|RM)(?![\p{L}])/iu.test(h) && !/\d\s*(?:g|ml)\b/i.test(h.replace(/\(.*?\)/g, ''))), f = heads.map(h => one(fold(h)));
  const keep = heads.map((_, i) => i).filter(i => !pct[i]), at = keep.findIndex(i => H100.test(f[i])), sv = keep.findIndex(i => !H100.test(f[i]) && (SRV.test(f[i]) || /\d\s*(?:g|ml)/.test(f[i]))), body = j.rows.slice(0, 30).filter(x => x && typeof x === 'object' && Array.isArray(x.cells)).map(x => `${x.label === null || x.label === 'null' ? '' : String(x.label ?? '').slice(0, 200)}  ${x.cells.slice(0, 5).filter((c, i) => c !== null && c !== 'null' && !(pct[i] && x.cells.length === heads.length)).map(c => String(c).slice(0, 80)).join('  ')}`), head = keep.map(i => heads[i]).join('  ');
  return build([head, ...body].map(tidy).filter(l => l.trim()), 'server', heads.length ? { has100: at >= 0, hasS: sv >= 0, serving: sv >= 0 ? heads[keep[sv]] : null, first: sv >= 0 && at > sv ? 'perServing' : 'per100' } : null);
}

/** reading -> what the confirm step shows. Pass a second, independent reading of the same photo to compare. */
export function check(a, b = null) {
  const n = {}, sure = {}, why = {}, say = (k, w) => { if (!fin(n[k])) return; (why[k] ||= []).includes(w) || why[k].push(w); sure[k] = 'look'; }; let from = 'per100'; const s = a.serving?.n, p = a.perServing || {};
  if (count(a.per100) >= 3 || count(p) < 3) { for (const k of FIELDS) if (fin(a.per100[k])) n[k] = a.per100[k]; }
  else { if (!s) return { ok: false, reason: 'servingUnknown', reading: a, perServing: p, serving: a.serving, basis: a.basis || 'g', n: {}, sure: {}, why: {}, faults: [], from: 'perServing', complete: false, confirmed: false }; from = 'perServing'; for (const k of FIELDS) if (fin(p[k])) n[k] = k === 'kj' || k === 'kcal' ? Math.round(p[k] * 100 / s) : r2(p[k] * 100 / s); }
  const f = faults(n), g = gap(n), e = fin(n.kj) ? n.kj : (n.kcal || 0) * 4.184, share = { fat: 37, carbohydrates: 17, protein: 17 }; for (const k of FIELDS) sure[k] = fin(n[k]) ? 'fair' : 'none';
  if (g !== null && g <= 0.06 && !f.length) { for (const k of ['kj', 'kcal']) if (fin(n[k])) sure[k] = 'high'; for (const k in share) if (fin(n[k]) && share[k] * n[k] / Math.max(e, 80) > 0.12) sure[k] = 'high'; } // a mistake in it would have shown in the energy
  if (from === 'per100' && a.ratio) for (const k of FIELDS) if (fin(p[k]) && fin(n[k])) { const w = n[k] * a.ratio, half = v => Number.isInteger(v) ? 0.5 : Number.isInteger(r3(v * 10)) ? 0.05 : 0.005, tol = k === 'kj' || k === 'kcal' ? Math.max(3, 0.015 * w) : half(p[k]) + half(n[k]) * a.ratio + 0.01 * w + 0.001; if (Math.abs(w - p[k]) > tol) { if (!(a.less || []).includes(k) && !((a.lessServing || []).includes(k) && w <= p[k])) say(k, 'columns'); } else if (a.way === 'device' && p[k] > (k === 'salt' ? 0.04 : 0.2)) sure[k] = 'high'; }
  if (b) for (const k of FIELDS) { const w = b.per100?.[k]; if (!fin(w) || !fin(n[k])) continue; if (Math.abs(w - n[k]) > 0.011 + 0.002 * n[k]) say(k, 'readings'); else if (sure[k] !== 'look') sure[k] = 'high'; }
  // one thing that cannot be true often means that every number stands one line off: then all are marked
  for (const x of f) for (const k of x.k) say(k, x.why); if (f.length) for (const k of G) say(k, 'slipped'); if (a.way === 'device') for (const k of G) if (n[k] === 0) say(k, 'zero'); for (const k of a.repaired || []) say(k, 'unitTrace'); if (a.way === 'device') for (const k of a.odd || []) if (sure[k] !== 'high') say(k, 'unitTrace');
  const need = ['fat', 'saturatedFat', 'carbohydrates', 'sugars', 'protein', 'salt'], miss = need.filter(k => !fin(n[k])), low = ['saturatedFat', 'sugars', 'fiber', 'protein', 'salt']; if (miss.length) for (const k of low) if (sure[k] === 'fair') say(k, 'missingLine'); // a line is missing, so its neighbours may have slipped into its place
  for (const w of ['slipped', 'moved']) if (a.notes?.includes(w)) for (const k of G) say(k, w); if (g === null && !a.ratio && !b) for (const k of FIELDS) say(k, 'alone');
  for (const [x, y] of [['sugars', 'protein'], ['fiber', 'protein'], ['saturatedFat', 'carbohydrates'], ['fiber', 'sugars'], ['protein', 'salt'], ['fat', 'protein']]) if (n[x] === n[y] && n[x] > 1) { for (const k of [x, y]) if (sure[k] !== 'high') say(k, 'sameAsRow'); }
  if (from === 'perServing') for (const k of FIELDS) say(k, 'computed'); if (a.fromSodium) say('salt', 'sodium'); for (const k of a.less || []) if (fin(n[k])) { (why[k] ||= []).push('less'); if (sure[k] === 'high') sure[k] = 'fair'; } if (a.notes?.includes('noHeader')) for (const k of FIELDS) say(k, 'noHeader'); if (n.salt > 5) say('salt', 'unusual'); if (n.fiber > 25) say('fiber', 'unusual');
  const got = count(n); return { ok: got >= 3, reason: got >= 3 ? '' : 'tooLittle', n, basis: a.basis || 'g', basisSure: Boolean(a.basis), serving: a.serving, sure, why, faults: f, from, complete: !miss.length && (fin(n.kj) || fin(n.kcal)), confirmed: false };
}

/* ---- the ingredient list ---- */
const HEAD = /^\s*(?:ingredients?|zutaten|ingr[eé]dients?|συστατικ[αά]|ingredientes|ingredienti|ingr\.?)\s*[:：.]?\s*/iu;
/** Letters of two alphabets in one word (ΣΟЈΑΣ with a Cyrillic J): a word check would miss the allergen. */
export const mixed = t => (String(t).match(/\p{L}+/gu) || []).filter(w => [/\p{Script=Latin}/u, /\p{Script=Greek}/u, /\p{Script=Cyrillic}/u].filter(re => re.test(w)).length > 1);
/** A model that repeats itself: the same three words five times or more. */
export function loops(t) { const w = String(t).toLowerCase().split(/[\s,;]+/).filter(Boolean), c = new Map(); for (let i = 0; i + 2 < w.length; i++) { const k = w.slice(i, i + 3).join(' '), n = (c.get(k) || 0) + 1; if (n >= 5) return true; c.set(k, n); } return false; }
/** Server JSON -> { ok, text, contains, language, complete, doubt, allergens }. `allergens` is always 'unknown': a list read by a machine can miss or invent a word, so nobody may be told what is not in the food. */
export function ingredients(j) {
  const none = { ok: false, text: '', contains: '', language: null, complete: false, doubt: ['notRead'], allergens: 'unknown', confirmed: false }; if (!j || typeof j !== 'object' || j.list === false || typeof j.ingredients !== 'string') return none;
  const t = j.ingredients.replace(/\s+/g, ' ').trim().replace(HEAD, '').slice(0, 4000), doubt = []; if (t.replace(/[^\p{L}]/gu, '').length < 3) return none;
  if (/\[\?\]/.test(t)) doubt.push('unread'); if (j.complete !== true) doubt.push('cut'); if ((t.match(/[([]/g) || []).length !== (t.match(/[)\]]/g) || []).length) doubt.push('brackets'); if (loops(t)) doubt.push('loop'); if (mixed(t).length) doubt.push('letters');
  return { ok: !doubt.includes('loop'), text: t, contains: typeof j.contains === 'string' ? j.contains.replace(/\s+/g, ' ').trim().slice(0, 600) : '', language: /^[a-z]{2}$/i.test(j.language || '') ? j.language.toLowerCase() : null, complete: !doubt.length, doubt, allergens: 'unknown', confirmed: false };
}
const LISTHEAD = /(?:^|\n|\s{2}|[.:]\s?)(?:our |unsere )?(?:(?:[il1|]?n)?gr[eé]d[il1]e[nm]t[esi]*|ingr\.?(?=\s*:)|zutaten|συ[στ]*[εα]τικ[αά]|σύνθεση|ingredienti)\s*[:：.;]?\s*/iu, LISTEND = /nutrition(?!al yeast)|nährwert|valeurs? (?:nutri|énerg)|διατροφικ|διαθρεπτικ|storage|store in|keep refrig|aufbewahr|kühl und trocken|conserver|best before|mindestens haltbar|φυλάσσ|διατηρ|ανάλωση/iu;
/** The ingredient part of a text read on the device: from the heading to the storage or nutrition words. Without a heading the whole text, if it looks like a list, marked as cut. */
export function ingredientsFromText(text) { const t = String(text || '').replace(/-\n(?=\p{Ll})/gu, ''), m = LISTHEAD.exec(t), rest = m ? t.slice(m.index + m[0].length) : t; if (!m && (t.match(/,/g) || []).length < 4) return ingredients(null); const e = rest.search(LISTEND), r = ingredients({ ingredients: rest.slice(0, e > 8 ? e : 3000), complete: Boolean(m) }); r.doubt = [...new Set([...r.doubt, 'device'])]; r.complete = false; return r; }
