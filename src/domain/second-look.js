// src/domain/second-look.js
// the same text as assets/fs-read-v119.mjs without "export" and "import" (qa/after10902.test.mjs compares them)
var secondLook = /* @__PURE__ */ (() => {
const { tonguesOf, flourOpen } = tongues;
/* May "nothing found" be said about this ingredient list?
 * The allergen check knows its words in Greek, English, French, German, Spanish and Italian (chunk-TTXUOT36) and in the other languages of Europe (fs-tongues, 114), and not every plural or
 * compound. A list in a language that neither reads, or "fresh eggs", passed as "names none of it": false, and it can hurt someone. This is the second look. It never says "contains"; it only takes "none" away, so that the answer
 * becomes "not known, read the pack". */

/* Greek capitals typed with Latin keys (BYNH KPIΘAPIOY: malt, barley) are read as Greek too */
const TWIN = { A: 'Α', B: 'Β', E: 'Ε', Z: 'Ζ', H: 'Η', I: 'Ι', K: 'Κ', M: 'Μ', N: 'Ν', O: 'Ο', P: 'Ρ', T: 'Τ', Y: 'Υ', X: 'Χ' };
/** Lower case, Greek without accents. */
const flat = v => { const x = String(v || ''), g = /[\u0370-\u03ff]/.test(x); return (g ? x + ' \n ' + x.replace(/[A-Z]/g, c => TWIN[c] || c) : x).toLowerCase().normalize('NFD').replace(/(?<=[\u0370-\u03ff])[\u0300-\u036f]+/gu, '').normalize('NFC').replace(/ς/g, 'σ'); };

/* letters and everyday words of languages the check does not read.
 * Any letter outside Latin, Greek and Cyrillic (e.g. Korean Hangul, Devanagari, Arabic, Hebrew, CJK, Thai)
 * is never covered by our allergen dictionaries, even when mixed with English words like "Water, 우유". */
const UNREAD_SCRIPT = /(?=\p{L})[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;
const HAS_CYRILLIC = /\p{Script=Cyrillic}/u;
const OTHER = /[őűășşțţřěůčćžšđłąęśżźńåøæğıľťďāēīūėįųõ\u0400-\u04ff\u0600-\u06ff\u0590-\u05ff\u4e00-\u9fff\u3040-\u30ff\u0b80-\u0bff\u0e00-\u0e7f\ufffd]/u;
const OTHER_WORD = /(?<!\p{L})(?:voda|cukr|cukor|cukier|sukker|socker|sokeria?|vann|vand|vatten|vesi|hvete\p{L}*|hvede\p{L}*|vete\p{L}*|\p{L}*vehnä\p{L}*|\p{L}*jauho\p{L}*|\p{L}*liszt|tej\p{L}*|víz|só|faina|zahar|sare|apa|brasno|secer|mlijeko|mleko|mlieko|mléko|jaja|jajca|olej|ulje|ulei|suola|maito\p{L}*|kerma|smör|mjölk\p{L}*|melk(?!e)\p{L}*|farinha|açúcar|água|leite|ovos|tuz|süt|yumurta|ingredientai|koostisosad|összetevők|ainesosat|ainekset|ingrediensar|ingredienser|sastojci|sestavine|suiker|zout|tarwe\p{L}*|bloem|eieren|melkpoeder|plantaardige)(?!\p{L})/u;
/* everyday words of the six languages it does read; the second set is for lists of one or two plain foods */
const PLAIN = /(?<!\p{L})(?:lemons?|camomile|peas?|carrots?|onions?|lettuce|cauliflowers?|broccolis?|sprouts|beetroots|prunes?|olives|oregano|sage|fennel|apples?|strawberry|banana|cranberries|peppercorns|yeast|oatmeal|sesame|whole grains?|cream|sulfites|sulphites|fructose|dextrose|semoule|blé|riz|carottes|oignons|mandeln|pistazien|cashewnüsse|schweinefleisch|meersalz|weinessig|tafelessig|feigen|honig|hafer\p{L}*|semola|riso|prugne|zarzamora|durazno)(?!\p{L})/u;
const READS = /[α-ωϊϋ]{4,}|(?<!\p{L})(?:sugar|salt|water|milk|\p{L}*oils?|\p{L}*flour|wheat|acids?|starch|powder|extracts?|flavou?r\p{L}*|natural|organic|cocoa|coconut|chocolate|syrup|juice|vinegar|seeds?|oats?|rice|corn|maize|beans?|nuts?|almonds?|peanuts?|cashews?|pistachios?|walnuts?|hazelnuts?|cheese|butter|chicken|beef|pork|fish|tuna|cod|salmon|tomato\p{L}*|potato\p{L}*|fruits?|mango|spinach|beetroot|buckwheat|popcorn|coffee|tea|honey|eggs?|soya?|lentils|chickpeas?|dates|glycosides|maltodextrin|sucre|sel|eau|lait|huile|farine|sirop|beurre|arômes?|amidon|poudre|pâte|graines|miel|zucker|salz|wasser|milch|\p{L}*öl|\p{L}*mehl|\p{L}*pulver|speisesalz|kakao\p{L}*|gewürze|stärke|säuerungsmittel|azúcar|sal|agua|leche|aceite|harina|jarabe|almidón|zucchero|sale|acqua|latte|olio|farina|sciroppo|burro|aromi|amido)(?!\p{L})/u;

/* A wider look for each setting: plurals, compounds, "may contain" lines. Everything here is tested on flat() text. */
const FISH = /(?<!\p{L})fish|ψαρι|(?<!\p{L})tuna|(?<!\p{L})τονο[συν]?(?!\p{L})|(?<!\p{L})cod(?!\p{L})|μπακαλιαρ|salmon|σολομ|anchov|αντσουγ|γαυρο|sardin|σαρδελ|poisson|fisch|ταραμ|ρεγγα|ρεγκα|herring|σκουμπρ|mackerel|(?<!\p{L})(?:hake|pollock|trout)(?!\p{L})|πεστροφ|surimi|σουριμι/u;
const SHELL = /shrimp|prawn|γαριδ|(?<!\p{L})crabs?(?!\p{L})|καβουρ|lobster|αστακ|krill|crevette|garnele|gambas|langoust|καραβιδ|surimi|σουριμι|crustac|καρκινοειδ|οστρακ/u;
const MOLL = /squid|καλαμαρι|octopus|χταποδ|mussel|(?<!\p{L})μυδι|(?<!\p{L})clams?(?!\p{L})|oyster|cuttlefish|σουπια|σουπιε|calamar|scallop|στρειδ|(?<!\p{L})snail|σαλιγκαρ|mollus|μαλακι|οστρακ/u;
const MILK = /(?<!(?:coconut|almond|rice|oat|soya?|cashew|hazelnut|plant|pea) )milk|γαλα(?!\s*(?:καρυδ|αμυγδ|σογ|βρωμ))(?=[\s,.;:()*_%\d-]|$)|γαλακτ(?!ωμα)|(?<!\p{L})lait(?!\p{L})(?! de coco)|milch|(?<!\p{L})(?:leche|latte)(?!\p{L})|whey|cheese|(?<!\p{L})τυρ[ιο]|(?<!(?:cocoa|cacao|shea|peanut|almond|nut|cashew|hazelnut) )butter|βουτυρο(?!\s*(?:του\s+)?(?:κακ|καριτ|φιστ|φυστ|αραχ|αμυγ|σεα))|yogh?urt|γιαουρτ|(?<!(?:coconut|peanut|hazelnut|cocoa|soya?) )cream(?! of tartar)|casein|καζειν|lactose|λακτοζ/u;
const EGGS = /(?<!\p{L})egg|αυγ(?!ουστ)|αβγ|œuf|oeuf|(?<!\p{L})eier|(?<!\p{L})huevo|(?<!\p{L})uov|albumin|mayonn|μαγιονεζ/u;
const MEAT = /κρεασ|κρεατ|κοτοπουλ|χοιριν|βοειο|μοσχαρ|ζελατιν|gelatin|chicken|(?<!\p{L})(?:meat|beef|pork|ham|lard|bacon|turkey)(?!\p{L})|fleisch|viande/u;
const MORE = {
  // flour or cereal with no grain named is wheat until the pack says otherwise
  gluten: /(?<!\p{L})(?<!(?:rice|corn|maize|chickpea|lentil|potato|soya?|buckwheat|sorghum|tapioca|almond|cashew|coconut|millet|quinoa|pea|bean|carob|guar|teff|amaranth|cassava|legume|flax|linseed)[ -])flour|(?<!\p{L})αλευρ\p{L}*(?!\p{L})(?!\s*(?:απο\s+)?(?:ολικησ\s+)?(?:καλαμ|αραβ|ρυζ|ορυζ|φακ|ρεβ|πατατ|σογι|φαγο|αμυγ|καρυδ|κεχρ|κινοα|χαρουπ|μπιζ|ταπι|γκουαρ|οσπρ))|farine de c[eé]r[eé]al|cereals?(?!\p{L})|δημητριακ|(?<!buck)wheat(?!grass)|semolina|couscous|(?<!\p{L})bulgh?ur(?!\p{L})|(?<!\p{L})spelt|kamut|seitan|(?<!\p{L})malt(?!o|i)|(?<!\p{L})rye(?!\p{L})|barley|triticale|(?<!αραβο)(?<!αρ αρα)σιτ(?:ου|οσ|αρι|αλευρ)|σιμιγδαλ|μ?πλιγουρ|κουσκουσ|κριθα|κριθη|σικαλ|βυνη|(?<!\p{L})ζε[ιϊ]?α(?!\p{L})|ντινκελ|βρωμη|(?<!\p{L})oat|gluten(?!\s*[- ]?(?:free|frei))|γλουτεν/u,
  milk: MILK, eggs: EGGS, fish: FISH, crustaceans: SHELL, molluscs: MOLL,
  nuts: /almond|αμυγδαλ|hazel|φουντουκ|walnut|καρυδι|cashew|κασιου|pistach|φιστικι(?!α?\s*\(?\s*αρα)|pecan|πεκαν|noisette|amande|mandel|macadamia|μακανταμ|brazil|ξηρ\p{L}*\s+καρπ|καρπ\p{L}*\s+με\s+κελυφ|(?<!\p{L})nuts?(?!\p{L})|fruits à coque|schalenfr/u,
  peanuts: /peanut|groundnut|αραπικ|αραχιδ|αρακιδ|αρα\s*-\s*χιδ|φιστικ|φυστικ|arach|erdnu|cacahu/u,
  soy: /(?<!\p{L})so(?:y|ia|ja)|σογι/u, sesame: /sesam|σησαμ|σουσαμ|tahin|ταχιν/u, celery: /celer|σελιν|sellerie|sedano|(?<!\p{L})apio(?!\p{L})/u, mustard: /mustard|μουστ[αο]ρδ|σιναπ|moutard|senf|mostaza|senape/u, lupin: /lupin|λουπιν/u,
  sulphites: /sul(?:ph|f)it|sul(?:ph|f)ur di|θειωδ|διοξειδιο\s+του\s+θει|solfit|(?<![\p{L}\d])e[\s-]*22[0-8]/u,
  seed_oil: /(?<!\p{L})palm|sunflower|rapeseed|canola|soya?(?:bean)? oil|cottonseed|vegetable\s+(?:oil|fat)|φοινικ|ηλιελαι|κραμβελ|σογιελ|φυτικ\p{L}*\s+(?:ελαι|λιπ)|tournesol|colza|sonnenblum|girasol/u,
  sweeteners: /aspartam|sucralos|acesulf|sacch?arin|cyclam|ασπαρταμ|σουκραλ|ακεσουλφ|σακχαριν|κυκλαμ/u,
  azo_dyes: /tartraz|sunset yellow|allura|ponceau|carmoisin|azorub|quinoline|ταρτραζ|κινολιν|(?<![\p{L}\d])e[\s-]*1(?:02|04|10|22|24|29)(?!\d)/u,
  // gelatine, lard and sausage casings of no named animal; flavourings in alcohol are not written as such anywhere, so nothing more can be asked
  pork: /gelatin|ζελατιν|gélatine|želatin|żelatyn|schmalz|(?<!\p{L})(?:lard|sausages?|salami|λουκανικ\p{L}*|σαλαμι|wurst|saucisson?)(?!\p{L})|e[\s-]*441/u, alcohol: /liqueur|λικερ|(?<!\p{L})(?:rum|ρουμι|brandy)(?!\p{L})/u };
/* foods that are made of wheat unless they say so: a record without the grain is a record with a gap */
const BREADY = /(?:^|[:-])(?:breads?|pastas?|biscuits?|cakes?|noodles|beers?|pizzas?|breakfast-cereals|mueslis?|croissants?|crackers?|rusks?|pies|pastries|wafers|viennoiseries|flours|doughs|sandwiches)(?:$|-)/;
const claims = (p, re) => (p?.labels || []).some(l => re.test(String(l))), diet = [MILK, EGGS, FISH, SHELL, MOLL, MEAT];

/* "gluten free", "χωρίς γλουτένη", "sans ... gluten": taken out before asking whether a list with a gluten-free label names gluten after all ("may contain traces of gluten") */
const FREE = /(?<!\p{L})(?:χωρισ|δεν περιεχει|sans|sin|senza|ohne|without|nu contine|bez|brez)(?!\p{L})(?:(?!περιεχ|ιχν|contain|trac|may |peut|puede|può|kann|spur|enth)[^.;]){0,60}?(?:gluten|γλουτεν)|gluten[\s\-–]*(?:fre|fri|und|mentes)/gu;
function readable(text) {
  const raw = String(text || '');
  if (!raw.trim()) return false;
  if (UNREAD_SCRIPT.test(raw) || raw.includes('\ufffd')) return false;
  const ts = tonguesOf(raw);
  if (HAS_CYRILLIC.test(raw) && !ts.includes('cy')) return false;
  const t = flat(raw);
  return (!OTHER.test(t) && !OTHER_WORD.test(t) && (READS.test(t) || PLAIN.test(t))) || ts.length > 0;
}
/** The settings that may not get "none" from this record, and whether its language is the reason. A printed claim (gluten-free, vegan) counts as an answer, unless the list itself names gluten. */
function doubt(p, avoids = [], want = 'none') {
  const t = flat(p?.ingredients), g = t.replace(FREE, ' '), can = readable(p?.ingredients), kinds = (p?.categories || []).map(c => String(c?.id || c));
  const open = avoids.filter(k => !(k === 'gluten' && claims(p, /gluten-free|no-gluten/) && !/gluten|γλουτεν/.test(g)) && (!can || MORE[k]?.test(k === 'gluten' ? g : t) || (k === 'gluten' && flourOpen(p?.ingredients)) || (k === 'gluten' && kinds.some(c => BREADY.test(c)))));
  const vegan = want === 'vegan', ok = claims(p, vegan ? /(?:^|:)vegan$/ : /(?:^|:)(?:vegan|vegetarian)$/), odd = want !== 'none' && !ok && (!can || (vegan ? diet : [FISH, SHELL, MOLL, MEAT]).some(re => re.test(t)));
  return { avoids: open, diet: odd ? want : 'none', language: !can };
}
return { doubt, readable };
})();
