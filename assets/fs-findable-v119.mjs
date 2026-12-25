/* Can a person standing in a shop really find this food, and is it the same thing in a shopper's sense? Two questions beside those of better-rules. Pure functions, no page, no network.
 *   findable(food, country, book)   { tier, known, shops, date }: 3 a recorded supermarket price (Greece), 2 looked up often here, 1 looked up a lot in the world, 0 hardly anybody has it
 *   like(base, cand, group)         2 the same sort (cola for cola), 1.5 a near sort, 1 the record does not say, 0 another sort, or the same food under another name: never offered
 *   SWAPS                           the simple change of kind when nothing of the kind is better: chocolate spread -> nut butter
 * The book is /assets/find-…/greece.json, made by tools/build-findable.mjs from the price files of this repository and the public look-up counts of Open Food Facts.
 * For the other countries the look-ups stand in the choices files. A price or a shop is never shown from here: the screen asks /api/prices/peek as before. */
import { homeOf } from './choices-v119.mjs';
export const BOOK = 'r20261225', bookPath = country => country === 'greece' ? `/assets/find-${BOOK}/greece.json` : '';
const bare = c => String(c || '').replace(/^0+/, ''), fold = v => ' ' + String(v || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}%]+/gu, ' ').trim() + ' ';
/* Look-ups that count as "known here", a barcode of the country counted five times: about the better known half of that country's file. Two countries cannot be compared: France looks up ten times as much. */
const KNOWN = { 'united-kingdom': 40, 'united-states': 25, germany: 60, france: 200, spain: 40, italy: 30 }, ABROAD = 40;
export function findable(food, country, book = null) {
  if (country === 'greece') {
    if (!book) return null; const e = book.foods[bare(food.barcode)]; if (!e) return { tier: 0, known: 0, shops: 0, date: '' }; const [shops, date, scans, here] = e;
    return { tier: shops ? 3 : here ? 2 : scans >= 100 ? 1 : 0, known: scans, shops, date };
  }
  const floor = KNOWN[country]; if (!floor) return null; const home = homeOf(food.barcode, country), known = (food.scans || 0) * (1 + 4 * home);
  return { tier: home === 1 && known >= floor ? 2 : known >= Math.max(ABROAD, floor) ? 1 : 0, known, shops: 0, date: '' };
}
/** A record without a maker is hard to look for on a shelf: it stands behind the others, and a little known one goes. */
export const tierOf = (food, f) => (String(food.brand || '').trim() ? f.tier : f.tier > 1 ? f.tier - 1.5 : 0);
/** How well known, as a part of the score: 0 to about 3.5 */
export const fame = f => (f ? Math.min(f.shops, 5) * 0.35 + Math.log10(1 + f.known) * 0.7 : 0);

/* Sorts inside a kind, as people ask for them. The first line that fits decides. near: sorts that may stand in for each other. strict: a food that does not say its sort is not offered for one that does.
 * many: all sorts together count (an orange juice is not an orange and apple juice). title: the name speaks first, the shelves only when it says nothing. */
const S = {
  soda: { strict: true, title: true, sorts: { energy: /energy drink| energy |red bull| monster |ενεργειακ/, icedtea: /ice(?:d)? teas?|tea based| τσαι /, cola: / colas? |cola |pepsi| κολα /, tonic: / tonic/, ginger: / ginger/, orange: /orange|πορτοκαλ/, lemon: /lemon| lime|λεμον|γκαζοζ|gazoza|sprite/, cherry: /cherr|κερασι|βυσσιν/, plain: / soda water|σοδα / } },
  juice: { strict: true, title: true, many: true, sorts: { orange: / orange|πορτοκαλ|portokal|arancia|naranja/, apple: / apples?|μηλο|mela |manzana|pomme|apfel/, lemon: /lemon| lime|λεμον/, tomato: /tomat|ντοματ/, pineapple: /pineapple|ananas|ανανα/, grape: / grape(?!fruit)|σταφυλ|raisin|traube/, grapefruit: /grapefruit|pamplemousse/, peach: /peach|ροδακιν|pesca|pfirsich/, apricot: /apricot|βερικοκ/, pomegranate: /pomegranat|ροδι/, cranberry: /cranberr|κρανμπερι/, berry: / berr|blueberr|raspberr|strawberr|φραουλ|κοκκινα/, mandarin: /mandarin|μανταριν|clementin/, carrot: /carrot|καροτ/, mango: /mango|μανγκο|passion/, banana: /banan|μπαναν/, beet: /beet|παντζαρ/ } },
  'choc-drink': { strict: true, title: true, sorts: { chocolate: /choc|cocoa|cacao|kakao|κακαο|σοκολ|milko/, strawberry: /strawberr|φραουλ|fraise|erdbeer/, vanilla: /vanill|βανιλ/, coffee: /coffee|καφε|latte|cappucc/, banana: /banan|μπαναν/ } },
  'pasta-sauce': { strict: true, title: true, sorts: { pesto: /pesto/, white: /carbonara|alfredo|cheese sauce|bechamel|cream sauce|quattro formaggi/, meat: /bolognes|ragu|κιμα/, tomato: /tomat|ντοματ|pomodor|napolet|basil|arrabb?iat|marinara|marzan|sugo/ }, near: ['meat tomato'] },
  cereal: { title: true, sorts: { cooked: /porridge|oat ?meal|rolled oats|oats? flakes|(?:oat|wheat) bran |πιτυρο|flocons d avoine|haferflocken|νιφαδεσ βρωμησ|quaker/, muesli: /muesli|musli|granola|cruesli|μουσλι|γκρανολα/, corn: /corn ?flakes/, filled: /filled|pillow|γεμιστ/, choc: /choco|κακαο|σοκολ/, flakes: /flakes|all bran|weetabix|wheat bis|special k|fitness|νιφαδεσ/ }, near: ['corn flakes'] },
  bread: { title: true, sorts: { crisp: /crispbread|wasa|knackebrod/, bun: / buns?|brioche|burger|bagel| rolls?|muffin/, pita: / pitt?as?| πιτ|wrap|tortilla/, baguette: /baguette|ciabatta/, toast: /toast|τοστ|sliced|slices| loaf|sandwich|pain de mie|φετεσ/ } },
  crisps: { title: true, sorts: { popcorn: /popcorn|pop corn|ποπ κορν|ποπκορν/, pretzel: /pretzel/, tortilla: /tortilla|nacho|dorito|corn chips/, puffs: /puffs|γαριδακ|curls|cheetos/, other: /lentil|rice|chickpea|protein|quinoa|bean|hummus|ρυζ|φακ|ρεβυθ|veg/, potato: /potato|πατατ|crisps|chips|pringles|lay s/ }, near: ['other potato', 'other tortilla'] },
  biscuit: { title: true, sorts: { digestive: /digestiv/, wafer: /wafer|γκοφρετ|gaufrette/, sandwich: /sandwich|filled|γεμιστ|oreo|double/, cracker: /cracker/ } },
  'cold-cut': { title: true, sorts: { cured: /parma|serrano|crudo|iberico|bresaola|προσουτο|cured|speck/, turkey: /turkey|γαλοπουλ|pute|dinde|tacchino|pavo/, chicken: /chicken|κοτοπουλ|poulet|hahnchen|pollo/, ham: / hams?|ζαμπον|jambon|schinken|prosciutto cotto|jamon cocido/ }, near: ['ham turkey', 'chicken turkey'] },
  yogurt: { title: true, sorts: { drink: /drink|kefir|αριανι|ayran|κεφιρ|ποσιμο/, plant: /soya|soja|coconut|almond|plant based|vegan|non dairy|σογια|φυτικ/, sweet: /chocol|vanill|caramel|cookie|σοκολ|βανιλ|καραμελ|stracciatella/, fruit: /strawb|fruit|peach|berr|cherr|mango|banan|apricot|pesca|fragol|mirtil|φραουλ|φρουτ|ροδακ|κερασ|βανανα|μπαναν|μουρα/, honey: /honey|μελι/ } },
  'spread-fat': { title: true, sorts: { margarine: /margar|μαργαρ|vitam|βιταμ|flora|becel|fresco|vegetable fat spread/, butter: /butter|βουτυρ|beurre|burro|mantequilla/ }, near: ['butter margarine'] },
  noodles: { title: true, sorts: { instant: /instant|ramen| cup |demae|soup|chicken|beef|spicy|flavou?r|γευση/, plain: /rice noodles|egg noodles|mie |soba|udon/ }, near: ['instant plain'] },
  bar: { title: true, sorts: { protein: /protein|πρωτειν/, cereal: /cereal|granola|oat|δημητριακ|βρωμ|muesli|musli/, nut: / nuts? |almond|peanut|αμυγδαλ|φυστικ/, fruit: /fruit|date|apricot|φρουτ/ }, near: ['cereal protein', 'cereal nut', 'cereal fruit', 'nut protein', 'fruit nut', 'fruit protein'] },
  chocolate: { title: true, sorts: { dark: / dark|noir|bitter|υγειασ|fondente|negro|[789]\d ?%/, white: / white|λευκη|blanc|weiss/, milk: / milk|γαλακτοσ|lait|vollmilch|latte|leche|lacta/ } }
};
/* these stand in the file of the kind and are something else */
const NOT = { 'ice-cream': /creme caramel|pudding|κρεμα |ρυζογαλο|topping|syrup|wafer| loll|sorbet|γρανιτα|juice/, pizza: /bake rolls| rolls | chips|cracker|snack|dough|pizza base|(?:^| )bases? |fonds? |pizzateig|ζυμη/ };
const say = (p, d) => { const hit = t => Object.keys(d.sorts).filter(k => d.sorts[k].test(t)), a = hit(fold(p.name || p.product_name)); return a.length ? a : hit(fold((p.categories || []).join(' '))); };
/* "Mayonnaise" and "Real Mayonnaise" of one maker are one jar with two records */
const FILL = new Set('real original classic the new traditional authentic premium style taste κλασικη κλασικο κλασικεσ παραδοσιακη γνησια original’s'.split(' ')), wordsOf = p => fold(p.name || p.product_name).trim().split(' ').filter(w => w.length > 1 && !/\d/.test(w)), maker = p => fold(String(p.brand || '').split(',')[0]).replace(/ /g, '').slice(0, 6);
const twin = (a, b) => { const m = maker(a); if (m.length < 3 || m !== maker(b)) return false; const x = new Set(wordsOf(a)), y = new Set(wordsOf(b)); return [...x].every(w => y.has(w) || FILL.has(w) || fold(a.brand).includes(w)) && [...y].every(w => x.has(w) || FILL.has(w) || fold(b.brand).includes(w)); };
export function like(base, cand, group) {
  if (twin(base, cand)) return 0;
  const x = NOT[group]; if (x) return x.test(fold(base.name)) === x.test(fold(cand.name)) ? 1 : 0;
  const d = S[group]; if (!d) return 1; const a = say(base, d), b = say(cand, d);
  if (!a.length) return 1; if (!b.length) return d.strict ? 0 : 1;
  if (d.many) return a.length === b.length && a.every(k => b.includes(k)) ? 2 : 0;
  if (a[0] === b[0]) return 2; return (d.near || []).includes([a[0], b[0]].sort().join(' ')) ? 1.5 : 0;
}

const LACED = /choc|cocoa|cacao|kakao|κακαο|σοκολ|honey|μελι|caramel|καραμελ|vanill|βανιλ|flavou?r|γευση|jam|jelly/;
const DARK = /dark|noir|bitter|υγειασ|fondente|negro/, says = x => fold(x.name + ' ' + (x.categories || []).join(' '));
/** kind -> the kind to change to, and which of its foods are plain enough. least: letters it must gain (2), from: only for these foods. pure: in Greece only foods whose own ingredient list was read and names nothing but nuts (book.pure). */
export const SWAPS = {
  'choc-spread': { to: 'nut-butter', pure: true, ok: x => x.nutrition.sugars <= 9 && x.nutrition.salt <= 0.2 && !LACED.test(fold(x.name)) },
  chocolate: { to: 'chocolate', least: 1, from: p => !DARK.test(says(p)), ok: x => DARK.test(fold(x.name)) && !/bite|date|κουβερτουρ|coated|cream|filled/.test(fold(x.name)) && x.nutrition.sugars <= 30 },
  soda: { to: 'water', ok: x => !(x.nutrition.sugars > 0) },
  sweets: { to: 'dried-fruit', ok: x => x.nutrition.salt <= 0.1 && !LACED.test(fold(x.name)) },
  'white-cheese': { to: 'fresh-cheese', ok: x => x.nutrition.salt <= 1.2 },
  'ice-cream': { to: 'yogurt', ok: x => x.nutrition.sugars <= 12 && !LACED.test(fold(x.name)) }
};
export const plainEnough = (x, swap, book) => swap.ok(x) && (!swap.pure || !book || book.pure.includes(bare(x.barcode)));
export const onlyNuts = (x, book) => Boolean(book?.pure.includes(bare(x.barcode)));
