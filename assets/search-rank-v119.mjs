/* FoodScan 111: what a person meant by a search, and which foods come first.
 * Pure functions, no DOM, no network. Two users of the same rules:
 *   createRanker(rows, flags).search(query, {country})  the bundled Greek index. rows are the objects market-catalogue-v119.mjs already builds
 *       ({code, file, countries, text, norm, q}); the answer is the same objects, best first, so its paging and shard loading stay as they are.
 *   liveQuery(query, {country}) + rankRecords(query, products, {country})  the Open Food Facts search service: a better question, then a better order.
 * An empty answer still means "ask the live search", as today: a word that no food here has is never silently dropped. */

const fold = v => String(v || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/(\d)[.,](?=\d)/g, '$1_').replace(/[^\p{L}\p{N}_%]+/gu, ' ').trim();
const GREEK = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
const DI = [[/ou/g, 'u'], [/ei/g, 'i'], [/oi/g, 'i'], [/ai/g, 'e'], [/ph/g, 'f'], [/th/g, 't'], [/ch/g, 'x'], [/kh/g, 'x'], [/y/g, 'i'], [/w/g, 'v'], [/ps/g, 'p'], [/mp/g, 'b'], [/nt/g, 'd'], [/gk/g, 'g'], [/gg/g, 'g'], [/(.)\1+/g, '$1']];
/** The app's own key for a word (market-catalogue-v119.mjs skeleton): Greek, Greek in Latin letters and Latin meet. Kept identical; the test compares them. */
export function skeleton(value) {
  let s = fold(value).replace(/[_%]/g, ' ').replace(/ου/g, 'u').replace(/[εου]ι/g, 'i').replace(/αι/g, 'e').replace(/μπ/g, 'b').replace(/ντ/g, 'd').replace(/γ[κγ]/g, 'g').replace(/([αε])υ(?=[κξπστφχψ])/g, '$1f').replace(/([αε])υ/g, '$1v');
  s = s.replace(/[α-ω]/g, c => GREEK[c] ?? c); for (const [re, to] of DI) s = s.replace(re, to); return s.replace(/\s+/g, ' ').trim();
}

/* ---- words that mean a kind of food: [id, families in the bundled catalogue, Open Food Facts category, words that name it, narrower words a general one also finds] ---- */
const K = (id, fam, tag, words, narrow = '') => ({ id, fam: fam.split(' '), tag, words: words.split(','), narrow: narrow ? narrow.split(',') : [] });
export const KINDS = [
  K('peanut-butter', 'spread nut', 'en:peanut-butters', 'peanut butter,φυστικοβούτυρο,φιστικοβούτυρο,beurre de cacahuete,erdnussbutter,erdnussmus'),
  K('rice-cakes', 'savoury-snack rice-grain cake', 'en:puffed-rice-cakes', 'rice cakes,rice cake,ρυζογκοφρέτες,ρυζογκοφρέτα,reiswaffeln'),
  K('ice-cream', 'ice-cream', 'en:ice-creams', 'ice cream,παγωτό,παγωτά,glace,eis'),
  K('olive-oil', 'fat', 'en:olive-oils', 'olive oil,ελαιόλαδο,λάδι ελιάς'),
  K('plant-drink', 'plant-drink', 'en:plant-based-milk-alternatives', 'oat milk,almond milk,soy milk,soya milk,coconut milk,rice milk,oat drink,almond drink,γάλα αμυγδάλου,γάλα βρώμης,γάλα σόγιας,γάλα καρύδας,ρόφημα αμυγδάλου,ρόφημα βρώμης,ρόφημα σόγιας,φυτικό γάλα,plant milk,haferdrink,hafermilch,lait d avoine,lait d amande'),
  K('cereal-bar', 'bar', 'en:cereal-bars', 'cereal bar,cereal bars,μπάρα δημητριακών,μπάρες δημητριακών'),
  K('protein-bar', 'bar', 'en:protein-bars', 'protein bar,protein bars,μπάρα πρωτεΐνης,μπάρες πρωτεΐνης,proteinriegel'),
  K('bread', 'bread', 'en:breads', 'bread,ψωμί,ψωμιά,ψωμάκια,brot,pain,άρτος', 'toast,τοστ'),
  K('breadsticks', 'bread savoury-snack biscuit', 'en:breadsticks', 'breadsticks,κριτσίνια,κριτσίνι,grissini'),
  K('rusks', 'bread biscuit', 'en:rusks', 'rusks,φρυγανιές,παξιμάδια,παξιμάδι,zwieback'),
  K('yogurt', 'yogurt dessert', 'en:yogurts', 'yogurt,yoghurt,yogourt,γιαούρτι,γιαούρτια,joghurt,yaourt', 'skyr'),
  K('feta', 'cheese', 'en:feta', 'feta,φέτα'),
  K('cheese', 'cheese', 'en:cheeses', 'cheese,τυρί,τυριά,käse,fromage'),
  K('cereal', 'cereal', 'en:breakfast-cereals', 'cereal,cereals,céréales,breakfast cereal,breakfast cereals,δημητριακά,δημητριακά πρωινού', 'muesli,granola,corn flakes,flakes,μούσλι,γκρανόλα,νιφάδες'),
  K('pasta', 'pasta', 'en:pastas', 'pasta,μακαρόνια,ζυμαρικά,nudeln,pates', 'σπαγγέτι,spaghetti,πέννες,penne,fusilli,φουσίλι,ριγκατόνι,rigatoni,λιγκουίνι,linguine,ταλιατέλες,tagliatelle,κριθαράκι,macaroni,βίδες,farfalle'),
  K('juice', 'juice', 'en:fruit-juices', 'juice,χυμός,χυμοί,saft,jus,xymos,ximos'),
  K('crackers', 'biscuit savoury-snack bread', 'en:crackers', 'crackers,cracker,κράκερ,κράκερς'),
  K('biscuits', 'biscuit', 'en:biscuits', 'biscuits,biscuit,cookies,cookie,μπισκότα,μπισκότο,kekse,mpiskota'),
  K('chocolate', 'chocolate', 'en:chocolates', 'chocolate,σοκολάτα,σοκολάτες,schokolade,chocolat'),
  K('crisps', 'savoury-snack', 'en:potato-crisps', 'crisps,chips,πατατάκια'),
  K('milk', 'milk', 'en:milks', 'milk,γάλα,milch,lait'),
  K('butter', 'fat', 'en:butters', 'butter,βούτυρο,beurre'),
  K('honey', 'spread', 'en:honeys', 'honey,μέλι,honig,miel'),
  K('jam', 'spread', 'en:jams', 'jam,μαρμελάδα,konfiture,confiture'),
  K('tahini', 'spread sauce', 'en:tahini', 'tahini,ταχίνι'),
  K('lentils', 'legume-veg', 'en:lentils', 'lentils,φακές,linsen,lentilles'),
  K('beans', 'legume-veg meal', 'en:beans', 'beans,φασόλια,bohnen,haricots'),
  K('chickpeas', 'legume-veg', 'en:chickpeas', 'chickpeas,ρεβίθια,ρεβύθια'),
  K('rice', 'rice-grain', 'en:rices', 'rice,ρύζι,reis,riz'),
  K('tuna', 'fish', 'en:tunas', 'tuna,τόνος,thunfisch,thon'),
  K('ham', 'meat', 'en:hams', 'ham,ζαμπόν,schinken,jambon'),
  K('water', 'water', 'en:waters', 'water,νερό,wasser,eau'),
  K('croissant', 'cake', 'en:croissants', 'croissant,κρουασάν'),
  K('pizza', 'pizza', 'en:pizzas', 'pizza,πίτσα'),
  K('mustard', 'sauce', 'en:mustards', 'mustard,μουστάρδα,senf,moutarde'), K('ketchup', 'sauce', 'en:ketchup', 'ketchup,κέτσαπ'), K('mayonnaise', 'sauce', 'en:mayonnaises', 'mayonnaise,μαγιονέζα')
];
/* ---- what is asked of it: [bit, words, label tags, words of the live search] ---- */
export const FLAG = { lowSugar: 1, noAddedSugar: 2, whole: 4, glutenFree: 8, lactoseFree: 16, lowFat: 32, protein: 64, lowSalt: 128, organic: 256, vegan: 512 };
const CLAIMS = [
  ['noAddedSugar', 'no added sugar,no added sugars,without added sugar,χωρίς προσθήκη ζάχαρης,χωρίς προσθήκη σακχάρων,sans sucres ajoutes,ohne zuckerzusatz', 'en:no-added-sugar'],
  ['lowSugar', 'low sugar,sugar free,no sugar,less sugar,χωρίς ζάχαρη,λίγη ζάχαρη,χαμηλά σάκχαρα,xoris zaxari,sans sucre,sans sucres,zuckerfrei,ohne zucker', ''],
  ['glutenFree', 'gluten free,χωρίς γλουτένη,xoris glouteni,sans gluten,glutenfrei', 'en:no-gluten'],
  ['lactoseFree', 'lactose free,χωρίς λακτόζη,xoris laktozi,sans lactose,laktosefrei', 'en:no-lactose'],
  ['whole', 'whole wheat,wholewheat,whole grain,wholegrain,wholemeal,ολικής άλεσης,ολικής αλέσεως,ολικής,olikis alesis,olikis,vollkorn,complet', ''],
  ['lowSalt', 'low salt,no salt,salt free,less salt,χωρίς αλάτι,λίγο αλάτι,low sodium', ''],
  ['lowFat', 'fat free,low fat,nonfat,non fat,light,0%,χαμηλά λιπαρά,άπαχο,λάιτ', ''],
  ['organic', 'organic,βιολογικό,βιολογικά,βιολογική', 'en:organic'], ['vegan', 'vegan,βίγκαν,νηστίσιμο,νηστίσιμα', 'en:vegan']
];
/* two languages for one word, where neither names the kind */
const SAME = ['orange,πορτοκάλι,πορτοκαλιού', 'apple,μήλο,μήλου', 'lemon,λεμόνι', 'peach,ροδάκινο', 'dark,υγείας,μαύρη,noir,zartbitter', 'milk chocolate,γάλακτος', 'almond,almonds,αμύγδαλο,αμυγδάλου,αμύγδαλα', 'hazelnut,φουντούκι,φουντουκιού', 'oat,oats,βρώμη,βρώμης', 'strawberry,φράουλα', 'banana,μπανάνα', 'vanilla,βανίλια', 'cocoa,κακάο', 'chicken,κοτόπουλο', 'turkey,γαλοπούλα', 'tomato,ντομάτα,τομάτα', 'strained,στραγγιστό,straggisto', 'unsalted,ανάλατο', 'coconut,καρύδα,καρύδας', 'soy,soya,σόγια,σόγιας', 'honey,μέλι', 'digestive,ντάιτζεστιβ', 'protein,πρωτεΐνη,πρωτεΐνης'];
/** Makers people type wrongly. Used only for words the index does not have; the live search service does not correct long names itself. */
export const BRANDS = 'activia,agrino,alpro,barilla,becel,belvita,ben jerrys,bonne maman,bounty,cadbury,campbells,cheerios,cheetos,chobani,coca cola,danone,delta,doritos,dodoni,evian,fage,fanta,ferrero,gerble,gullon,haribo,heinz,hellmanns,hersheys,hovis,innocent,jacobs,jordans,kelloggs,kikkoman,kinder,kitkat,knorr,kraft,lacta,lays,leibniz,lindt,lipton,lurpak,maltesers,mars,mcvities,milka,misko,mondelez,nabisco,nescafe,nesquik,nestle,nutella,ocean spray,olympos,oreo,papadopoulou,pepsi,philadelphia,president,pringles,quaker,quorn,ritter sport,schar,skippy,snickers,special k,sprite,tostitos,toblerone,tropicana,twix,twinings,uncle bens,walkers,weetabix,yoplait'.split(',');

/** 112.0.3: the words above, for the spelling help (fs-spell). */
export const CLAIM_WORDS = CLAIMS.flatMap(c => c[1].split(',')), SAME_WORDS = SAME.flatMap(g => g.split(','));
const phr = s => ' ' + skeleton(s) + ' ', list = s => s.split(',').map(x => skeleton(x)).filter(Boolean);
const kinds = KINDS.flatMap(k => k.words.map(w => ({ k, w: skeleton(w) }))).sort((a, b) => b.w.length - a.w.length);
const claims = CLAIMS.flatMap(([id, words]) => words.split(',').map(w => ({ id, raw: fold(w), w: skeleton(w) }))).sort((a, b) => b.raw.length - a.raw.length);
const same = new Map(); for (const g of SAME) { const l = list(g); for (const w of l) same.set(w, l); }
const kindWords = new Map(KINDS.map(k => [k.id, [...new Set([...k.words, ...k.narrow].map(w => skeleton(w)))]]));
const STOP = new Set(list('the,a,of,with,and,με,και,το,τα,η,ο,σε,για,από,de,la,le,les,du,mit,und,o,i,to,ta,me,kai')); const PLANT = /oat|almond|so[iy]a?|coconut|rice|αμυγδαλ|βρωμη|σογια|καρυδ|ρυζι|avoine|amande|hafer/;

/** The question in parts: the kind of food, what is asked of it, and the other words. */
export function understand(query) {
  const raw = ' ' + fold(query) + ' ', want = []; let rest = raw;
  for (const c of claims) if (!want.includes(c.id) && rest.includes(' ' + c.raw + ' ')) { want.push(c.id); rest = rest.replace(' ' + c.raw + ' ', ' '); }
  const zero = /(?:^| )0(?:_0)? ?%/.test(raw) || want.includes('lowFat'), percent = (/(?:^| )(\d{1,3}(?:_\d)?) ?%/.exec(raw) || [])[1] || ''; if (percent) rest = rest.replace(new RegExp(' ?' + percent + ' ?% ?'), ' ');
  let sk = phr(rest.replace(/%/g, ' ')), kind = null, kindWord = '';
  for (const { k, w } of kinds) if (sk.includes(' ' + w + ' ')) { kind = k; kindWord = w; sk = sk.replace(' ' + w + ' ', ' '); break; }
  const words = sk.trim().split(' ').filter(t => t && !STOP.has(t));
  // a plant drink is asked for by its plant: the word stays asked for
  if (kind?.id === 'plant-drink') { const m = PLANT.exec(raw); if (m) words.push(skeleton(raw.trim().split(' ').find(x => x.includes(m[0])) || m[0])); }
  return { raw: raw.trim(), text: skeleton(query), kind, kindWord, want, zero, percent: percent.replace('_', '.'), words };
}

/** Optimal string alignment distance, stopped at `max`: a swapped pair counts once ("cheerois"). */
export function distance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1; let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let low = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (p2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c[j] = v; if (v < low) low = v; } if (low > max) return max + 1; p2 = p; p = c; }
  return p[b.length];
}
const reach = n => n >= 8 ? 2 : n >= 5 ? 1 : 0;
export function nearest(word, vocabulary) {
  const max = reach(word.length); if (!max) return ''; let best = '', bd = max + 1, bw = 0;
  for (const [w, weight] of vocabulary) { if (w[0] !== word[0] || Math.abs(w.length - word.length) > max) continue; const d = distance(word, w, max); if (d < bd || (d === bd && d <= max && weight > bw)) { bd = d; best = w; bw = weight; } }
  return bd <= max ? best : '';
}
const brandVocab = BRANDS.map(b => [skeleton(b), 1]);

/** What a record says about itself, as bits: made once at release for the bundled catalogue (build-search-flags.mjs). */
export function flagsOf(rec) {
  const n = rec.nutriments || {}, v = k => { const x = n[k + '_100g']; return typeof x === 'number' && x >= 0 && x <= 100 ? x : null; }, tags = [...(rec.labels_tags || []), ...(rec.categories_tags || [])].join(' '), name = fold([rec.product_name, rec.product_name_en, rec.product_name_el, rec.generic_name].filter(Boolean).join(' '));
  const sugars = v('sugars'), fat = v('fat'), salt = v('salt'), protein = v('proteins'), kcal = n['energy-kcal_100g']; let f = 0;
  if (sugars !== null && sugars <= 5) f |= FLAG.lowSugar; if (/no-added-sugar|no-sugar|sugar-free/.test(tags) || /no added sugar|χωρισ (?:προσθηκη )?(?:ζαχαρ|σακχαρ)|sugar free|sans sucre/.test(name)) f |= FLAG.noAddedSugar;
  if (/whole-?(?:grain|wheat|meal)|wholemeal/.test(tags) || /ολικ[ηή]σ|ολικη|whole ?(?:grain|wheat|meal)|vollkorn|olikis/.test(name)) f |= FLAG.whole;
  if (/no-gluten|gluten-free/.test(tags) || /gluten free|χωρισ γλουτεν/.test(name)) f |= FLAG.glutenFree; if (/no-lactose|lactose-free/.test(tags) || /lactose free|χωρισ λακτοζ/.test(name)) f |= FLAG.lactoseFree;
  if (fat !== null && fat <= 1.5) f |= FLAG.lowFat; if (protein !== null && Number.isFinite(kcal) && kcal > 0 && protein * 4 >= kcal * 0.2) f |= FLAG.protein; if (salt !== null && salt <= 0.3) f |= FLAG.lowSalt; if (/organic|-bio(?: |$)/.test(tags) || /(?:^| )(?:organic|bio)(?: |$)|βιολογικ/.test(name)) f |= FLAG.organic; if (/en:vegan/.test(tags) || /(?:^| )vegan/.test(name)) f |= FLAG.vegan;
  return f;
}

/** rows: the search index of the app. flags: numbers in the same order (optional; without them the claims are read from the names alone). */
export function createRanker(rows, flags = null) {
  const at = new Map(); rows.forEach((x, i) => { for (const t of new Set(x.norm.split(' '))) if (t) { let l = at.get(t); if (!l) at.set(t, l = []); l.push(i); } });
  const sorted = [...at.keys()].sort(), vocab = [...at].filter(([w]) => w.length >= 4).map(([w, l]) => [w, l.length]);
  const starts = w => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < w) lo = m + 1; else hi = m; } const out = []; for (; lo < sorted.length && sorted[lo].startsWith(w); lo++) out.push(sorted[lo]); return out; };
  const familyOf = x => /^part-([a-z-]+?)-\d+\.json$/.exec(x.file || '')?.[1] || '';
  /** every row that has the word, with how good the match is: 10 the word, 9 its other language, 6 its beginning */
  const find = (word, m = new Map()) => { const put = (l, s) => { for (const i of l || []) if ((m.get(i) || 0) < s) m.set(i, s); }; put(at.get(word), 10); for (const w of same.get(word) || []) if (w !== word) put(at.get(w), 9); if (word.length >= 4) for (const w of starts(word)) put(at.get(w), 6); return m; };
  const phrase = p => { const ws = p.split(' '); if (ws.length === 1) return at.get(p) || []; let l = null; for (const w of ws) { const s = new Set(at.get(w) || []); l = l ? l.filter(i => s.has(i)) : [...s]; if (!l.length) return []; } return l; };
  /** exact (112.0.3): the words as written, nothing corrected. */
  function search(query, { country = '', loose = false, exact = false } = {}) {
    const u = understand(query), fixed = {}; if (u.text.length < 2) return { hits: [], understood: u, fixed };
    const groups = []; let nothing = false;
    for (const w of u.words) { let m = find(w); if (!m.size && !exact) { const better = nearest(w, vocab); if (better) { fixed[w] = better; m = new Map([...find(better)].map(([i, s]) => [i, s - 3])); } } if (!m.size) nothing = true; groups.push(m); }
    let pool = null; const ks = new Map();
    if (u.kind) { const own = new Set(); for (const w of kindWords.get(u.kind.id)) for (const i of phrase(w)) { ks.set(i, own.has(i) ? 10 : 8); own.add(i); } for (const w of u.kindWord.length >= 4 && !u.kindWord.includes(' ') ? starts(u.kindWord) : []) for (const i of at.get(w)) if (!ks.has(i)) ks.set(i, 6);
      // the shelf the food is filed on counts too: "σπαγγέτι ολικής" is found by «μακαρόνια», a bread with an English name by «ψωμί»
      rows.forEach((x, i) => { if (!u.kind.fam.includes(familyOf(x))) { if (ks.has(i)) ks.set(i, ks.get(i) - 6); } else if (ks.has(i)) ks.set(i, ks.get(i) + 5); else if (['bread', 'cereal', 'pasta', 'juice', 'yogurt', 'plant-drink'].includes(u.kind.fam[0]) && familyOf(x) === u.kind.fam[0]) ks.set(i, 5); }); if (!ks.size) nothing = true; if (loose) nothing = false; else groups.unshift(ks); }
    if (nothing || (!groups.length && !u.want.length)) return { hits: [], understood: u, fixed };
    groups.sort((a, b) => a.size - b.size); pool = groups.length ? [...groups[0].keys()] : rows.map((_, i) => i);
    const hits = [];
    outer: for (const i of pool) {
      const x = rows[i]; if (country && x.countries && !x.countries.includes('en:' + country)) continue; let score = 0;
      for (const g of groups) { const s = g.get(i); if (s === undefined) continue outer; score += s; } if (loose) score += (ks.get(i) || 0) * 0.5;
      const f = flags ? flags[i] | 0 : 0, name = x.text;
      for (const c of u.want) { const said = claims.some(k => k.id === c && k.w.length > 2 && name.includes(' ' + k.w + ' ')); if (c === 'lowSugar' ? f & (FLAG.lowSugar | FLAG.noAddedSugar) : c === 'noAddedSugar' ? f & FLAG.noAddedSugar : f & FLAG[c]) score += (c === 'lowSugar' && !(f & FLAG.lowSugar) ? 1 : 7) + (said ? 3 : 0); else if (said) score += c === 'lowFat' ? 11 : 6; else if (c === 'lowFat' || c === 'noAddedSugar') score -= 2; else continue outer; }
      if (u.percent) { if (name.includes(' ' + u.percent.replace('.', ' ') + ' ')) score += 7; else score -= 3; }
      score += x.norm.startsWith(u.text) ? 4 : 0; score += x.norm.includes(u.text) ? 3 : 0;
      hits.push({ ...x, rank: score + (x.q || 0) * 0.55 - x.norm.length * 0.012 });
    }
    hits.sort((a, b) => b.rank - a.rank || String(a.code).localeCompare(String(b.code))); // "σοκολάτα γάλακτος Lacta": the bar is called only "Lacta γάλακτος". The other words must all be there; the kind then only helps the order.
    // "85%" of a chocolate is the point of the question: when no food here has it, the live search is asked
    if (u.percent && Number(u.percent) >= 50 && !hits.some(x => x.text.includes(' ' + u.percent + ' '))) return { hits: [], understood: u, fixed };
    if (!hits.length && !loose && u.kind && u.words.length) return search(query, { country, loose: true, exact });
    return { hits, understood: u, fixed, loose };
  }
  return { search, words: at.size };
}

/* ---- the live search ---- */
const esc = s => String(s).replace(/["\\]/g, ' ').trim();
/** The question for search.openfoodfacts.org: names corrected, the market asked for. The service names its fields categories, labels and countries (not ..._tags; tried 2026-12-24). `wide` is the same without the market, for when too few come back. */
export function liveQuery(query, { country = '' } = {}) {
  const u = understand(query), words = u.raw.replace(/_/g, '.').split(' ').filter(Boolean), out = []; const fixed = {};
  const known = new Set([...kinds.flatMap(x => x.w.split(' ')), ...claims.flatMap(x => x.w.split(' ')), ...same.keys()]);
  for (const w of words) { const s = skeleton(w), hit = s.length >= 5 && !known.has(s) && !BRANDS.some(b => skeleton(b).split(' ').includes(s)) ? nearest(s, brandVocab) : ''; if (hit) { const b = BRANDS.find(x => skeleton(x) === hit); fixed[w] = b; out.push(b); } else { const own = s.length >= 4 && BRANDS.find(b => skeleton(b) === s); out.push(own || esc(w)); } }
  // a bare category question ("low sugar cereal") is asked as a category, so that names in any language answer
  const bare = u.kind && !u.words.length, gl = u.want.includes('glutenFree') ? ' AND labels:"en:no-gluten"' : '', sugar = u.want.includes('lowSugar') ? ' AND nutriments.sugars_100g:[0 TO 5]' : '';
  const q = bare && (gl || sugar) ? `categories:"${u.kind.tag}"${gl}${sugar}` : out.join(' ');
  return { q: country ? `${q}${bare && (gl || sugar) ? ' AND' : ''} countries:"en:${country}"` : q, wide: q, fixed, sort: bare && (gl || sugar) ? '-unique_scans_n' : '' };
}
const strings = p => [p.product_name, p.product_name_en, p.product_name_el, p.generic_name, p.name].filter(x => typeof x === 'string');
/** Records from the live search (raw Open Food Facts records or parsed products), best first. Nothing is removed except records without a name. */
export function rankRecords(query, products, { country = '' } = {}) {
  const u = understand(query), lq = liveQuery(query), words = [...u.words].map(w => { const f = Object.entries(lq.fixed).find(([k]) => skeleton(k) === w); return f ? skeleton(f[1]) : w; });
  const seen = new Set(), rows = [];
  (products || []).forEach((p, i) => {
    const names = strings(p), brand = [].concat(p.brands || p.brand || []).join(' ').replace(/\bxx:/g, ' '); if (!names.length) return;
    const text = ' ' + skeleton(names.join(' ')) + ' ', all = text + skeleton(brand) + ' ' + skeleton(String(p.quantity || '')) + ' ', tags = p.categories_tags || p.categories || [], where = p.countries_tags || p.countries || []; let s = -i * 0.35;
    for (const w of words) { const alts = same.get(w) || [w]; s += alts.some(a => all.includes(' ' + a + ' ')) ? 10 : alts.some(a => a.length >= 4 && all.includes(' ' + a)) ? 6 : -8; }
    if (u.kind) { const said = kindWords.get(u.kind.id).some(w => text.includes(' ' + w + ' ')), filed = tags.includes(u.kind.tag); s += filed ? 10 : said ? (tags.length ? 2 : 6) : -8; if (u.kind.id === 'cereal' && tags.includes('en:cereal-bars')) s -= 8; }
    const f = flagsOf({ ...p, labels_tags: p.labels_tags || p.labels, categories_tags: tags, nutriments: p.nutriments || {}, product_name: names.join(' ') });
    for (const c of u.want) s += f & FLAG[c] || (c === 'lowSugar' && f & FLAG.noAddedSugar && p.nutriments?.sugars_100g === undefined) ? 8 : c === 'lowSugar' || c === 'glutenFree' || c === 'lactoseFree' ? -10 : -3;
    if (u.percent) s += new RegExp(`(?:^|[^\\d.,])${u.percent.replace('.', '[.,]')} ?%`).test(names.join(' ')) ? 6 : -2;
    if (country) s += where.includes('en:' + country) ? 9 : -9;
    s += Math.min(3, Math.log10(1 + (p.unique_scans_n || 0))) + (p.image_front_small_url || p.image_front_url || p.image ? 1 : 0) + (/^[a-e]$/i.test(p.nutriscore_grade || p.nutriScore || '') ? 1 : 0);
    const key = skeleton(names[0]) + '|' + skeleton(brand) + '|' + (p.quantity || ''); if (seen.has(key)) s -= 6; seen.add(key); rows.push({ p, s, i });
  });
  return rows.sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.p);
}
