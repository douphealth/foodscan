
// price-refresh/refresh/src/namelink.mjs (written by tools/namelink-worker.mjs: do not edit here)
const fsNames = /* @__PURE__ */ (() => {
/* FoodScan 73 · verified name -> observatory product matcher.
 *
 * posokanei.gov.gr publishes ~10k products with daily chain prices but no barcodes. This module links a barcode to an
 * observatory product ONLY when a barcode-carrying record (e-katanalotis, a chain e-shop page, Open Food Facts) names the
 * same product exactly:
 *   1. same brand (phonetic Greek/Latin skeleton, e.g. "ΜΕΒΓΑΛ" = "MEVGAL"),
 *   2. same pack size (parsed exactly; multipacks as totals; within 0.5 %),
 *   3. every descriptive word of the barcode record is found in the observatory name (abbreviations allowed: "ΣΤΟΜ." = "Στοματικό"),
 *   4. no conflicting variant: every number (fat %, No 2, 0 %) must be on both sides, and a variant word on the observatory
 *      side (light, zero, decaf, a flavour, lactose free, ...) must also be on the barcode side,
 *   5. the result is unique: exactly one observatory product passes, and (in buildLinks) no other barcode claims it.
 * Anything else is "no match". It never guesses: a missing link is safe, a wrong link is not.
 * Pure functions, no I/O: runs in Node and in a Worker. */

const GREEK_FROM_LATIN = { A: 'Α', B: 'Β', E: 'Ε', H: 'Η', I: 'Ι', K: 'Κ', M: 'Μ', N: 'Ν', O: 'Ο', P: 'Ρ', T: 'Τ', X: 'Χ', Y: 'Υ', Z: 'Ζ' };
const LATIN_FROM_GREEK = Object.fromEntries(Object.entries(GREEK_FROM_LATIN).map(([l, g]) => [g, l]));
const G2L = { Α: 'a', Β: 'v', Γ: 'g', Δ: 'd', Ε: 'e', Ζ: 'z', Η: 'i', Θ: 'th', Ι: 'i', Κ: 'k', Λ: 'l', Μ: 'm', Ν: 'n', Ξ: 'ks', Ο: 'o', Π: 'p', Ρ: 'r', Σ: 's', Τ: 't', Υ: 'y', Φ: 'f', Χ: 'h', Ψ: 'ps', Ω: 'o' };
const isGreek = c => c >= 'Α' && c <= 'Ω';
const isLatin = c => c >= 'A' && c <= 'Z';

/** Upper-case, accent-free, NFKC; Latin look-alike letters inside Greek words become Greek ("ΓΙAOYΡ" -> "ΓΙΑΟΥΡ"). */
function canon(s) {
  let t = String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/ς/g, 'Σ').replace(/Σ/g, 'Σ');
  t = t.replace(/[’'`´]/g, '').replace(/([\p{L}.])(\d{1,3}\s*\/\s*\d)/gu, '$1 $2').replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2')
    .replace(/\([^()]*-\s*\d[^()]*(\)|$)/g, ' ')                 // promo notes: "(-0.70", "(2Τ-0.7)"
    .replace(/(^|[^\p{L}])(NO|NR|N|ΝΟ|Ν)\s*[.:]?\s*(?=\d)/gu, '$1N');  // "N. 6", "No 2" -> "N6"/"N2"
  return t.replace(/[\p{L}\p{N}]+/gu, w => {
    let g = 0, l = 0; for (const c of w) { if (isGreek(c)) g++; else if (isLatin(c)) l++; }
    if (g && l) return [...w].map(c => GREEK_FROM_LATIN[c] || c).join('');
    return w;
  });
}
/** Phonetic skeleton shared by Greek and Latin spellings. */
function skel(word) {
  let s = [...String(word)].map(c => G2L[c] ?? c.toLowerCase()).join('');
  s = s.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/w/g, 'v').replace(/j/g, 'i')
    .replace(/kh|ch/g, 'h').replace(/mp/g, 'b').replace(/nt/g, 'd').replace(/gk|gg/g, 'g').replace(/ou|oy/g, 'u')
    .replace(/ai/g, 'e').replace(/ei|oi|yi|y/g, 'i').replace(/v/g, 'b').replace(/x/g, 'ks').replace(/o/g, 'o')
    .replace(/(.)\1+/g, '$1');
  return s;
}

const UNIT = [
  [/^(KG|ΚΓ|KGR|ΚΙΛ|ΚΙΛΟ|ΚΙΛΑ|ΚΙΛΩΝ|KILO)$/, 'kg', 1], [/^(G|GR|GRS|ΓΡ|ΓΡΑΜ|ΓΡΑΜΜΑΡΙΑ|GRAM|Γ)$/, 'kg', 0.001],
  [/^(L|LT|LTR|LTS|ΛΙΤ|ΛΙΤΡΟ|ΛΙΤΡΑ|ΛΤ|Λ|LITRE|LITER)$/, 'l', 1], [/^(ML|ΜΛ|MLT)$/, 'l', 0.001], [/^(CL|ΕΚ)$/, 'l', 0.01],
  [/^(ΤΕΜ|TEM|ΤΜΧ|PCS|PC|ΤΕΜΑΧΙΑ|ΤΕΜΑΧΙΟ|ΤΕΜΑΧ|Τ|ΦΑΚ|ΦΑΚΕΛΑΚΙΑ|ΚΑΨΟΥΛΕΣ|ΚΑΨ|CAPS|ΜΕΖΟΥΡΕΣ|ΜΕΖ|ΠΛΥΣΕΙΣ|ΠΛ|ΜΠΟΥΚΑΛΙΑ)$/, 'pcs', 1],
];
const unitOf = u => { const x = String(u).replace(/[Μ]/g, 'M').replace(/[Κ](?=G)/g, 'K'); for (const [re, unit, f] of UNIT) if (re.test(u) || re.test(x)) return [unit, f]; return null; };

/** Every size mention in a name, as {unit, amount, raw, at, end}. "2X200G" -> 0.4 kg; "12/370G" (case count) -> 0.37 kg. */
function sizes(name) {
  const t = canon(name).replace(/(\d)\s*[XΧ×*]\s*(?=\d)/g, '$1X').replace(/\(\s*(\d)/g, ' $1');
  const out = [];
  const re = /(?:^|[^\p{L}\p{N}.])(?:(\d{1,3})\s*\/\s*)?(?:(\d{1,3})\s*X\s*)?(\d+(?:\.\d+)?)\s*([\p{L}]{1,10})(?![\p{L}])/gu;
  for (const m of t.matchAll(re)) {
    const u = unitOf(m[4]); if (!u) continue;
    const n = Number(m[3]); if (!(n > 0)) continue;
    const mult = m[2] ? Number(m[2]) : 1;
    if (u[0] === 'pcs' && m[1] && !m[2]) { /* "2/48TEM": 2 = case count */ }
    out.push({ unit: u[0], amount: Math.round(n * u[1] * mult * 1e6) / 1e6, raw: m[0].trim(), at: m.index, end: m.index + m[0].length, multi: mult > 1 });
  }
  return out;
}
/** The one pack size a record states, or null if none or if two different sizes conflict. Pieces only if no weight/volume. */
function packSize(name, quantityField) {
  let s = sizes(name);
  if (!s.length && quantityField) s = sizes(String(quantityField));
  const wv = s.filter(x => x.unit !== 'pcs'), use = wv.length ? wv : s;
  if (!use.length) return null;
  const multi = use.filter(x => x.multi), cand = multi.length ? multi : use;
  const first = cand[cand.length - 1];
  for (const x of cand) if (x.unit !== first.unit || Math.abs(x.amount - first.amount) > first.amount * 0.005) return null;
  return { unit: first.unit, amount: first.amount };
}
/** How many units a pack holds: "4x250ml" -> 4, "1.5 L (6ΤΕΜ)" -> 6, "1lt" -> 1. A case count ("12/500G") is not a pack. */
function packCount(name, quantityField) {
  let s = sizes(name);
  if (!s.some(x => x.unit !== 'pcs') && quantityField) s = s.concat(sizes(String(quantityField)));
  const wv = s.filter(x => x.unit !== 'pcs');
  if (!wv.length) return 1;
  const multi = wv.find(x => x.multi);
  if (multi) { const m = /(\d{1,3})\s*X\s*\d/.exec(multi.raw.replace(/^\d{1,3}\s*\/\s*/, '')); return m ? Number(m[1]) : 1; }
  const pcs = s.find(x => x.unit === 'pcs' && x.amount > 1 && x.amount <= 48);
  return pcs ? pcs.amount : 1;
}
const sameSize = (a, b) => !!a && !!b && a.unit === b.unit && Math.abs(a.amount - b.amount) <= Math.max(a.amount, b.amount) * 0.005;

const STOP = new Set(['και', 'με', 'του', 'της', 'των', 'για', 'σε', 'απο', 'το', 'τα', 'η', 'ο', 'οι', 'στο', 'στη', 'στην', 'and', 'with', 'the', 'of', 'de', 'di', 'la', 'le', 'el', 'en', 'a', 'kai', 'me',
  'συσκευασια', 'σκευασια', 'κουτι', 'φιαλη', 'φιαλες', 'πλαστικη', 'γυαλινη', 'μπουκαλι', 'βαζο', 'pet', 'κ/τ', 'kt', 'κτ', 'ελλην', 'ελληνικο', 'ελληνικη', 'ελληνικα', 'ελληνικος', 'ελληνικοσ',
  'gluten', 'free', 'νεο', 'new', 'προσφορα', 'δωρο', 'εκπτωση', 'τιμη', 'τιμ', 'πακετο', 'pack', 'ενα', 'τεμ', 'τεμαχια', 'τεμαχιο']);
const STOP_SK = new Set([...STOP].map(w => skel(canon(w))));
/** Variant words: if the observatory name has one of these, the barcode record must have it too (a missing one is a different product). */
const VARIANT = ['light', 'λαιτ', 'ελαφρυ', 'ελαφρια', 'zero', 'ζερο', 'μηδεν', 'χωρισ', 'χωρις', 'without', 'free', 'decaf', 'ντεκαφ', 'αποκαφεινωμενοσ', 'αποκαφεινωμενος', 'bio', 'βιο', 'βιολογικο', 'βιολογικη', 'βιολογικοσ', 'βιολογικος', 'organic',
  'λακτοζη', 'λακτοζησ', 'lactose', 'πληρεσ', 'πληρες', 'πληρη', 'αποβουτυρωμενο', 'ημιαποβουτυρωμενο', 'μαυρη', 'λευκη', 'γαλακτοσ', 'γαλακτος', 'υγειασ', 'bitter', 'ολικησ', 'ολικης', 'integrale', 'whole', 'σικαλησ', 'σικαλης', 'πολυσπορο', 'πολυσπορα',
  'φραουλα', 'φραουλασ', 'βανιλια', 'βανιλιασ', 'σοκολατα', 'σοκολατασ', 'κακαο', 'μελι', 'λεμονι', 'λεμονιου', 'πορτοκαλι', 'πορτοκαλιου', 'μηλο', 'μηλου', 'ροδακινο', 'βερικοκο', 'κερασι', 'βυσσινο', 'μπανανα', 'καρυδα', 'φουντουκι', 'φουντουκιου', 'αμυγδαλο', 'αμυγδαλου', 'φιστικι', 'καραμελα', 'καφε', 'κανελα', 'μεντα', 'δυοσμοσ', 'τζιντζερ', 'ντοματα', 'πιπερι', 'ριγανη', 'σκορδο', 'κρεμμυδι', 'τυρι', 'μπεικον', 'barbeque', 'bbq', 'αλατι', 'αλατισμενο', 'ανάλατο', 'αναλατο', 'πικαντικο', 'καυτερο', 'γλυκο', 'γλυκια', 'ξινο',
  'strawberry', 'vanilla', 'chocolate', 'cocoa', 'honey', 'lemon', 'orange', 'apple', 'peach', 'cherry', 'banana', 'coconut', 'hazelnut', 'almond', 'caramel', 'coffee', 'cinnamon', 'mint', 'menta', 'spearmint', 'peppermint', 'ginger', 'tomato', 'pepper', 'garlic', 'onion', 'cheese', 'bacon', 'salt', 'salted', 'unsalted', 'spicy', 'hot', 'sweet', 'sour', 'lime', 'mango', 'berries', 'berry', 'raspberry', 'blueberry', 'forest', 'tropical', 'pineapple', 'grapefruit', 'watermelon', 'melon', 'kiwi', 'passion', 'pistachio', 'cookies', 'cream', 'κρεμα', 'white', 'black', 'dark', 'milk', 'red', 'green', 'blue', 'yellow', 'pink', 'gold', 'silver',
  'κοτοπουλο', 'μοσχαρι', 'χοιρινο', 'γαλοπουλα', 'ψαρι', 'τονοσ', 'σολομοσ', 'sensitive', 'whitening', 'kids', 'παιδικο', 'baby', 'βρεφικο', 'men', 'women', 'normal', 'κανονικο', 'mini', 'μινι', 'maxi', 'μαξι', 'super', 'ultra', 'extra', 'plus', 'max', 'intense', 'classic', 'κλασικο', 'original', 'fresh', 'φρεσκο', 'φρεσκια', 'φρεσκοσ', 'μακρασ', 'μακρας', 'διαρκειασ', 'υψηλησ', 'παστεριωσησ', 'στραγγιστο', 'αγελαδοσ', 'αγελαδινο', 'προβειο', 'κατσικισιο', 'αιγοσ', 'αιγοπροβειο'];
const VARIANT_SK = new Set(VARIANT.map(w => skel(canon(w))));
const isVariant = sk => VARIANT_SK.has(sk) || [...VARIANT_SK].some(v => v.length >= 5 && sk.length >= 5 && (sk.startsWith(v) || v.startsWith(sk)) && Math.abs(sk.length - v.length) <= 3);

/** Name -> descriptive tokens: {w (canonical), sk (skeleton), num (true for number-bearing tokens)}; size mentions removed. */
function tokens(name) {
  let t = canon(name);
  // drop size mentions and case counts ("12/", "24/") so only descriptive words and variant numbers stay
  t = t.replace(/(\d)\s*[XΧ×*]\s*(?=\d)/g, '$1X');
  for (const s of sizes(name).sort((a, b) => b.raw.length - a.raw.length)) t = t.split(canon(s.raw).replace(/(\d)\s*[XΧ×*]\s*(?=\d)/g, '$1X')).join(' ');
  t = t.replace(/(^|\s)\d{1,3}\s*\/(?=\s|\d|$)/g, ' ').replace(/(\d)\s*%/g, '$1%');
  const out = [];
  // "ΑΝΤ/ΚΟ", "ΟΔ/ΜΑ": a word written as first letters / last letters; it stands for any word with that start and end
  t = t.replace(/(^|[^\p{L}])(\p{L}{1,6})\/(\p{L}{1,4})(?![\p{L}])/gu, (m, a, x, y) => { out.push({ w: x + '/' + y, sk: skel(x) + '/' + skel(y), num: false, slash: [skel(x), skel(y)] }); return a + ' '; });
  for (const raw of t.split(/[^\p{L}\p{N}%.+]+/u)) {
    for (const w0 of raw.split(/\.(?!\d)/)) {
      const w = w0.replace(/^[.+]+|[.+]+$/g, ''); if (!w) continue;
      const num = /\d/.test(w);
      const sk = num ? w.replace(/^(NO|N|ΝΟ|Ν|NR|ΝΡ)(?=\d)/, '').replace(/[^\d.%+]+$/, '').replace(/^0+(?=\d)/, '').replace(/\.0+(?=%|\+|$)/, '') : skel(w);
      if (!num && (sk.length < 1 || STOP_SK.has(sk))) continue;
      if (!num && w.length === 1) { out.push({ w, sk, num, init: true }); continue; } // initial ("Γ." = "Γάλακτος"): never required, may confirm a variant
      out.push({ w, sk, num });
    }
  }
  return out;
}
const tokMatch = (a, b) => {
  if (a.num || b.num) return a.num && b.num && a.sk === b.sk;
  if (a.sk === b.sk) return true;
  if (a.slash || b.slash) {
    const [sl, o] = a.slash ? [a, b] : [b, a]; if (o.slash) return false;
    return o.sk.length >= sl.slash[0].length + sl.slash[1].length && o.sk.startsWith(sl.slash[0]) && o.sk.endsWith(sl.slash[1]);
  }
  const [s, l] = a.sk.length <= b.sk.length ? [a.sk, b.sk] : [b.sk, a.sk];
  return s.length >= 3 && l.startsWith(s);
};

/** Brand of an observatory product as skeleton tokens (brand field, else first word of the name). */
function brandSk(brand, name) {
  const b = tokens(brand || '').filter(t => !t.num).map(t => t.sk);
  if (b.length) return b;
  const n = tokens(name || ''); return n.length ? [n[0].sk] : [];
}
const joinSk = a => a.join('');
/** Where a brand (skeleton tokens) occurs inside a token list (exact skeleton; spacing-insensitive: "COCA COLA" = "COCACOLA"). Returns [start, end) or null. */
function findBrand(toks, bsk) {
  const want = joinSk(bsk); if (!want) return null;
  for (let i = 0; i < toks.length; i++) {
    let acc = '';
    for (let j = i; j < toks.length && acc.length < want.length; j++) {
      if (toks[j].num) break;
      acc += toks[j].sk; if (acc === want) return [i, j + 1];
    }
  }
  return null;
}

/** Prepares the observatory catalogue: one entry per product with size, brand and tokens, indexed by size. */
function indexCatalogue(products, { countries = ['GR'] } = {}) {
  const bySize = new Map(), list = [], df = new Map();
  for (const p of products) {
    if (!p || !p.id || !p.name) continue;
    if (!(p.retailer_prices || []).some(r => countries.includes(r.country)) && !(p.available_countries || []).some(c => countries.includes(c))) continue;
    const u = String(p.unit || '').toLowerCase(), q = Number(p.unit_quantity);
    const fromField = q > 0 && ['kg', 'l', 'pcs'].includes(u) ? { unit: u, amount: q } : null;
    const fromName = packSize(p.name);
    const size = fromField || fromName; if (!size) continue;
    // the stated size must not contradict the size written in the name
    const bad = !!(fromField && fromName && fromName.unit === fromField.unit && !sameSize(fromField, fromName));
    const e = { bad, count: packCount(p.name), id: p.id, name: p.name, brand: p.brand || '', private_label: !!p.private_label, size, bsk: brandSk(p.brand, p.name), toks: tokens(p.name),
      cat: new Set(tokens([p.category, p.subcategory].filter(Boolean).join(' ')).map(t => t.sk)) };
    for (const sk of new Set(e.toks.filter(t => !t.num).map(t => t.sk))) df.set(sk, (df.get(sk) || 0) + 1);
    e.bpos = findBrand(e.toks, e.bsk);
    list.push(e);
    for (const sz of bad ? [fromField, fromName] : [size]) {
      const k = sz.unit + ':' + Math.round(sz.amount * 1000);
      if (!bySize.has(k)) bySize.set(k, []); bySize.get(k).push(e);
    }
  }
  return { list, bySize, df };
}
/** An observatory word the barcode record does not mention is tolerated only if it is a generic word: part of the product's
 *  own category, or common across the catalogue (>= GENERIC_DF products), and never a variant word. A rare word ("Ricco",
 *  "Intenso", "Με Ρόδι") names a product line, so the match is refused. */
const GENERIC_DF = 40;
const isGeneric = (idx, cand, t) => !isVariant(t.sk) && (cand.cat.has(t.sk) || [...cand.cat].some(c => c.length >= 4 && (c.startsWith(t.sk) || t.sk.startsWith(c))) || (idx.df.get(t.sk) || 0) >= GENERIC_DF);
function sizeCandidates(idx, size) {
  const out = [], base = Math.round(size.amount * 1000);
  for (const d of [-1, 0, 1]) for (const e of idx.bySize.get(size.unit + ':' + (base + d)) || []) if (!out.includes(e) && (sameSize(e.size, size) || e.bad)) out.push(e);
  return out;
}

/** Compares one barcode record with one observatory product of the same size. Returns null (no) or {extras, matched}. */
function compare(src, cand, srcBrandSk) {
  // 1. brand
  const bPos = findBrand(src.toks, cand.bsk);
  const brandOK = bPos || (srcBrandSk && srcBrandSk.length && joinSk(srcBrandSk) === joinSk(cand.bsk));
  if (!brandOK) return null;
  const sTok = src.toks.filter((t, i) => !(bPos && i >= bPos[0] && i < bPos[1]) && !(srcBrandSk && t.sk === joinSk(srcBrandSk)));
  const cTok = cand.toks.filter((t, i) => !(cand.bpos && i >= cand.bpos[0] && i < cand.bpos[1]) && !t.init);
  // 2. numbers must agree both ways
  const sn = new Set(sTok.filter(t => t.num).map(t => t.sk)), cn = new Set(cTok.filter(t => t.num).map(t => t.sk));
  for (const n of sn) if (!cn.has(n)) return null;
  for (const n of cn) if (!sn.has(n)) return null;
  // 3. every descriptive word of the barcode record must be in the observatory name (abbreviation / inflection allowed)
  const used = new Set();
  for (const s of sTok) {
    if (s.num || s.init) continue;
    let hit = -1;
    for (let j = 0; j < cTok.length; j++) if (!cTok[j].num && tokMatch(s, cTok[j])) { hit = j; break; }
    if (hit < 0) {
      // "COCACOLA" vs "COCA COLA", "ΟΔ/ΜΑ" style splits: try two adjacent observatory words
      for (let j = 0; j + 1 < cTok.length && hit < 0; j++) if (s.sk === cTok[j].sk + cTok[j + 1].sk) { hit = j; used.add(j + 1); }
    }
    if (hit < 0) return null;
    used.add(hit);
  }
  // 4. a variant word on the observatory side must be on the barcode side too
  // an initial ("Χ." "Ζ" in "ΜΠΙΣΚ. Χ. Ζ") must stand for an unused observatory word with that first letter
  let extras = cTok.filter((t, j) => !t.num && !used.has(j));
  for (const s of sTok.filter(s => s.init)) {
    const k = extras.findIndex(t => t.sk[0] === s.sk[0]); if (k < 0) return null; extras = extras.filter((_, i) => i !== k);
  }
  const matched = sTok.filter(t => !t.num && !t.init).length;
  return { extras, matched };
}

/** Best observatory product for one barcode record, or a reason why none. */
const plain = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const isPromoPack = name => /\(\s*(\d+\s*[ΤT]\.?\s*)?-\s*\d|\+\s*\d+\s*(%|ΔΩΡΟ|ΔΩΡΕΑΝ|FREE)|(?<![\d.])\d\s*\+\s*\d(?![\d.]*\s*(KG|G|ΚΙΛ))|ΔΩΡΟ|ΔΩΡΕΑΝ|(?<![\p{L}])(ΣΕΤ|SET|PROMO)(?![\p{L}])/iu.test(plain(name));
function matchOne(idx, rec, { minWords = 1 } = {}) {
  // price-marked or bundle packs ("(-0.70)", "1+1 ΔΩΡΟ", "+20%") have their own barcode and their own shelf price
  if (isPromoPack(rec.name)) return { reason: 'promo_pack' };
  const size = rec.size || packSize(rec.name, rec.quantity);
  if (!size) return { reason: 'no_size' };
  const src = { toks: tokens(rec.name) };
  const srcBrandSk = rec.brand ? brandSk(rec.brand, '') : null;
  // every observatory product of that size and brand that contains all the record's words "covers" it
  const covers = [];
  for (const c of sizeCandidates(idx, size)) {
    const r = compare(src, c, srcBrandSk);
    if (r && r.matched >= minWords) covers.push({ c, ...r });
  }
  if (!covers.length) return { reason: 'no_candidate' };
  // under-specified: the record fits two products (e.g. "ΓΑΛΑ 1L" fits "Γάλα 1L" and "Γάλα Light 1L") -> refuse
  if (covers.length > 1) return { reason: 'ambiguous', options: covers.map(h => h.c.name) };
  const h = covers[0];
  // "1lt" is not "4x250ml", and "1.5 L (6ΤΕΜ)" is not one 1,5 lt bottle: the number of units in the pack must agree
  const count = packCount(rec.name, rec.quantity);
  if (count !== h.c.count) return { reason: 'pack_count_differs', got: h.c.name, gotId: h.c.id, counts: [count, h.c.count], extras: h.extras.map(t => t.w), matched: h.matched, size };
  if (h.c.bad) return { reason: 'observatory_size_inconsistent', got: h.c.name };
  const bad = h.extras.filter(t => !isGeneric(idx, h.c, t));
  if (bad.length) return { reason: 'extra_specific_words', got: h.c.name, words: bad.map(t => t.w) };
  return { id: h.c.id, name: h.c.name, extras: h.extras.map(t => t.w), matched: h.matched, size };
}

/* FoodScan 116 · barcode -> observatory product by what the names SAY (pure, no I/O).
 *
 * Why: the observatory (posokanei.gov.gr) has today's price of ~10,000 products in ten chains, but no barcodes. Until 115 a barcode was
 * linked only when two names agreed word for word, or when Bazaar showed the same price to the cent in the same three days. Bazaar stopped
 * on 24 Nov 2026, so no new link was made since, and 86 % of the observatory never reached a shopper.
 *
 * This linker reads every name a barcode has (Open Food Facts, Bazaar, e-katanalotis, Lidl), in Greek, English or Greeklish, and looks for
 * the one observatory product that says the same:
 *   BRAND    the brand of the observatory product stands in the record (Greek/Latin skeleton), or the GS1 company number of the barcode
 *            belongs to that brand (learned from the links we already trust);
 *   SIZE     when the record states a size it is the same size and the same number of packs;
 *   NUMBERS  fat %, No 6, 0 % agree;
 *   KIND     a word that makes another product (light, strawberry, goat, bio ...) is on both sides or on none;
 *   WORDS    what is left is weighed by how rare each word is;
 *   PRICE    an older price of the same chain may support a link or speak against it; it never makes one on its own;
 *   ALONE    the second best observatory product is clearly worse.
 * The result carries a grade: 's' (sure: shown as this product) or 'l' (likely: shown with the observatory's own name and "check the pack").
 * Everything else stays unlinked. How often each grade is right: see grade() below. */

/* One idea, many spellings. Each line: words (any language, any ending) that mean the same on a label. `!` in front: the word makes ANOTHER product,
 * so it must be on both sides. Stems are compared by their beginning. */
const IDEAS = `
milk γαλα γαλακτ gala
!milko-drink milko μιλκο
!milcafe μιλκαφε
!butter βουτυρ voutir beurre
!buttermilk ξινογαλ αριαν ariani
!kefir κεφιρ
yogurt yoghurt γιαουρτ giaourt yaourt joghurt
cheese τυρι tiri tyri fromage
!feta φετα
!gouda γκουντα
!edam ενταμ
!emmental εμενταλ
!regato ρεγκατο
!kasseri κασερι
!graviera γραβιερ
!kefalotyri κεφαλοτυρ
!kefalograviera κεφαλογραβιερ
!halloumi χαλουμι
!mozzarella μοτσαρελ
!parmesan παρμεζαν parmigiano
!cheddar τσενταρ
!cottage κοτατζ
!philadelphia φιλαδελφια
!manouri μανουρι
!anthotyro ανθοτυρ
!mizithra μυζηθρ
!goat κατσικ katsik
!sheep προβει provei
!cow αγελαδ agelad
!strained στραγγιστ straggist greek-style
!whole-grain wholegrain wholemeal wholewheat ολικη olikis vollkorn integral ολικησ αλεσησ
!rye σικαλ
!oat βρωμ oats avena avoine βρωμη
!corn καλαμποκ kalampok maize
!barley κριθαρ κριθιν
!carob χαρουπ
!multigrain πολυσπορ multiseed πολυδημητριακ
!spelt ζεα ντινκελ dinkel
!chocolate σοκολατ sokolat chocolat schokolade choco choc σοκ
!cocoa κακαο cacao kakao
!dark-choc υγειας υγεια bitter noir dark μαυρ
!white λευκ λευκη leuki
!milk-choc γαλακτος γαλ
!hazelnut φουντουκ fountouk noisette
!almond αμυγδαλ amigdal
!walnut καρυδι καρυδια karidi
!peanut αραπικ φιστικοβουτυρ
!pistachio φιστικι αιγινης
!cashew κασιους
!sesame σουσαμ tahini ταχιν
!honey μελι meli miel honig μελιου
!strawberry φραουλ fraoul fraise erdbeer
!banana μπαναν
!apple μηλο μηλου milo pomme μηλα
!pear αχλαδ
!peach ροδακιν rodakin peche
!apricot βερικοκ abricot verikok
!cherry κερασ kerasi
!sourcherry βυσσιν visin sour-cherry
!orange πορτοκαλ portokal πορτοκαλαδα orangeade
!lemon λεμον lemoni λεμοναδ λεμοναδα lemonade
!lime λαιμ μοσχολεμον
!mandarin μανταριν tangerine
!grapefruit γκρειπφρουτ
!pomegranate ροδι rodi
!grape σταφυλ stafil
!fig συκο
!raisin σταφιδ
!plum δαμασκην prune
!berries μουρα berry
!blueberry μυρτιλ μπλουμπερ
!raspberry ρασμπερ σμεουρ framboise
!cranberry κρανμπερ
!blackberry βατομουρ
!forestfruit δασους
!pineapple ανανα
!mango μανγκο
!coconut καρυδα karyda
!watermelon καρπουζ
!melon πεπον
!carrot καροτ
!aloe αλοη
!exotic tropical τροπικ εξωτικ
!vanilla βανιλι vanili vaniglia
!caramel καραμελ karamel
!coffee καφε kafe caffe
!espresso εσπρεσσο
!cappuccino καπουτσινο
!frappe φραπε
!filter φιλτρου φιλτρο filtre
!instant στιγμιαι
!decaf ντεκαφεινε αποκαφεινωμεν decaffeinated
!greekcoffee ελληνικος-καφες
!cinnamon κανελ kanel
!ginger τζιντζερ
!mint μεντα μινθη peppermint
!spearmint δυοσμ
!mastic μαστιχ
!tea τσαι tsai
!chamomile χαμομηλ
!green πρασιν
!red κοκκιν
!black μαυρο
!yellow κιτριν
!blonde ξανθ
!tomato ντοματ τοματ tomat domat
!paste πελτε πολτος
!ketchup κετσαπ
!mayo μαγιονεζ mayonnaise
!mustard μουσταρδ
!vinegar ξιδι ξυδι vinaigre
!balsamic βαλσαμικ
!garlic σκορδ skord ail
!onion κρεμμυδ kremid
!pepper πιπερ πιπερι
!paprika παπρικ πιπερια
!oregano ριγαν rigani
!basil βασιλικ
!thyme θυμαρ
!olive ελια ελιες elies kalamon καλαμων
!oliveoil ελαιολαδο elaiolado
!cornoil αραβοσιτελ καλαμποκελ
!condensed ζαχαρουχ
!evaporated εβαπορ
!sunflower ηλιελαιο ηλιοσπορ 
!salted αλατισμεν alatismen αλατι salt
!unsalted αναλατ
!barbecue μπαρμπεκιου bbq barbeque
!chili τσιλι πικαντικ πικαντικη spicy hot καυτερ
!sourcream ξινη
!bacon μπεικον
!ham ζαμπον zampon
!turkey γαλοπουλ galopoul dinde
!chicken κοτοπουλ kotopoul poulet
!pork χοιριν χοιρομερι
!beef μοσχαρ moschar
!salami σαλαμ
!sausage λουκανικ
!tuna τονο tono thon
!salmon σολομ
!sardine σαρδελ
!mackerel σκουμπρ
!cod βακαλ
!shrimp γαριδ garid
!squid καλαμαρ θραψαλ
!octopus χταποδ
!anchovy γαυρο αντζουγ
!lentil φακες φακη fakes
!chickpea ρεβυθ ρεβιθ revith
!bean φασολ fasol haricot
!giant γιγαντ
!pea αρακας αρακα μπιζελ arakas
!fava φαβα
!okra μπαμιες
!spinach σπανακ
!leek πρασο
!mushroom μανιταρ
!potato πατατα πατατες
chips πατατακια τσιπς crisps patatakia
!ruffled κυματιστ
bread ψωμι psomi pain brot
!toast τοστ
!pita πιτες πιτα
!tortilla τορτιγι
!burger μπεργκερ
!hotdog χοτ
rusk παξιμαδ paximad φρυγανι frygani rusks
!breadstick κριτσιν
!croissant κρουασαν
!cookie cookies
!soft-bite μαλακ
!tricolore τρικολορ
!speculoos speculos σπεκουλους
!wholegrainpepper χονδρ
!refill ανταλλακτ
!pump αντλια
!prefried προτηγαν
biscuit μπισκοτ biskot
!filled γεμιστ gemist
!cracker κρακερ
!wafer γκοφρετ gofret γκοφρετακι
!cake κεικ
cereal δημητριακ cornflakes
!muesli μουσλι
!granola γκρανολ κραντσ
!spaghetti σπαγγετι σπαγκετι spageti
!penne πεννες πενες pennes
!fusilli βιδες βιδα
!rigatoni ριγκατον
!linguine λιγκουινι
!tagliatelle ταλιατελ
!farfalle φιογκακι φαρφαλ
!macaroni μακαρον
!kofto κοφτο
!koftaki κοφτακι
!pastitsio παστιτσιο
!orzo κριθαρακ
!noodles νουντλς χυλοπιτ
!lasagna λαζανι
!trahana τραχαν
!gnocchi νιοκι
!conchiglie κοχυλ
!rice ρυζι rizi riz
!basmati μπασματ
!jasmine γιασεμι
!carolina καρολιν
!parboiled παρμποιλ parboil barboil bonnet
!arborio αρμποριο risotto ριζοτο
!brown καστανο
!glace γλασε
!bulgur πλιγουρι
!quinoa κινοα
!flour αλευρι aleuri farine
!semolina σιμιγδαλ
!starch νισεστε αμυλο
!yeast μαγια
!sugar ζαχαρ zaxari zahari
!nosugar zero ζερο
!stevia στεβια
!syrup σιροπι sirop
!jam μαρμελαδ marmelad confiture
!spread πραλιν pralin
!juice χυμος χυμο ximos jus
!drink φρουτοποτ αναψυκτικ soft-drink
!nectar νεκταρ
!icetea
!cola κολα
!soda σοδα
!tonic τονικ
water νερο nero eau
!sparkling ανθρακουχ aerated ξινο carbonated
beer μπιρα μπυρα mpira
!lager
!pilsner πιλσνερ pils
!weiss βαις
!radler
!alcoholfree alkoholfrei
!wine κρασι οινο vin
!rose ροζε
!icecream παγωτ
!sandwich σαντουιτς
!pudding πουτιγκ
!rizogalo ρυζογαλο
!creme κρεμα krema cream creme
!jelly ζελε
!dessert επιδορπι
!halva χαλβα
!bar μπαρα μπαρες mpara
!protein πρωτειν prwtein υψηλ
!collagen κολλαγον
!fiber ινες fibre
!light ελαφρυ ελαφρια λαιτ elafr allege ελαφρ lite
!skimmed αποβουτυρωμεν αποβουτυρωμ
!semi ημιαποβουτυρωμεν
!full πληρες πληρη plires
!lactosefree λακτοζ lactose
!glutenfree
!bio βιολογ viologik organic
!kids παιδικ παιδι junior
!baby βρεφικ βρεφ
!mini μινι
!maxi μαξι xxl
!family
!fresh φρεσκ
!longlife μακρας
!frozen κατεψυγμεν
!smoked καπνιστ kapnist fume
!roasted ψημεν καβουρδισμεν
!raw ωμα ωμο
!grated τριμμεν
!slices φετες slice φετακια
!sticks στικς
!crunchy τραγαν crunch crispy
!classic κλασικ classico
!original αυθεντικ
!extra εξτρα
!stock ζωμος κυβοι bouillon
!soup σουπα
!fillet φιλετ filet
!water-in
!oil-in ελαιο
!brine αλμη
!sweet γλυκ
!dijon ντιζον
!superior
!premium
!silver
!gold χρυσ
!strong δυνατ intense intenso
!mild απαλ
!isotonic ισοτονικ
!energy ενεργειακ
!choconut
!turkish λουκουμ
!nuts ξηροι
!pastilles παστιλ
!lollipop γλειφιτζ
!candy καραμελ-x
!gum τσιχλ
!marshmallow
!tsoureki τσουρεκ
!taramas ταραμ
!tzatziki τζατζικ
!hazelnutcream
!soy σογια soya
!cabbage λαχαν
!zucchini κολοκυθ
!eggplant μελιτζαν
!cucumber αγγουρ
!avocado αβοκαντο
!beetroot παντζαρ
!truffle τρουφα
!rocket ροκα
!napoletana ναπολιτ
!puttanesca
!bolognese μπολονε
!arrabbiata αραμπιατα
!carbonara καρμπονα
!pesto πεστο
!peperoni πεπερον
!special σπεσιαλ
!pizza πιτσα
!margherita μαργαριτα
!cheese-and
!sausagepie λουκανικοπιτ
!spinachcheesepie σπανακοτυροπιτ
!spinachpie σπανακοπιτ
!cheesepie τυροπιτ
!memories
!doubleblack double
`;
const conceptOf = new Map(), CUT = [], MAKES = new Set();
for (const line of IDEAS.trim().split('\n')) { const own = line[0] === '!', words = (own ? line.slice(1) : line).trim().split(/\s+/), id = '#' + words[0]; if (own) MAKES.add(id);
  for (const w of words) for (const s of [skel(canon(w))]) { if (s.length < 2) continue; if (!conceptOf.has(s)) { conceptOf.set(s, id); if (s.length >= 4) CUT.push([s, id]); } } }
MAKES.add('#still');
CUT.sort((a, b) => b[0].length - a[0].length);
const memo = new Map();
/** A word of a name as an idea ('#milk') or as its own skeleton, shortened to a stem. */
function idea(sk) {
  let r = memo.get(sk); if (r) return r;
  r = conceptOf.get(sk) || (CUT.find(([s]) => sk.startsWith(s) && sk.length - s.length <= 4) || [])[1] || (sk.length > 6 ? sk.slice(0, 6) : sk);
  if (memo.size > 60000) memo.clear(); memo.set(sk, r); return r;
}
const FREE = /(?:ΧΩΡΙΣ|ΧΩΡ\.?|Χ\.?|ΔΙΧΩΣ|WITHOUT|SANS|ΑΝΕΥ|XORIS|NO|0%)\s+(?:ΠΡΟΣΘΗΚΗ\s+|ΠΡΟΣΘΕΤΗ\s+|ADDED\s+)?(ΖΑΧΑΡ\p{L}*|SUGAR|ΛΑΚΤΟΖ\p{L}*|LACTOSE|ΓΛΟΥΤΕΝ\p{L}*|GLUTEN|ΑΛΑΤ\p{L}*|SALT|ΑΛΚΟΟΛ|ALCOHOL|ΚΑΦΕΙΝ\p{L}*|CAFFEINE)|(SUGAR|LACTOSE|GLUTEN|SALT|ALCOHOL|CAFFEINE)[\s-]*FREE/gu;
const FREEOF = w => /^(ΖΑΧΑΡ|SUGAR)/.test(w) ? '#nosugar' : /^(ΛΑΚΤ|LACT)/.test(w) ? '#lactosefree' : /^(ΓΛΟΥ|GLUT)/.test(w) ? '#glutenfree' : /^(ΑΛΑΤ|SALT)/.test(w) ? '#unsalted' : /^(ΑΛΚ|ALC)/.test(w) ? '#alcoholfree' : '#decaf';
/* said on one side only these mean little: every shop leaves them out */
const SOFT = new Set(['adhrak', '#classic', '#original', '#family', '#extra', '#fresh', '#longlife', '#frozen', '#cow', '#slices', '#crunchy', '#drink', '#juice', '#creme', '#salted', '#sugar', '#full', '#glutenfree', '#spread', '#filled', '#cookie', '#kids', '#mini', '#roasted', '#cola', '#macaroni', '#bar', '#paste', '#dessert', '#potato', '#toast', '#yellow', '#red', '#coffee', '#cocoa', '#sticks', '#fiber', '#milk-choc', '#olive', '#wine', '#raw', '#grated', '#forestfruit', '#sandwich', '#cereal', '#jam', '#flour', '#tea', '#semolina']);

/* two of one line on the two sides: two products, even when shops often leave the word out */
const APART = [['#still', 'adhrak', '#sparkling'], ['#vinegar', '#creme'], ['#mint', '#spearmint'], ['#soft-bite', '#crunchy'], ['#milk-choc', '#classic'], ['#wholegrainpepper', '#grated'], ['#refill', '#pump'], ['#prefried', '#classic'], ['#light', '#full', '#semi', '#skimmed'], ['#cow', '#goat', '#sheep'], ['#red', '#yellow', '#green', '#black', '#white', '#blonde', '#brown'], ['#spaghetti', '#penne', '#fusilli', '#rigatoni', '#linguine', '#tagliatelle', '#farfalle', '#kofto', '#orzo', '#noodles', '#lasagna', '#conchiglie', '#macaroni'], ['#classic', '#light', '#nosugar', '#strained'], ['#original', '#light', '#nosugar'], ['#milk-choc', '#dark-choc', '#white'], ['#family', '#mini'], ['#slices', '#grated', '#sticks'], ['#red', '#rose', '#white'], ['#frozen', '#fresh'], ['#filter', '#instant', '#espresso', '#greekcoffee', '#cappuccino', '#frappe'], ['#baby', '#kids']];
const apart = (a, b) => APART.some(g => { const x = g.filter(i => a.has(i)), y = g.filter(i => b.has(i)); return x.length && y.length && !x.some(i => y.includes(i)); });
/* said by one shop, left out by the next: no help, no harm */
const NOISE = new Set(['vegan', 'vegetarian', 'σνακ', 'snack', 'βαζο', 'taste', 'γευση', 'γευσης', 'flavour', 'flavor', 'προϊον', 'sleek', 'can', 'squeeze', 'squeezy', 'top', 'down'].map(w => skel(canon(w))));
/* foods that are made from animals unless the name says otherwise */
const ANIMAL = new Set(['#mayo', '#milk', '#yogurt', '#cheese', '#feta', '#butter', '#creme', '#icecream', '#burger', '#sausage', '#ham', '#chicken', '#turkey', '#salami']), veganIn = c => /VEGAN|ΒΙΓΚΑΝ|ΦΥΤΙΚ/iu.test(c.name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
/** Without the words that are the brand itself ("Coca-COLA" is not the idea "cola"). */
const plainOf = (r, key) => new Set([...r.ideas].filter(i => { const s = r.from.get(i); return !(Array.isArray(s) && s.every(w => w.length >= 3 && key.includes(w))) && i !== idea(key); }));
/** A name as a set of ideas and a set of numbers, without its size. */
function read(name) {
  let t = canon(name); const ideas = new Map(), nums = new Set();
  t = t.replace(FREE, (_, a, b) => { ideas.set(FREEOF(a || b), 1); return ' '; });
  t = t.replace(/ΧΩΡΙΣ\s+ΑΝΘΡΑΚΙΚ\p{L}*/gu, () => { ideas.set('#still', 1); return ' '; });
  t = t.replace(/ΕΛΑΦΡ\p{L}*\s+ΑΛΑΤΙΣΜΕΝ\p{L}*|LIGHTLY\s+SALTED/gu, () => { ideas.set('#lightsalt', 1); return ' '; });
  t = t.replace(/100\s*%/g, ' ');
  const list = tokens(t), vegan = list.some(x => /^vega/.test(x.sk)); for (const x of list) { if (x.init || x.slash) continue; if (x.num) { const n = x.sk.replace(',', '.'); if (/^\d/.test(n) && n.length <= 5) nums.add(n.replace('%', '')); continue; } if (x.sk.length < 2 || NOISE.has(x.sk)) continue; const i = idea(x.sk); ideas.set(i, [...(Array.isArray(ideas.get(i)) ? ideas.get(i) : []), x.sk]); }
  return { list, ideas: new Set(ideas.keys()), nums, from: ideas, vegan };
}
/* the shop's shelf may say these of a whole group; they still have to stand in the product's own name */
const QUALITY = new Set(['#protein', '#light', '#bio', '#lactosefree', '#glutenfree', '#nosugar', '#mustard', '#alcoholfree', '#decaf', '#kids', '#baby', '#whole-grain', '#frozen', '#fresh']);
const joined = a => a.join('');
/** Is this brand written in the record? Spaces do not matter, one wrong letter in a long name neither. */
function brandIn(rec, key) {
  if (!key || key.length < 2) return false;
  if (rec.spans.has(key)) return true;
  if (key.length >= 7) for (const w of rec.spans) if (Math.abs(w.length - key.length) <= 1 && w[0] === key[0] && near1(w, key)) return true;
  return false;
}
function near1(a, b) { if (a === b) return true; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }

const strip = e => String(e).replace(/^0+(?=\d{8,})/, '');
const company = e => { const c = strip(e); return c.length === 13 ? c.slice(0, 7) : ''; };
const ALIAS = {
  'abbasilopulos': ['ab', 'ab365', 'alfabita'],
  'abepilogi': ['ab', 'abbasilopulos'],
  'abkodagi': ['ab', 'abbasilopulos'],
  'abfreshgo': ['ab', 'abbasilopulos'],
  'sklabenitis': ['marata'],
  'marata': ['sklabenitis'],
  'mikresfarmesbunu': ['mikresfarmes'],
  'mrgrand': ['masutis', 'masutismrgrand'],
  'topomas': ['masutis', 'apototopomas'],
  'mikuzina': ['mimarket'],
  'migusto': ['mimarket'],
  'mifresko': ['mimarket'],
  'farmakukaki': ['kukaki', 'kukakis'],
  'ikogeniastergiu': ['stergiu'],
  'ikogeniahristodulu': ['hristodulu'],
  'ikogeniahalbatzi': ['halbatzi', 'halbatzis'],
  'afihetoglu': ['hetoglu', 'haitoglu'],
  'makedonikotahini': ['makedoniko', 'makedonikos', 'hetoglu'],
  'bensoriginal': ['bens', 'uklebens', 'unclebens'],
  'beselproaktib': ['besel'],
  'blahas': ['blaha'],
  'digestibe': ['papadopulu'],
  'kaprise': ['papadopulu'],
  'krispies': ['papadopulu'],
  'papadopulu': ['digestibe', 'kaprise', 'mirada', 'ptiber', 'papadopulos'],
  'bitaline': ['delta'],
  'milko': ['delta'],
  'delta': ['bitaline', 'milko'],
  'miplanet': ['planet'],
  'miliagiugeorgiu': ['agiugeorgiu', 'miliaggeorgiu'],
  'barila': ['mparila'],
  'nunu': ['friesladkabina', 'frieslad'],
};

/** How many packs: "6x330ml", and also "330ml x6". */
const countOf = name => { const m = /\d\s*(?:ML|CL|LT|L|GR|G|KG|ΓΡ|Γ|ΜΛ|ΛΤ)\.?\s*[XΧ×]\s*(\d{1,2})(?!\d|\s*(?:ML|G|ΓΡ|Γ))/u.exec(canon(name)); return m ? Number(m[1]) : packCount(name); };
/** The observatory, prepared once. */
function catalogue(products) {
  const list = [], byBrand = new Map(), df = new Map();
  for (const p of products) {
    if (!p?.id || !p.name || !(p.retailer_prices || []).some(r => r.country === 'GR' && r.price > 0)) continue;
    const u = String(p.unit || '').toLowerCase(), q = Number(p.unit_quantity), field = q > 0 && ['kg', 'l', 'pcs'].includes(u) ? { unit: u, amount: q } : null, own = packSize(p.name), size = field || own;
    if (!size || (field && own && field.unit === own.unit && !sameSize(field, own))) continue;
    const r = read(p.name), bsk = brandSk(p.brand, p.name); while (bsk.length > 1 && ['#nosugar', '#light', '#sugar'].includes(idea(bsk[bsk.length - 1]))) bsk.pop(); /* "Coca-Cola Zero Sugar" is Coca-Cola */ const key = joined(bsk); if (!key) continue;
    const bIdeas = new Set(bsk.map(idea)), c = new Set([...read([p.category, p.subcategory].filter(Boolean).join(' ')).ideas].filter(i => !QUALITY.has(i)));
    const ideas = new Set([...plainOf(r, key)].filter(i => !bIdeas.has(i) || i[0] === '#'));
    const med = (a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : 0)((p.retailer_prices || []).filter(x => x.country === 'GR' && x.price > 0).map(x => x.price));
    const e = { id: p.id, name: p.name.replace(/\s+/g, ' ').trim(), key, size, count: countOf(p.name), ideas, nums: r.nums, cat: c, price: med, chain: Object.fromEntries((p.retailer_prices || []).filter(x => x.country === 'GR').map(x => [x.retailer, x.price])), own: !!p.private_label };
    list.push(e); if (!byBrand.has(key)) byBrand.set(key, []); byBrand.get(key).push(e); for (const i of ideas) df.set(i, (df.get(i) || 0) + 1);
  }
  const N = list.length; return { list, byBrand, df, byId: new Map(list.map(e => [e.id, e])), idf: i => Math.log(1 + N / (1 + (df.get(i) || 0))) };
}
/** Which brands a company number (first seven digits) sells, from links that are trusted: Map(prefix -> Map(brand -> times)). */
function companies(cat, links) { const m = new Map(); for (const [e, id] of links) { const c = company(e), p = cat.byId.get(id); if (!c || !p) continue; if (!m.has(c)) m.set(c, new Map()); const b = m.get(c); b.set(p.key, (b.get(p.key) || 0) + 1); } return m; }

/** The record's names read once, with every run of one to five words in them (a brand may be written in any of those ways). */
function spoken(names, brand) {
  const parts = names.map(n => read(n.t)), brandText = read(brand || ''), spans = new Set();
  for (const p of [...parts, brandText]) { const w = p.list.filter(t => !t.num || p === brandText || /[a-z]/.test(t.sk)).map(t => t.sk); for (let i = 0; i < w.length; i++) for (let j = i + 1, s = ''; j <= w.length && j <= i + 5; j++) { s += w[j - 1]; spans.add(s); } }
  return { parts, r: { spans } };
}
/** Which of these brands can be meant: [key, said in the record, share of the company's known products]. */
function brandsOf(all, r, code, firms) {
  const mine = firms.get(company(code)), total = mine ? [...mine.values()].reduce((a, b) => a + b, 0) : 0, keys = [];
  for (const key of all) { const said = brandIn(r, key) || (ALIAS[key] || []).some(a => brandIn(r, a)), firm = mine?.get(key) || 0; if (said || (firm && firm / total >= 0.2)) keys.push([key, said, firm / (total || 1)]); }
  return keys;
}

/* ---- the same linker at scan time: the server holds the catalogue as small files, one per group of brands ---- */
const NAME_SHARDS = 64, BRAND_SHARDS = 128;
const nameShard = key => { let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); return (h >>> 0) % BRAND_SHARDS; };
/** One product as a row, and back. `prices` are [chain, price, date, sale] rows; `pack` is [unit, amount] as the observatory states it. */
const packRow = (e, prices, pack) => [e.id, e.name, e.key, e.size.unit, e.size.amount, e.count, [...e.ideas].join(' '), [...e.nums].join(' '), [...e.cat].join(' '), e.price, pack || 0, prices];
const words = s => new Set(String(s || '').split(' ').filter(Boolean));
const unpackRow = r => ({ id: r[0], name: r[1], key: r[2], size: { unit: r[3], amount: r[4] }, count: r[5], ideas: words(r[6]), nums: words(r[7]), cat: words(r[8]), price: r[9], pack: r[10] || null, prices: r[11] || [], chain: {} });
const firmsOf = index => new Map(Object.entries(index.firms || {}).map(([c, b]) => [c, new Map(Object.entries(b))]));
/** The brands of the index a name can mean (at most `max`, those written in it first). */
function brandsIn(index, rec, max = 4) { const names = rec.names.filter(n => n.t); return brandsOf(index.keys, spoken(names, rec.brand).r, rec.code, firmsOf(index)).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || b[2] - a[2]).slice(0, max).map(k => k[0]); }
/** A small catalogue from the rows of a few brands. */
function fromRows(index, rows) { const list = rows.map(unpackRow), byBrand = new Map(); for (const e of list) (byBrand.get(e.key) || byBrand.set(e.key, []).get(e.key)).push(e); return { list, byBrand, byId: new Map(list.map(e => [e.id, e])), idf: i => Math.log(1 + index.n / (1 + (index.df[i] || 2))) }; }

/* words of the plain kind of a product: "Coca-Cola Original Taste", "Nutella Πραλίνα" and "Ketchup Classic" say no more than the brand does */
const PLAIN = new Set(['#original', '#classic', '#drink', '#cola', '#spread', 'adhrak', '#sparkling']), plainly = s => [...s].every(i => PLAIN.has(i));
/** One barcode: rec = {code, names: [{t, src}], brand, quantity, price: {chain, cents-free amount, age days} | null}. Returns {id, grade, score, why} or {why}. */
function link(cat, rec, firms = new Map(), { skip = null } = {}) {
  const names = rec.names.filter(n => n.t && String(n.t).trim().length > 1); if (!names.length && !rec.brand) return { why: 'no_name' };
  if (names.some(n => n.src !== 'off' && (isPromoPack(n.t) || /\(\s*\d+\s*(?:\+\s*\d+\s*\)|(?:TEM|ΤΕΜ|T|Τ)\b|(?:TEM|ΤΕΜ)\s*-)/iu.test(n.t)))) return { why: 'promo' };
  if (names.some(n => /[XΧ×]\s*[2-9]\s*(?:ΤΜΧ|ΤΕΜ|PCS)/u.test(canon(n.t)))) return { why: 'multi' }; // "500gr x2τμχ": two packs under one barcode, never the single pack's price
  // the size: a shop's name first, then the label field
  let size = null, count = 1; for (const n of names) { const s = packSize(n.t); if (s) { if (size && !sameSize(size, s)) { if (n.src === 'off') continue; return { why: 'sizes_differ' }; } size ||= s; count = Math.max(count, countOf(n.t)); } }
  if (!size) { const q = String(rec.quantity || ''); size = packSize('x ' + q) || (/^\s*\d{2,4}\s*$/.test(q) ? { unit: '?', amount: Number(q) / 1000 } : null); if (size) count = packCount('x ' + q); }
  const { parts, r } = spoken(names, rec.brand);
  // brands that could be meant
  const keys = brandsOf(cat.byBrand.keys(), r, rec.code, firms);
  if (!keys.length) return { why: 'no_brand' };
  const out = [];
  for (const [key, said, firm] of keys) for (const c of cat.byBrand.get(key)) {
    if (skip?.(c)) continue;
    if (size) { if (size.unit === '?' ? Math.abs(size.amount - c.size.amount) > c.size.amount * 0.012 : !(size.unit === c.size.unit && Math.abs(size.amount - c.size.amount) <= c.size.amount * 0.012) && !(size.unit !== c.size.unit && size.unit !== 'pcs' && c.size.unit !== 'pcs' && Math.abs(size.amount - c.size.amount) <= c.size.amount * 0.005 && size.amount < 1.01)) continue; if (count !== c.count) continue; }
    // the best of the record's names speaks for it; the others may not contradict
    let best = null, clash = 0;
    for (const p of parts) {
      const a = plainOf(p, key), b = c.ideas;
      const W = i => (SOFT.has(i) ? 0.35 : 1) * cat.idf(i);
      let both = 0, onlyA = 0, onlyB = 0, kindA = 0, kindB = 0, n = 0, oddA = 0, oddB = 0, plain = false;
      for (const i of a) if (b.has(i)) { both += W(i); n++; } else if (c.cat.has(i)) both += W(i) * 0.4; else { onlyA += W(i); if (MAKES.has(i) && !SOFT.has(i)) kindA++; else if (i[0] !== '#' && i.length > 3) oddA = Math.max(oddA, cat.idf(i)); }
      for (const i of b) if (!a.has(i)) { const known = c.cat.has(i); onlyB += W(i) * (known ? 0.25 : 1); if (MAKES.has(i) && !SOFT.has(i) && !known && !(i === '#nosugar' && a.has('#light'))) kindB++; else if (i === '#original' || i === '#classic') plain = true; else if (i[0] !== '#' && i.length > 3 && !known) oddB = Math.max(oddB, cat.idf(i)); }
      if (apart(a, b)) kindA++;
      if (p.vegan !== veganIn(c) && [...a].some(i => ANIMAL.has(i)) && [...b].some(i => ANIMAL.has(i))) kindA++; // vegan mayonnaise is another product; vegan crisps are the same crisps
      const pn = [...p.nums].filter(x => !size || Math.abs(Number(x) / 1000 - size.amount) > 1e-6), cn = [...c.nums]; let numBad = 0, numOwn = 0; for (const x of pn) if (!cn.includes(x)) { numBad += 1; numOwn++; } for (const x of cn) if (!pn.includes(x)) numBad += 0.7;
      const s = { cover: both / (both + onlyA + 1e-6), back: both / (both + onlyB + 1e-6), kindA, kindB, numBad, numOwn, n, both, odd: oddA > 4.5 && (oddB > 4.5 || plain) };
      s.score = (both ? 2 * s.cover * s.back / (s.cover + s.back + 1e-9) : 0) - 0.22 * kindA - 0.16 * kindB - 0.15 * numBad;
      if (!best || s.score > best.score) best = s; if (kindA && p.ideas.size) clash++;
    }
    if (!best) best = { cover: 0, back: 0, kindA: 0, kindB: c.ideas.size ? 1 : 0, numBad: 0, n: 0, both: 0, score: 0 };
    let score = best.score + (said ? 0.08 : 0) + (firm >= 0.5 ? 0.06 : 0) + (size ? 0.10 : 0), px = null;
    if (rec.price) { const now = c.chain[rec.price.chain] ?? c.price, d = Math.abs(Math.log(rec.price.amount / now)); px = d; score += d < 0.005 ? 0.14 : d < 0.06 ? 0.08 : d < 0.18 ? 0.02 : d > 0.45 ? -0.35 : -0.08; }
    out.push({ c, score, said, firm, px, ...best, score, clash });
  }
  if (size && parts.every(p => !p.nums.size && p.list.length)) { // a name that is only the brand: the one plain product of that brand in that size
    const e = out.filter(x => x.said && plainly(x.c.ideas) && parts.every(p => plainly(plainOf(p, x.c.key)))); if (e.length && e.every(x => x.c.key === e[0].c.key)) for (const x of e) if (x.score < 0.8 || x.kindA || x.kindB) Object.assign(x, { score: 0.8, cover: 1, back: 0.5, n: 1, kindA: 0, kindB: 0, numBad: 0, numOwn: 0, clash: 0, odd: false, only: true });
    else if (!e.length && out.length === 1 && out[0].said && parts.every(p => !plainOf(p, out[0].c.key).size)) Object.assign(out[0], { score: 0.8, cover: 1, back: 0.5, n: 1, kindB: 0, numBad: 0, numOwn: 0, only: true });
  }
  if (!out.length) return { why: size ? 'no_such_size' : 'nothing' };
  out.sort((a, b) => b.score - a.score || Math.abs(a.c.ideas.size) - Math.abs(b.c.ideas.size)); /* the observatory lists some products twice, word for word: the one in more chains speaks for both, and the twin is no rival */
  const twin = (x, y) => x.size.unit === y.size.unit && Math.abs(x.size.amount - y.size.amount) < 1e-6 && x.ideas.size === y.ideas.size && [...x.ideas].every(i => y.ideas.has(i)) && x.nums.size === y.nums.size && [...x.nums].every(i => y.nums.has(i)), chains = e => e.prices?.length || Object.keys(e.chain).length;
  const twins = out.filter(x => x === out[0] || (x.c.key === out[0].c.key && twin(x.c, out[0].c))).sort((x, y) => chains(y.c) - chains(x.c)), rest = out.filter(x => !twins.includes(x)), a = twins[0], b = rest[0], gap = b ? a.score - b.score : 1;
  const res = { id: a.c.id, name: a.c.name, score: Math.round(a.score * 1000) / 1000, gap: Math.round(gap * 1000) / 1000, size: !!size, said: a.said, firm: Math.round(a.firm * 100) / 100, kind: [a.kindA, a.kindB], num: a.numBad, numOwn: a.numOwn, n: a.n, px: a.px === null ? null : Math.round(a.px * 100) / 100, cover: Math.round(a.cover * 100) / 100, back: Math.round(a.back * 100) / 100, next: b?.c.name || '' };
  res.only = !!a.only; res.clash = a.clash; res.odd = !!a.odd; res.rival = rest.filter(x => x.cover >= a.cover - 0.05 && !x.numBad).length; res.src = names.some(n => n.src !== 'off') ? 'shop' : 'off'; res.ideas = a.n; res.grade = grade(res);
  // what may be offered as "is it this one?": the same brand, nothing in the record against it
  res.top = [a, ...rest].filter(x => x.said && x.score >= 0.45 && !x.numOwn && x.kindA < 2).slice(0, 4).map(x => ({ id: x.c.id, name: x.c.name, score: Math.min(1, Math.max(0, x.score)) })); return res;
}
/** 's' sure, 'l' likely, '' no link. The limits were measured on 2,133 barcodes whose observatory product is known (reviewed, exact or price-anchored links), each hidden in turn: 98 to 99 of 100 sure links and about 90 of 100 likely ones are right. test/namelink.test.mjs keeps known traps. */
function grade(r) {
  if (!r.id || r.kind[0] || r.numOwn) return '';
  const shop = r.src === 'shop';
  if (r.said && !r.num && !r.clash && !r.odd && (shop || !r.rival) && r.kind[1] === 0 && r.gap >= 0.1 && r.size && !r.only && r.n >= 1 && r.cover >= 0.8 && r.back >= (shop ? 0.6 : 0.68) && !(r.px > 0.4) && r.score >= 0.85) return 's';
  if (r.kind[1] <= 1 && r.gap >= 0.05 && r.n >= 1 && r.cover >= 0.5 && r.back >= 0.45 && r.score >= 0.7 && (r.size || r.n >= 2 || (r.cover >= 0.95 && r.back >= 0.95 && r.gap >= 0.3))) return 'l';
  return '';
}

return { link, brandsIn, fromRows, firmsOf, nameShard, read, idea };
})();
