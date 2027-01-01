/* FoodScan 111: may this food be offered instead of that one? Four fixed questions, each with a reason that can be shown or logged.
 *   sameKind(base, cand)          the same kind of food, used the same way (index rows of swaps-v88.mjs or parsed products)
 *   trulyBetter(base, cand)       better in sugar, saturated fat or salt, and not clearly worse in another of them
 *   clearRecord(cand)             its numbers fit together and fit the kind of food it says it is
 *   soldIn(cand, country)         recorded as sold where the visitor is
 *   judgeSwap(base, cand, {...})  all four: { ok, reasons }
 *   pickRows(base, rows, max)     the step before the full records are read: rows of findSwaps(..., { limit: 40 }) -> the rows of the same kind
 * Pure functions, no DOM, no network. Written from real wrong offers of version 110 (better-rules.test.mjs has them). */
import { skeleton } from './search-rank-v119.mjs';

const fold = v => ' ' + String(v || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}%]+/gu, ' ').trim() + ' ';
/* [kind, group, category tags, words of the name, kcal per 100 g or ml that such a food can have]. The first line that fits decides, so narrow kinds stand above wide ones.
 * Foods of one group may stand in for each other; a different group is a different food, whatever categories the two records share. */
const T = [
  ['choc-drink', 'choc-drink', /chocolate-milks|cocoa-drinks|chocolate-powders|flavoured-milks|milk-drinks?-with-(?:cocoa|chocolate)/, /γαλα κακαο|κακαο ροφημα|chocolate milk|σοκολατουχο γαλα/, [30, 450]],
  ['creamer', 'creamer', /creamers/, / creamer /, [20, 550]], ['plant-yogurt', 'yogurt', /(?:plant-based|non-dairy|dairy-free|vegan|soy[a-z-]*|coconut[a-z-]*|almond[a-z-]*|oat[a-z-]*)-yogh?urts/, / (?:soya|plant|coconut|almond|oat) yogh?urt /, [30, 220]],
  ['plant-drink', 'plant-drink', /(?:almond|oat|soy|soya|rice|coconut|plant)-?(?:based)?-?(?:milks?|drinks?)|plant-based-milk/, / γαλα (?:αμυγδαλου|βρωμησ|σογιασ|καρυδασ) | ροφημα (?:αμυγδαλου|βρωμησ|σογιασ) /, [10, 110]],
  ['ice-cream', 'ice-cream', /ice-creams|sorbets/, / παγωτ| ice cream/, [40, 400]],
  ['doughnut', 'doughnut', /doughnuts|donuts/, / donuts? | doughnuts? | ντονατσ? /, [220, 520]],
  ['cheesecake', 'cheesecake', /cheesecakes/, / cheese ?cake | τσιζκεικ /, [120, 450]],
  ['buns', 'bread', /(?:hamburger|burger|hot-dog)-buns|english-muffins/, / (?:burger|hot ?dog) buns? /, [200, 380]],
  ['croissant', 'croissant', /croissants|viennoiseries|κρουασ/i, / κρουασαν| croissants? /, [220, 520]],
  ['rice-cake', 'rice-cake', /puffed-(?:rice|corn|cereal)?-?cakes|rice-cakes|corn-cakes/, / ρυζογκοφρετ| rice cakes? | καλαμποκογκοφρετ/, [300, 560]],
  ['cereal-bar', 'bar', /(?:cereal|protein|energy|granola|nut)-bars|^(?!.*chocolate).* en:bars(?: |$)/, / protein bars? | cereal bars? | fruit bars? | granola bars? | μπαρα (?:δημητριακων|πρωτεινησ) /, [250, 560]],
  ['halva', 'halva', /halvas?(?: |$)/, / χαλβα/, [380, 620]], ['flour', 'flour', /(?:^| )en:(?:[a-z-]*-)?flours?(?: |$)|semolinas/, / αλευρι | σιμιγδαλι | σιμογδαλι | flour /, [300, 400]],
  ['nut-powder', 'nut-powder', /peanut-powders|powdered-peanut-butters/, / peanut (?:butter )?powder | powdered peanut /, [300, 520]],
  ['peanut-butter', 'nut-butter', /peanut-butters|nut-butters|tahini|almond-butters/, / peanut butter | φ[υι]στικοβουτυρο | ταχινι /, [450, 720]],
  ['choc-spread', 'choc-spread', /(?:chocolate|cocoa|hazelnut)[a-z-]*spreads|pates-a-tartiner/, / πραλινα | merenda /, [350, 620]],
  ['jam', 'jam', /jams|marmalades|fruit-(?:preserves|spreads)/, / μαρμελαδα | jam /, [80, 300]], ['honey', 'honey', /honeys/, / μελι | honey /, [270, 350]],
  ['chocolate', 'chocolate', /(?:^| )en:(?!non-)(?:[a-z-]*-)?chocolates(?:-with[a-z-]*)?(?: |$)|chocolate-bars|(?<!non-)chocolate-cand|chocolate-coated|pralines/, / σοκολατα (?:υγειασ|γαλακτοσ)/, [330, 680]],
  ['chewing-gum', 'chewing-gum', /chewing-gum/, / (?:chewing )?gum | τσιχλ/, [80, 420]],
  ['sweets', 'sweets', /candies|bonbons|confectioner|gummi/, / ζελεδακια | καραμελεσ /, [120, 480]],
  ['rusk', 'rusk', /rusks/, / φρυγανι| παξιμαδ| rusks? /, [300, 480]], ['breadstick', 'breadstick', /breadsticks|grissini/, / κριτσιν| breadsticks? | grissini /, [330, 530]],
  ['cracker', 'cracker', /en:(?!biscuits-and-)[a-z-]*crackers(?:-[a-z-]*)?(?: |$)|crispbreads/, / κρακερ | crackers? | matzos? /, [330, 560]], ['tortilla-wrap', 'wrap', /flour-tortillas|wheat-tortillas|wraps|flatbreads|pitas/, / tortilla wraps? | πιτ(?:α|εσ) για /, [200, 380]],
  ['cereal', 'cereal', /breakfast-cereals|mueslis|granolas|porridge|oat-?meals|rolled-oats|flakes/, / δημητριακα | μουσλι | granola | muesli | νιφαδεσ | porridge | (?:ready|redy) ?brek | weetabix | (?:whole ?)?wheat bis(?:cuit|k)s /, [300, 520]],
  ['biscuit', 'biscuit', /biscuits(?!-and)|cookies|wafers|shortbread/, / μπισκοτ| cookies? | biscuits? | γκοφρετ| κουλουρ| wafers? | oreo /, [330, 600]],
  ['cake', 'cake', /(?:^| )en:cakes|muffins|brownies|sponge-cakes|swiss-rolls|cake-rolls|madeleines|pastries|pies-sweet|sweet-pies/, / κεικ | cakes? | muffins? | (?:mini|swiss) rolls? | τσουρεκ| pancakes? | μελομακαρον| κουραμπιε/, [200, 540]],
  ['bread', 'bread', /(?:^| )en:(?:[a-z-]*-)?breads(?: |$)|toasts|bagels|buns/, / ψωμι| τοστ | bread | brot /, [170, 340]],
  ['nuts', 'nuts', /(?:^| )en:nuts|almonds|peanuts|cashew|pistachios|hazelnuts|walnuts/, / αμυγδαλα | καρυδια | φυστικια | cashews? | (?:roasted|salted) peanuts | pistachios | (?:whole|roasted) almonds | mixed nuts /, [400, 720]],
  ['fries', 'fries', /fried-potatoes|potato-fries|french-fries|oven-chips|potato-wedges|frozen-potato|hash-browns/, / (?:oven|straight cut|crinkle cut|steak cut) (?:chips|fries) | french fries | πατατεσ προτηγανισμενεσ /, [60, 330]],
  ['crisps', 'crisps', /crisps|tortilla-chips|corn-chips|puffed-(?:snacks|corn-snacks)|popcorn|pretzels|salty-snacks/, / chips | crisps | nachos? | πατατακια | γαριδακια | popcorn | ποπ κορν /, [330, 600]],
  ['dried-fruit', 'dried-fruit', /dried-fruits|prunes|raisins/, / σταφιδεσ | δαμασκηνα | prunes? /, [200, 400]],
  ['fruit-quark', 'yogurt', /fromages-blancs|petit-suisses|quarks|skyrs/, / quark | skyr /, [35, 190]], ['cottage', 'fresh-cheese', /cottage-cheeses|ricottas?|(?:^| )en:fresh-cheeses|mizithra|anthotyro/, / cottage | ανθοτυρο | anthot[iyu]ro | μυζηθρα | κατικι /, [50, 420]],
  ['mousse', 'dessert', /(?:fruit|chocolate|dairy)-mousses/, / mousse au chocolat /, [60, 420]],
  ['cheese-substitute', 'cheese-substitute', /cheese-(?:substitutes|alternatives|analogues)|vegan-cheeses|imitation-cheese|plant-based-cheese/, / vegan (?:cheese|feta|mozzarella) | vegetale alla mozzarella | formaggio (?:spalmabile )?vegetale | φυτικο τυρι /, [80, 400]],
  ['cream-cheese', 'cream-cheese', /cream-cheeses|cheese-spreads|spreadable-cheeses|processed-cheese/, / philadelphia | κρεμα τυριου | cream cheese /, [80, 380]],
  ['white-cheese', 'white-cheese', /(?:^| )en:feta|brined-cheeses|white-cheese|greek-feta/, / φετα | feta | σε αλμη | λευκο τυρι /, [120, 340]],
  ['string-cheese', 'cheese', /mozzarellas|string-cheese/, / mozzarella | μοτσαρελα /, [180, 420]],
  ['cheese', 'cheese', /cheeses/, / τυρι | κασερι | γραβιερα | κεφαλοτυρι | gouda | cheddar | edam /, [180, 450]],
  ['yogurt', 'yogurt', /yogurts|yoghurts/, / γιαουρτι? | yogh?urt /, [25, 220]], ['custard', 'dessert', /custards|rice-puddings|(?:^| )en:desserts|dairy-desserts|puddings/, / ρυζογαλο | κρεμα (?:βανιλια|καραμελε|σοκολατα) | pudding /, [50, 320]],
  ['cream', 'cream', /(?:^| )en:creams|cooking-creams|sour-creams/, / κρεμα γαλακτοσ /, [60, 460]], ['milk', 'milk', /(?:^| )en:(?:[a-z-]*-)?milks(?: |$)/, / γαλα | milk /, [28, 100]],
  ['oil', 'oil', /(?:olive|sunflower|rapeseed|corn|seed|avocado|coconut|vegetable)-oils(?: |$)/, / ελαιολαδο | λαδι | olive oil | sunflower oil /, [780, 910]],
  ['butter', 'spread-fat', /butters|margarines|dairy-spreads|fat-spreads/, / βουτυρο | μαργαρινη | βιταμ | butter /, [200, 900]],
  ['flavoured-water', 'soda', /flavou?red-(?:sparkling-)?waters/, / flavou?red water /, [0, 40]], ['water', 'water', /(?:^| )en:(?:spring-|mineral-|sparkling-|natural-mineral-)?waters/, / νερο | mineral water /, [0, 2]],
  ['energy-drink', 'soda', /energy-drinks/, / energy drink /, [0, 80]], ['iced-tea', 'soda', /iced-teas|tea-based-beverages|ice-teas/, / ice(?:d)? tea | παγωμενο τσαι /, [0, 50]],
  ['syrup', 'syrup', /syrups|agave/, / sirop | syrup | σιροπι /, [0, 400]], ['squash', 'soda', /dilutable|concentrates-for-drinks|fruit-squash|squash-drinks/, / (?:orange|lemon|blackcurrant|fruits?|barley|apple) squash /, [0, 320]], ['soda', 'soda', /sodas|soft-drinks|colas|lemonades|carbonated-drinks/, / cola | αναψυκτικο | λεμοναδα | πορτοκαλαδα /, [0, 70]],
  ['tomato-juice', 'tomato-juice', /tomato-juices|vegetable-juices/, / tomato juice | ντοματοχυμοσ | χυμοσ ν?τοματασ /, [8, 60]],
  ['juice', 'juice', /juices|nectars|smoothies/, / χυμο[σι] | juice | nectar | νεκταρ /, [8, 90]], ['coffee', 'coffee', /coffees|coffee-(?:capsules|beans)/, / καφεσ | coffee | espresso /, [0, 420]], ['tea', 'tea', /(?:^| )en:teas|herbal-teas|tea-bags/, / τσαι | tea /, [0, 330]],
  ['stuffed-leaves', 'stuffed-leaves', /stuffed-vine-leaves|dolma/, / ντολμαδ| dolma/, [90, 260]], ['noodles', 'noodles', /instant-noodles|ramen/, / ramen | noodles /, [50, 520]], ['pizza', 'pizza', /pizzas/, / πιτσα | pizza /, [150, 340]], ['soup', 'soup', /soups/, / σουπα | soup /, [15, 420]],
  ['dumplings', 'dumplings', /gyozas?|(?:^| )en:dumplings(?!.*(?:pasta|macaroni|gnocchi))/, / dumplings? | gyozas? | potstickers? /, [100, 330]], ['gnocchi', 'gnocchi', /gnocchis?(?: |$|-)/, / gnocchi /, [100, 260]], ['filled-pasta', 'filled-pasta', /stuffed-pastas|filled-pastas|raviolis?|tortellini/, / tortellini | ravioli | τορτελινι /, [120, 420]],
  ['salad', 'salad', /prepared-salads|mixed-salads/, / σαλατα με | insalatissime /, [20, 320]], ['macaroni-cheese', 'ready-meal', /macaroni-and-cheese|pasta-dishes|prepared-meals|ready-meals|microwave-meals|sandwiches|burritos|(?:^| )en:meals/, / μουσακασ | παστιτσιο | lasagn/, [40, 450]],
  ['pasta', 'pasta', /pastas|spaghetti|macaronis?|penne/, / μακαρονια | πεν(?:ν)?εσ | σπαγγετι | κριθαρακι | κανελονια | penne /, [90, 400]],
  ['rice', 'rice', /(?:^| )en:(?:[a-z-]*-)?rices(?: |$)/, / ρυζι | rice /, [90, 390]], ['pulses', 'pulses', /lentils|chickpeas|beans|pulses|legumes(?!-and)/, / φακεσ | ρεβ[ιυ]θια | φασολια | beans /, [40, 400]],
  ['meat-substitute', 'meat-substitute', /meat-(?:analogues|alternatives|substitutes)|vegan-sausages|vegetarian-sausages|veggie-burgers|tofu|seitan/, / tofu | seitan | veggie burger /, [60, 380]],
  ['ham', 'cold-cut', /(?:^| )en:hams|cooked-(?:turkey|chicken)|turkey-(?:breast|ham)s?|cold-cuts|sliced-meat/, / ζαμπον | γαλοπουλα καπνιστη | ham /, [60, 320]], ['sausage', 'sausage', /sausages|frankfurters|salamis|bacons?/, / λουκανικ| σαλαμι | μπεικον /, [80, 560]],
  ['fish-paste', 'fish-spread', /fish-(?:spreads|pastes)|taramasalata|taramosalata/, / salmon paste | ταραμοσαλατα /, [90, 620]], ['smoked-fish', 'smoked-fish', /smoked-(?:salmons?|fish)/, / καπνιστοσ σολομοσ | smoked salmon /, [90, 300]], ['tinned-fish', 'tinned-fish', /canned-fishes|tunas|sardines/, / τονοσ | σαρδελεσ | tuna /, [60, 380]],
  ['tomato', 'tomato-base', /canned-tomatoes|tomato-(?:pulps|purees|pastes)|passatas?|peeled-tomatoes|diced-tomatoes/, / πασσατα | passata | ντοματα τριμμενη /, [10, 120]], ['ketchup', 'ketchup', /ketchups?/, / κετσαπ | ketchup /, [30, 160]], ['mayonnaise', 'mayonnaise', /mayonnaises/, / μαγιονεζα | mayonnaise /, [80, 780]], ['mustard', 'mustard', /mustards/, / μουσταρδα | mustard /, [40, 260]],
  ['pasta-sauce', 'pasta-sauce', /pasta-sauces|pestos?/, / σαλτσα (?:για|ντοματα)| pesto /, [20, 620]], ['sauce', 'sauce', /sauces/, / σαλτσα | sauce /, [10, 620]],
  ['minced-meat', 'raw-meat', /ground-(?:beef|meat)|minced|burgers|steaks/, / κιμασ | steak hache/, [90, 340]], ['fruit', 'fruit', /frozen-fruits|(?:^| )en:fruits(?: |$)/, / φρουτα /, [20, 130]], ['veg', 'veg', /frozen-vegetables|canned-vegetables|sweetcorn|(?:^| )en:vegetables(?: |$)/, / καλαμποκι | αρακασ | μανιταρια /, [8, 160]]
].map(([kind, group, tags, words, kcal]) => ({ kind, group, tags, words, kcal }));

const BISCUIT = T.findIndex(x => x.kind === 'biscuit'), CEREAL = T.findIndex(x => x.kind === 'cereal'), SWEETS = T.findIndex(x => x.kind === 'sweets'); const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null; const tagsOf = p => (p.categories || p.cats || p.categories_tags || []), joined = p => ' ' + tagsOf(p).join(' ') + ' ';
/* where the name may correct the shelf, and to what: "honey" in the name of a biscuit does not make it honey */
const MAY = Object.fromEntries(Object.entries({ custard: 'ice-cream', cake: 'ice-cream doughnut cheesecake croissant cereal-bar biscuit rusk cracker', cheese: 'cheesecake crisps cracker cottage cream-cheese white-cheese string-cheese', 'string-cheese': 'cracker crisps', juice: 'ice-cream yogurt plant-drink flavoured-water energy-drink iced-tea squash soda tomato-juice', soda: 'plant-drink choc-drink flavoured-water water energy-drink iced-tea squash', cracker: 'rice-cake rusk breadstick', biscuit: 'doughnut croissant rice-cake cereal-bar rusk breadstick cracker cereal', crisps: 'rice-cake breadstick cracker fries', nuts: 'cereal-bar cereal', 'dried-fruit': 'cereal-bar cereal', sweets: 'cereal-bar cake halva', bread: 'pizza rusk flour', butter: 'cake', 'peanut-butter': 'halva', yogurt: 'cereal-bar', 'macaroni-cheese': 'pizza soup noodles stuffed-leaves salad fries', sauce: 'choc-spread ketchup mayonnaise mustard pasta-sauce tomato soup salad' }).map(([k, v]) => [k, new Set(v.split(' '))]));
/* a dish made with cheese is filed under cheese as well */
const DISH = new Set(['macaroni-cheese', 'pasta', 'filled-pasta', 'pizza', 'soup', 'salad']), CHEESE = new Set(['cheese', 'string-cheese', 'white-cheese', 'cream-cheese', 'cottage']), COOKIE = / cookies? | biscuits? | μπισκοτ/;
const NON = { kind: '', group: '', kcal: null, from: '' }, memo = new WeakMap();
/** The kind of a food, by its categories first and by its name when they do not say. A food that names itself something narrower than its shelf is believed ("chocolate" shelf, name "κακάο γάλα"). */
export function kindOf(p) {
  if (!p || typeof p !== 'object') return NON; let k = memo.get(p); if (k) return k; const tags = joined(p), name = fold(p.name || p.product_name);
  const a = T.findIndex(x => x.tags.test(tags)), b = T.findIndex(x => x.words.test(name)), two = a < 0 && b >= 0 && T.some((x, j) => j > b && x.group !== T[b].group && x.words.test(name)), i = a < 0 ? (/ granola | muesli | musli | μουσλι | γκρανολα /.test(name) && !/ bars? | μπαρ| cookies? /.test(name) ? CEREAL : two ? -1 : b) : a;
  // the name decides only between kinds of one wide shelf: cakes/doughnuts/cheesecakes, cheeses, drinks; and a wafer or biscuit filed under chocolate is a biscuit
  let wide = i; const may = a >= 0 && MAY[T[a].kind]; if (may) { const to = T.findIndex(x => may.has(x.kind) && x.words.test(name)); if (to >= 0 && !(T[a].kind === 'biscuit' && T[to].kind === 'cereal' && COOKIE.test(name) && !/ wheat bis/.test(name))) wide = to; }
  if (a >= 0 && CHEESE.has(T[a].kind)) { const dish = T.findIndex(x => DISH.has(x.kind) && x.tags.test(tags)); if (dish >= 0) wide = dish; }
  if (a >= 0 && T[a].kind === 'chocolate') { if (b >= 0 && T[b].kind === 'choc-drink') wide = b; else if (/ γκοφρετ| wafers? | cookies? | biscuits? | digestives? | kekse? | μπισκοτ/.test(name)) wide = BISCUIT; else if (/ wheaties | flakes | pops | muesli | musli | granola /.test(name)) wide = CEREAL; else if (/ bonbons? | nougat | turron | torrao | μαντολατο | παστελι /.test(name)) wide = SWEETS; }
  k = wide < 0 ? NON : { ...T[wide], from: a >= 0 ? 'categories' : 'name' }; memo.set(p, k); return k;
}
/* shelves so wide that sharing one says nothing about the kind of food */
const WIDE = /^en:(?:plant-based-foods(?:-and-beverages)?|plant-based-beverages|beverages(?:-and-beverages-preparations)?|foods|snacks|sweet-snacks|salty-snacks|appetizers|breakfasts|desserts|dairies|fermented-foods|fermented-milk-products|canned-foods|frozen-foods|fresh-foods|meals|groceries|condiments|cereals-and-(?:potatoes|their-products)|meats-and-their-products|meats|prepared-meats|seafood|fruits-and-vegetables-based-foods|fruit-based-foods-and-beverages|fruit-based-beverages|non-alcoholic-beverages|spreads|sweet-spreads|plant-based-spreads|fats|biscuits-and-cakes|biscuits-and-crackers|legumes-and-their-products|products-.*|unsweetened-beverages|sweetened-beverages|specific-products|.*products)$/;
const MIXED = { sausage: /^en:(?:sausages|meats.*|prepared-meats)$/, sauce: /^en:sauces$/, 'pasta-sauce': /^en:sauces$/, dessert: /^en:(?:dairy-)?desserts$/, 'ready-meal': /^en:(?:.*meals|.*-dishes|microwave.*|refrigerated.*|canned.*|frozen.*)$/, veg: /^en:(?:vegetables.*|canned-vegetables|frozen-vegetables|canned-plant.*)$/, fruit: /^en:(?:fruits.*|frozen.*|canned.*)$/, 'fish-spread': /^en:(?:fishes|spreads)$/ }, DRY = new Set(['soup', 'pasta', 'filled-pasta', 'rice', 'pulses', 'noodles', 'coffee', 'tea', 'soda', 'choc-drink', 'milk', 'plant-drink', 'cereal', 'dessert', 'veg', 'fruit']);
const shareWord = (x, y) => { const l = new Set(fold(x).trim().split(' ').filter(w => w.length > 3)); return fold(y).trim().split(' ').some(w => l.has(w)); };
export function sameKind(base, cand) {
  const a = kindOf(base), b = kindOf(cand);
  if (a.group && b.group) {
    if (a.group !== b.group) return { ok: false, why: `another kind: ${b.kind} for ${a.kind}` };
    // a wide group (sauces, desserts, meals, vegetables, fruit) is not one kind: a narrower shelf must be shared when the food has one
    const own = MIXED[a.group] ? tagsOf(base).filter(t => /^en:[a-z0-9-]+$/.test(t) && !WIDE.test(t) && !MIXED[a.group].test(t)) : [], has = new Set(tagsOf(cand)); if (own.length ? !own.some(t => has.has(t)) : MIXED[a.group] && !shareWord(base.name, cand.name)) return { ok: false, why: `another sort of ${a.group}` };
    const x = num(base.nutrition?.kcal), y = num(cand.nutrition?.kcal); if (DRY.has(a.group) && x > 5 && y > 5 && (x / y > 3.5 || y / x > 3.5)) return { ok: false, why: 'dry against ready to eat' };
    return { ok: true, why: 'same kind: ' + a.group };
  }
  const own = tagsOf(base).filter(t => !WIDE.test(t)).slice(-3), has = new Set(tagsOf(cand)); if (own.some(t => has.has(t))) return { ok: true, why: 'same narrow category' };
  return { ok: false, why: 'kind not known' };
}

const POINTS = ['sugars', 'saturatedFat', 'salt'];
/** what counts as a real difference per 100 g, and the "low" and "high" lines of the UK traffic lights */
export const STEP = { food: { sugars: 2.5, saturatedFat: 1, salt: 0.25 }, drink: { sugars: 1, saturatedFat: 0.5, salt: 0.1 } }, LOW = { food: { sugars: 5, saturatedFat: 1.5, salt: 0.3 }, drink: { sugars: 2.5, saturatedFat: 0.75, salt: 0.3 } };
export const HIGH = { food: { sugars: 22.5, saturatedFat: 5, salt: 1.5 }, drink: { sugars: 11.25, saturatedFat: 2.5, salt: 0.75 } };
const RANK = { A: 0, B: 1, C: 2, D: 3, E: 4 }, DRINK = new Set(['soda', 'juice', 'water', 'milk', 'plant-drink', 'choc-drink', 'coffee', 'tea']);
export const isDrink = group => DRINK.has(group);
/** grades: the letters FoodScan stands behind. Without the base's numbers a one-letter gain cannot be explained, so it is not offered. */
export function trulyBetter(base, cand, { baseGrade = null, grade = null } = {}) {
  const a = base.nutrition || {}, b = cand.nutrition || {}, t = DRINK.has(kindOf(base).group) ? 'drink' : 'food', gain = baseGrade in RANK && grade in RANK ? RANK[baseGrade] - RANK[grade] : 1, better = [], worse = []; let known = 0;
  if (gain < 0) return { ok: false, why: 'a worse grade', better, worse };
  for (const k of POINTS) { const x = num(a[k]), y = num(b[k]); if (x === null || y === null) continue; known++; const d = y - x, step = STEP[t][k]; if (d <= -Math.min(step, Math.max(step * 0.4, x * 0.2)) && x > 0) better.push(k); else if (d > step && y > LOW[t][k]) { if (gain < 2 || y > HIGH[t][k]) return { ok: false, why: 'clearly more ' + k, better, worse: [k] }; worse.push(k); } }
  if (known < 2) return gain >= 2 ? { ok: true, why: 'better by two grades', better, worse } : { ok: false, why: 'the numbers to compare are missing', better, worse };
  const fibre = num(a.fiber) !== null && num(b.fiber) !== null && b.fiber - a.fiber >= 2, kcal = num(a.kcal ?? a.energyKcal) !== null && num(b.kcal ?? b.energyKcal) !== null && (b.kcal ?? b.energyKcal) <= (a.kcal ?? a.energyKcal) * 0.8;
  if (!better.length && !fibre && !(kcal && t === 'drink')) return { ok: false, why: 'only the letter differs', better, worse };
  return { ok: better.length >= worse.length || gain >= 2, why: better.length ? 'less ' + better.join(', ') : fibre ? 'more fibre' : 'less energy', better: fibre ? [...better, 'fiber'] : better, worse };
}

/** the most salt per 100 g that foods of a group are sold with (generous: UK salt targets' maximum, doubled) */
const SALT = { soda: 0.4, water: 0.4, juice: 0.5, milk: 0.5, 'plant-drink': 0.6, 'choc-drink': 1.2, yogurt: 0.8, dessert: 1.2, 'ice-cream': 1, chocolate: 1.5, sweets: 1.5, 'choc-spread': 1.2, jam: 0.6, honey: 0.3, fruit: 0.3, 'dried-fruit': 1.5, biscuit: 3, cake: 2.5, doughnut: 2.5, cheesecake: 1.5, croissant: 2.5, bar: 2, cereal: 2.5, bread: 3.5, wrap: 3.5, rusk: 4, breadstick: 6, cracker: 5, 'rice-cake': 4, crisps: 6, nuts: 4, 'nut-butter': 2.5, pasta: 2, rice: 2.5, pulses: 2.5, veg: 3, 'tomato-base': 2.5, 'fresh-cheese': 2.5, 'cream-cheese': 3, cheese: 6, 'white-cheese': 7, 'spread-fat': 3.5, cream: 1, 'ready-meal': 3, pizza: 4, soup: 12 };
const SALTED = new Set(['salad', 'tinned-fish', 'smoked-fish', 'fish-spread', 'cheese', 'white-cheese', 'cream-cheese', 'sausage', 'cold-cut', 'meat-substitute', 'soup', 'ready-meal', 'pizza', 'bread', 'wrap', 'croissant', 'cracker', 'breadstick', 'crisps', 'sauce', 'pasta-sauce', 'ketchup', 'mayonnaise', 'mustard', 'noodles', 'filled-pasta', 'stuffed-leaves']), UNSALTED = / unsalted | no salt | salt free | no added salt | χωρισ αλατι | ανα?λατ| ohne salz | sans sel | sin sal | senza sale /;
/** Can these numbers belong to this food? `soft` marks are a reason to prefer another food, not to refuse this one. */
export function clearRecord(p) {
  const n = p.nutrition || {}, kcal = num(n.kcal ?? n.energyKcal), kj = num(n.kj ?? n.energyKj), s = num(n.sugars), c = num(n.carbohydrates ?? n.carbs), f = num(n.fat), sat = num(n.saturatedFat), pr = num(n.protein ?? n.proteins), salt = num(n.salt), fib = num(n.fiber) || 0, soft = [], k = kindOf(p);
  const no = why => ({ ok: false, why, soft }); if ([s, sat, salt].filter(x => x !== null).length < 3) return no('sugar, saturated fat or salt is missing');
  if (s !== null && c !== null && s > c + 0.6) return no('more sugar than carbohydrate'); if (sat !== null && f !== null && sat > f + 0.6) return no('more saturated fat than fat'); if ([c, f, pr].every(x => x !== null) && c + f + pr > 106) return no('more than 100 g in 100 g');
  // many United States records carry a kJ value worked out from another amount: kJ is used only when the three energy givers cannot be
  if (kcal !== null && kj !== null && kcal > 10 && [c, f, pr].some(x => x === null) && Math.abs(kj / kcal / 4.184 - 1) > 0.12) return no('kJ and kcal do not agree');
  if (kcal !== null && [c, f, pr].every(x => x !== null)) { const sum = c * 4 + f * 9 + pr * 4 + fib * 2; if (sum > 40 && (kcal > sum * 1.3 + 15 || kcal < (c * 1.6 + f * 9 + pr * 4) * 0.75 - 10)) return no('the energy does not fit fat, carbohydrate and protein'); }
  if (k.from === 'categories' && salt !== null && salt > (SALT[k.group] ?? 12)) return no(`${salt} g of salt is not possible for ${k.kind}`);
  if (k.kcal && k.from === 'categories' && kcal !== null && (kcal < k.kcal[0] * 0.85 - 3 || kcal > k.kcal[1] * 1.1 + 5)) return no(`${Math.round(kcal)} kcal is not possible for ${k.kind}`);
  if (k.group === 'dried-fruit' && c !== null && c > 30 && s < c * 0.2) return no('dried fruit with almost no sugar'); if ((k.group === 'nut-butter' || k.group === 'nuts') && f !== null && f > 30 && sat < f * 0.04) return no('nuts with almost no saturated fat'); if (k.group === 'chocolate' && sat < 2) return no('a chocolate without cocoa butter'); if (k.group === 'juice' && c !== null && c > 5 && s !== null && s < c * 0.4) return no('a juice with carbohydrate but almost no sugar'); if (SALTED.has(k.group) && salt < 0.03 && !UNSALTED.test(fold(p.name || p.product_name))) return no('no salt at all in a salted food');
  if (kcal === null) soft.push('energy missing'); if (!String(p.brand || '').trim()) soft.push('maker missing'); if (!p.image && !p.img) soft.push('no photo');
  return { ok: true, why: '', soft };
}
/* A shop's own brand is sold where the shop is. One scan by a traveller adds a country to a record, so the list of countries alone offered Hacendado (Spain) in Germany.
 * Only well-known names, only shops that are in none of the other markets; Lidl, Aldi, Carrefour, Spar and Ikea are in many and are not listed. */
const SHOPS = { 'united-kingdom': 'tesco,sainsburys,sainsbury s,asda,morrisons,waitrose,ocado,iceland,booths', 'united-states': 'kroger,great value,trader joes,trader joe s,publix,h e b,heb,wegmans,simple truth,good gather,market pantry,meijer,safeway,signature select,365 whole foods,whole foods market,member s mark', germany: 'rewe,edeka,ja,gut gunstig,rewe bio,rewe beste wahl,k classic,k bio,dmbio,dm bio,enerbio,rossmann,netto', france: 'auchan,leclerc,marque repere,u,bio village,casino,monoprix,intermarche,chabrior,franprix,picard,paturages', spain: 'hacendado,mercadona,eroski,consum,alcampo,el corte ingles', italy: 'esselunga,conad,coop italia,pam panorama', netherlands: 'albert heijn,ah,jumbo,plus', belgium: 'delhaize,colruyt,boni,boni selection', switzerland: 'migros,naturaplan,m classic,prix garantie', greece: 'σκλαβενιτησ,sklavenitis,μασουτησ,masoutis,ab,αβ,αβ βασιλοπουλοσ,βασιλοπουλοσ,my market', poland: 'biedronka', portugal: 'pingo doce,continente',
  canada: 'president s choice,presidents choice,no name,compliments,our finest,western family', australia: 'coles,woolworths', 'new-zealand': 'pams,countdown', ireland: 'supervalu,dunnes stores', austria: 'billa,clever,ja naturlich,s budget', norway: 'first price,rema 1000,eldorado', sweden: 'ica,garant', denmark: 'salling', finland: 'pirkka,kotimaista,rainbow,k menu', brazil: 'qualita', slovenia: 'mercator,tus', lithuania: 'iki', turkey: 'tarim kredi', ukraine: 'своя лінія,розумний вибір,премія', luxembourg: 'cactus', cyprus: 'alphamega' };
/* 113: shops that are in a second country of our files too. */
const ALSO = { sklavenitis: 'cyprus', 'σκλαβενιτησ': 'cyprus', migros: 'turkey', casino: 'luxembourg', u: 'luxembourg', colruyt: 'luxembourg', boni: 'luxembourg', 'boni selection': 'luxembourg', tesco: 'ireland,czech-republic,hungary,slovakia', auchan: 'poland,romania,hungary,portugal,luxembourg,ukraine', leclerc: 'poland,portugal,slovenia', 'marque repere': 'poland,portugal', intermarche: 'belgium,poland,portugal', chabrior: 'belgium,poland,portugal', paturages: 'belgium,poland,portugal', hacendado: 'portugal', mercadona: 'portugal', 'albert heijn': 'belgium,luxembourg', ah: 'belgium,luxembourg', jumbo: 'belgium,luxembourg', delhaize: 'romania,luxembourg,serbia', 'great value': 'canada,mexico', 'member s mark': 'mexico', safeway: 'canada', '365 whole foods': 'canada,united-kingdom', 'whole foods market': 'canada,united-kingdom', iceland: 'ireland', 'k classic': 'poland,czech-republic,romania,croatia,slovakia,bulgaria', 'k bio': 'poland,czech-republic,romania,croatia,slovakia,bulgaria', rossmann: 'poland,hungary,czech-republic,turkey', enerbio: 'poland,hungary,czech-republic,turkey', dmbio: 'austria,hungary,czech-republic,croatia,romania,poland,slovakia,slovenia,bulgaria,serbia,luxembourg', 'dm bio': 'austria,hungary,czech-republic,croatia,romania,poland,slovakia,slovenia,bulgaria,serbia,luxembourg', netto: 'poland,denmark', ica: 'latvia,lithuania,estonia', picard: 'belgium,switzerland,luxembourg', clever: 'czech-republic,slovakia,bulgaria,lithuania', billa: 'czech-republic,slovakia,bulgaria', 's budget': 'slovenia,croatia,hungary', 'rema 1000': 'denmark', eldorado: 'sweden', woolworths: 'new-zealand' };
const HOME = new Map(Object.entries(SHOPS).flatMap(([c, l]) => l.split(',').map(b => [b, c])));
/** The country of the shop whose own brand this is, or ''. */
const shopName = brand => { for (const b of String(brand || '').split(',')) for (const k of [fold(b).replace(/%/g, '').replace(/ s $/, 's ').trim(), fold(b).trim()]) if (HOME.has(k)) return k; return ''; };
export const shopOf = brand => HOME.get(shopName(brand)) || '';
export const soldIn = (p, country) => { const shop = country && shopOf(p.brand); if (shop && shop !== country && !(ALSO[shopName(p.brand)] || '').split(',').includes(country)) return { ok: false, why: 'own brand of a shop in ' + shop }; const l = p.countries || p.countries_tags || []; return !country || !l.length || l.includes('en:' + country) || l.includes('en:world') ? { ok: true, why: l.length ? 'sold here' : 'country not recorded' } : { ok: false, why: 'not recorded as sold here' }; };
/** Two records of one product, or the same name from the same maker. */
export function sameProduct(a, b) { const code = x => String(x.barcode || x.code || '').replace(/^0+/, ''); if (code(a) && code(a) === code(b)) return true; const brand = x => skeleton(String(x.brand || '').split(',')[0]), words = x => skeleton(x.name).split(' ').filter(w => w.length > 1 && !brand(a).split(' ').includes(w) && !brand(b).split(' ').includes(w)).sort().join(' '), A = brand(a), B = brand(b); return Boolean(words(a)) && words(a) === words(b) && (A === B || (A.length > 3 && B.length > 3 && (A.startsWith(B.slice(0, 5)) || B.startsWith(A.slice(0, 5))))); }

export function judgeSwap(base, cand, { country = '', baseGrade = null, grade = null } = {}) {
  const reasons = [], add = (name, r) => { if (!r.ok) reasons.push(`${name}: ${r.why}`); return r; }; if (sameProduct(base, cand)) reasons.push('same product');
  add('kind', sameKind(base, cand)); const c = add('record', clearRecord(cand)), t = add('better', trulyBetter(base, cand, { baseGrade, grade })); add('country', soldIn(cand, country));
  return { ok: !reasons.length, reasons, better: t.better, worse: t.worse, soft: c.soft, penalty: c.soft.length * 0.6 };
}
/** rows: res.swaps of findSwaps, asked with limit 40. The same shape comes back, so nothing else changes: only foods of one kind reach the step that reads the full records. */
export const pickRows = (base, swaps, max = 10) => swaps.filter(x => { const r = { name: x.row.name, brand: x.row.brand, categories: x.row.cats, barcode: x.row.code }; return sameKind(base, r).ok && !sameProduct(base, r); }).slice(0, max);
