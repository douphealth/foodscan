/* Kinds of food where "the same kind" says too little. In the check by hand (audit/data.md, section 5) the wrong better choices were mostly here: cherry drops for wafers, a sugar-free
 * candy bar for dark chocolate, a pie for honey biscuits, sprouts for sweetcorn. In these kinds a food is offered only when its type and its form are both known and the same; it is
 * then called similar, not better. Otherwise there is no comparison. Pure functions; the words are looked for in the name and the categories of the record. */
const fold = v => ' ' + String(v || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}%]+/gu, ' ').trim() + ' ';
const text = p => fold([p?.name, ...(p?.categories || [])].join(' '));
/* each axis: what it can be. `must`: both foods have to say it; the others only may not contradict each other */
const COCOA = { dark: / dark | noir | bitter|zartbitter|edelbitter| fondente | negro | υγειασ | μαυρη |[78]\d %|[789]\d%| extra dark /, milk: / milk | lait | vollmilch|alpenmilch| latte | con leche | γαλακτοσ /, white: / white | blanc | weisse? | bianco | blanco | λευκη /, ruby: / ruby / };
const INSIDE = { nuts: / nuts? |hazelnut|almond|noisette|nuss|nocciol|avellana|almendra|amande|φουντουκ|αμυγδαλ|pistach|φυστικ|peanut|marzipan|praline/, biscuit: /wafer|biscuit|cookie|gaufrette|waffel|barquillo|γκοφρετ|μπισκοτ|cereal|crisp|puffed/, caramel: /caramel|karamell|toffee|καραμελ|nougat|nugat/, coconut: /coconut|kokos|cocco|καρυδα/, fruit: /raisin|orange|cherr|berr|fruit|πορτοκαλ|φραουλ/, cream: /filled|cream|creme|γεμιστ|yogurt|γιαουρτ/ };
const FORM = {
  chocolate: { bar: /chocolate bars|tablet|tafel|tableta|tavolett|chocolates? (?:noir|negro)|(?:dark|milk|white) chocolates?( bar)?| σοκολατα (?:υγειασ|γαλακτοσ)/, box: /pralines|bonbons de chocolat|truffle|boxes|assort/, coated: /coated|dragees|eggs|αυγ/ },
  sweets: { jelly: /gummi|gummy|jelly|jellies|gomme|gominol|ζελε|bears|fruchtgummi/, hard: /hard candies|hard cand|drops|lollipop|lolly|lutscher|pastill|σκληρ/, chew: /toffee|chew|caramels|kaubonbon|μαλακ/, liquorice: /licorice|liquorice|lakritz|regliss|liquirizi/, mallow: /marshmallow|guimauve/, wafer: /wafer|γκοφρετ|waffel/, nougat: /nougat|turron|torrone|μαντολατ|παστελ/ },
  cake: { muffin: /muffin/, brownie: /brownie/, roll: / rolls? |roulad/, syrup: /baklava|μπακλαβ|μελομακαρον|κουραμπι|σιροπ|κανταιφ/, pie: / pies? | tarts? |tarte|bougats|μπουγατσ|strudel/, brioche: /brioche|τσουρεκ|panettone|pandoro/, pancake: /pancake|waffle|crepe/, madeleine: /madeleine/, loaf: /sponge|loaf|marble|pound cake|κεικ|gateau|kuchen/ },
  veg: { corn: /sweetcorn|sweet corn|\bcorn |mais |maiz|καλαμποκ/, pea: / peas |petits pois|erbsen|piselli|guisantes|αρακα|μπιζελ/, bean: /bean|haricot|bohnen|fagiol|judia|φασολ/, spinach: /spinach|epinard|spinat|spinaci|espinaca|σπανακ/, mushroom: /mushroom|champignon|pilz|funghi|setas|μανιταρ/, tomato: /tomat|ντοματ/, broccoli: /broccol|brokkol|μπροκολ/, sprout: /sprout|rosenkohl|λαχανακ/, carrot: /carrot|karott|carote|zanahoria|καροτ/, artichoke: /artichoke|artichaut|artischock|αγκιναρ/, okra: /okra|μπαμι/, beet: /beet|rote bete|παντζαρ/, olive: /olive|ελιεσ/, pickle: /pickl|cornichon|gherkin|gurken|τουρσι/, asparagus: /asparag|sparrag|spargel/, mixed: /mixed veg|macedoine|gemusemisch|αναμικτ/ },
  'nut-butter': { peanut: /peanut|cacahuet|erdnuss|arachid|cacahuete|φ[υι]στικοβουτυρ/, almond: /almond|amande|mandel|mandorl|almendra|αμυγδαλ/, hazelnut: /hazelnut|noisette|haselnuss|nocciol|avellana|φουντουκ/, sesame: /tahin|sesam|ταχιν/, cashew: /cashew|cajou/ },
  'choc-spread': { cocoa: /cocoa|cacao|kakao|chocol|schoko|cioccol|κακαο|σοκολατ|πραλιν|nutella|merenda/ }
};
export const WEAK = new Set([...Object.keys(FORM), 'croissant']);
const said = (t, axis) => Object.keys(axis).filter(k => axis[k].test(t)), same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
/** Looser, for chocolate only and only when no food passes alike: the same sort of chocolate with the same things in it, though a record does not say whether it is a bar. */
export function near(base, cand, group) { if (group !== 'chocolate') return false; const sort = p => said(fold(p.name), COCOA), s = sort(base), t = sort(cand), kinds = p => said(fold((p.categories || []).join(' ')), COCOA), x = s.length ? s : kinds(base), y = t.length ? t : kinds(cand); return x.length > 0 && same(x, y) && same(said(fold(base.name), INSIDE), said(fold(cand.name), INSIDE)) && !/date|bite|coated|κουβερτουρ/.test(fold(cand.name)); }
/** true: this food may stand beside that one as something similar. Asked only for the kinds in WEAK. */
export function alike(base, cand, group) {
  const a = text(base), b = text(cand); if (group === 'croissant') return same(said(a, { filled: /filled|chocol|cream|jam|γεμιστ|σοκολατ|cioccol|creme|cocoa/ }), said(b, { filled: /filled|chocol|cream|jam|γεμιστ|σοκολατ|cioccol|creme|cocoa/ }));
  const form = FORM[group]; if (!form) return true;
  const x = said(a, form), y = said(b, form); if (!x.length || !y.length) return false;
  if (group === 'choc-spread') { const n = said(fold(cand.name), { only: / 100% |pure|puree/ }); return !n.length; }
  if (group === 'chocolate') { const s = said(fold(base.name + ' ' + (base.categories || []).filter(c => /(?:dark|milk|white|ruby)-chocolate/.test(c)).join(' ')), COCOA), t = said(fold(cand.name + ' ' + (cand.categories || []).filter(c => /(?:dark|milk|white|ruby)-chocolate/.test(c)).join(' ')), COCOA); return s.length > 0 && same(s, t) && same(said(a, INSIDE), said(b, INSIDE)) && same(x, y); }
  return same(x, y);
}
