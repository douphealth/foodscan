/* The kinds of food of #/best: what each is called in six languages, in which part of the shop it stands, what else people call it. Names, not sentences: they stay with their screen, so the
 * language file of the first screen does not grow. Order = the order on the screen. \u00AD is a place where a long word may break. Keys are the file names in assets/choices-r…/<country>/. */
export const SIX = ['en', 'el', 'fr', 'de', 'es', 'it'];
/* key: [names in the order of SIX with | between them, other words for the search box] */
export const AISLES = [
  ['basics', {
    bread: ['Bread|Ψωμί|Pain|Brot|Pan|Pane', 'toast bun sandwich τοστ'],
    milk: ['Milk|Γάλα|Lait|Milch|Leche|Latte', ''],
    yogurt: ['Yogurt|Γιαούρτι|Yaourt|Joghurt|Yogur|Yogurt', 'yoghurt skyr quark kefir στραγγιστό κεφίρ'],
    cereal: ['Cereal|Δημη\u00ADτριακά|Céréales|Müsli, Flocken|Cereales|Cereali', 'oats muesli granola porridge corn flakes βρώμη μούσλι avoine hafer avena'],
    cheese: ['Cheese|Τυρί|Fromage|Käse|Queso|Formaggio', 'gouda cheddar mozzarella κασέρι γραβιέρα'],
    pasta: ['Pasta|Μακα\u00ADρόνια|Pâtes|Nudeln|Pasta|Pasta', 'spaghetti penne ζυμαρικά κριθαράκι σπαγγέτι'],
    biscuit: ['Biscuits|Μπισκότα|Biscuits|Kekse|Galletas|Biscotti', 'cookies crackers sweet wafer γκοφρέτα κουλουράκια'],
    juice: ['Juice|Χυμός|Jus|Saft|Zumo|Succo', 'orange nectar smoothie πορτοκάλι νέκταρ'],
    soda: ['Soft drinks|Αναψυ\u00ADκτικά|Sodas, thé glacé|Limo, Eistee|Refrescos|Bibite', 'cola lemonade ice tea energy soda λεμονάδα τσάι παγωμένο']
  }],
  ['fridge', {
    'white-cheese': ['Feta, white cheese|Φέτα, λευκό τυρί|Feta|Feta, Salzlaken\u00ADkäse|Feta, queso blanco|Feta', 'φέτα brine'],
    'fresh-cheese': ['Fresh cheese|Φρέσκο τυρί|Fromage frais|Frischkäse, körnig|Queso fresco|Formaggio fresco', 'cottage ricotta ανθότυρο μυζήθρα κατίκι'],
    'cream-cheese': ['Cream cheese|Τυρί κρέμα|Fromage à tartiner|Frischkäse|Queso crema|Formaggio spalmabile', 'spread philadelphia'],
    'spread-fat': ['Butter, margarine|Βούτυρο, μαργαρίνη|Beurre, margarine|Butter, Margarine|Mante\u00ADquilla, margarina|Burro, margarina', ''],
    creamer: ['Coffee creamer|Κρέμα για τον καφέ|Crème pour café|Kaffeesahne|Crema para café|Panna per il caffè', ''],
    cream: ['Cream|Κρέμα γάλακτος|Crème|Sahne|Nata|Panna', ''],
    'cold-cut': ['Ham, cold cuts|Ζαμπόν, αλλαντικά|Jambon, charcuterie|Schinken, Aufschnitt|Jamón, fiambres|Prosciutto, affettati', 'turkey γαλοπούλα'],
    sausage: ['Sausages, bacon|Λουκάνικα, μπέικον|Saucisses, lardons|Wurst, Speck|Salchichas, beicon|Salsicce, pancetta', 'salami σαλάμι'],
    dessert: ['Desserts|Επιδόρπια|Desserts|Pudding, Desserts|Postres|Dessert', 'pudding custard κρέμα ρυζόγαλο'],
    'plant-drink': ['Plant drinks|Φυτικά ροφήματα|Boissons végétales|Pflanzen\u00ADdrinks|Bebidas vegetales|Bevande vegetali', 'oat almond soy milk γάλα βρώμης αμυγδάλου σόγιας'],
    'meat-substitute': ['Instead of meat|Αντί για κρέας|Au lieu de la viande|Fleisch\u00ADersatz|En vez de carne|Al posto della carne', 'tofu vegan burger seitan τόφου'],
    'cheese-substitute': ['Vegan cheese|Φυτικό τυρί|Fromage végétal|Käse\u00ADersatz|Queso vegano|Formaggio vegetale', ''],
    'filled-pasta': ['Filled pasta|Γεμιστά ζυμαρικά|Pâtes farcies|Gefüllte Nudeln|Pasta rellena|Pasta ripiena', 'ravioli tortellini'],
    gnocchi: ['Gnocchi|Νιόκι|Gnocchis|Gnocchi|Ñoquis|Gnocchi', ''],
    salad: ['Ready salads|Έτοιμες σαλάτες|Salades prêtes|Fertige Salate|Ensaladas listas|Insalate pronte', ''],
    'smoked-fish': ['Smoked fish|Καπνιστό ψάρι|Poisson fumé|Räucherfisch|Pescado ahumado|Pesce affumicato', 'salmon σολομός'],
    'fish-spread': ['Fish spreads|Αλείμματα ψαριού|Tartinades de poisson|Fisch\u00ADaufstrich|Untables de pescado|Creme di pesce', 'taramosalata ταραμοσαλάτα'],
    'raw-meat': ['Mince, burgers|Κιμάς, μπιφτέκια|Viande hachée|Hackfleisch|Carne picada|Carne macinata', 'beef steak']
  }],
  ['bakery', {
    rusk: ['Rusks|Φρυγανιές, παξιμάδια|Biscottes|Zwieback|Pan tostado|Fette biscottate', ''],
    cracker: ['Crackers|Κράκερ|Crackers|Cracker, Knäcke\u00ADbrot|Crackers|Cracker', 'crispbread'],
    wrap: ['Wraps, pita|Πίτες, τορτίγιες|Wraps, pitas|Wraps, Pita|Tortillas, pita|Piadine, pita', 'flatbread'],
    'rice-cake': ['Rice cakes|Ρυζο\u00ADγκοφρέτες|Galettes de riz|Reiswaffeln|Tortitas de arroz|Gallette di riso', 'corn cakes'],
    breadstick: ['Breadsticks|Κριτσίνια|Gressins|Grissini|Palitos de pan|Grissini', ''],
    croissant: ['Croissants|Κρουασάν|Croissants|Croissants|Cruasanes|Cornetti', 'brioche'],
    jam: ['Jam|Μαρμελάδα|Confiture|Marmelade|Mermelada|Marmellata', ''],
    honey: ['Honey|Μέλι|Miel|Honig|Miel|Miele', ''],
    'nut-butter': ['Peanut butter, tahini|Φιστικο\u00ADβούτυρο, ταχίνι|Beurre de cacahuète|Nussmus|Crema de cacahuete|Burro di arachidi', 'almond'],
    'choc-spread': ['Chocolate spread|Πραλίνα|Pâte à tartiner|Schoko\u00ADcreme|Crema de cacao|Crema al cacao', 'nutella μερέντα hazelnut']
  }],
  ['snacks', {
    bar: ['Bars|Μπάρες|Barres|Riegel|Barritas|Barrette', 'protein cereal bar πρωτεΐνης'],
    crisps: ['Crisps, popcorn|Πατατάκια, ποπ κορν|Chips, popcorn|Chips, Popcorn|Patatas fritas, palomitas|Patatine, popcorn', 'chips nachos γαριδάκια'],
    nuts: ['Nuts|Ξηροί καρποί|Noix, amandes|Nüsse|Frutos secos|Frutta secca', 'almonds peanuts αμύγδαλα φιστίκια'],
    chocolate: ['Chocolate|Σοκολάτα|Chocolat|Schokolade|Chocolate|Cioccolato', ''],
    'dried-fruit': ['Dried fruit|Αποξη\u00ADραμένα φρούτα|Fruits secs|Trocken\u00ADfrüchte|Fruta desecada|Frutta essiccata', 'raisins prunes σταφίδες δαμάσκηνα'],
    cake: ['Cakes|Κέικ, τσουρέκια|Gâteaux|Kuchen|Bizcochos|Torte, merendine', 'muffin brownie'],
    'ice-cream': ['Ice cream|Παγωτό|Glaces|Eis|Helados|Gelato', 'sorbet'],
    sweets: ['Sweets|Καραμέλες, ζελεδάκια|Bonbons|Bonbons, Gummi|Caramelos, gominolas|Caramelle', 'candy gummy'],
    halva: ['Halva|Χαλβάς|Halva|Halva|Halva|Halva', ''],
    doughnut: ['Doughnuts|Ντόνατς|Donuts|Donuts|Dónuts|Ciambelle', ''],
    cheesecake: ['Cheesecake|Τσιζκέικ|Cheesecake|Käsekuchen|Tarta de queso|Cheesecake', ''],
    'chewing-gum': ['Chewing gum|Τσίχλες|Chewing-gum|Kaugummi|Chicles|Gomme da masticare', '']
  }],
  ['cupboard', {
    oil: ['Oil|Λάδι|Huile|Öl|Aceite|Olio', 'olive sunflower ελαιόλαδο ηλιέλαιο'],
    rice: ['Rice|Ρύζι|Riz|Reis|Arroz|Riso', ''],
    pulses: ['Beans, lentils|Όσπρια|Légumes secs|Bohnen, Linsen|Legumbres|Legumi', 'chickpeas φακές ρεβίθια φασόλια'],
    'tinned-fish': ['Tinned fish|Τόνος, σαρδέλες|Poisson en boîte|Fisch\u00ADkonserven|Pescado en lata|Pesce in scatola', 'tuna sardines κονσέρβα'],
    'tomato-base': ['Tinned tomatoes|Ντομάτα τριμμένη|Tomates en boîte|Tomaten, Passata|Tomate triturado|Passata, pelati', 'passata πελτές'],
    'pasta-sauce': ['Pasta sauce|Σάλτσα για μακαρόνια|Sauce pour pâtes|Nudel\u00ADsoße|Salsa para pasta|Sugo per pasta', 'pesto πέστο'],
    flour: ['Flour|Αλεύρι|Farine|Mehl|Harina|Farina', 'semolina σιμιγδάλι'],
    soup: ['Soup|Σούπα|Soupe|Suppe|Sopa|Zuppa', ''],
    noodles: ['Instant noodles|Νουντλς|Nouilles instantanées|Instant\u00ADnudeln|Fideos instantáneos|Noodles istantanei', 'ramen'],
    ketchup: ['Ketchup|Κέτσαπ|Ketchup|Ketchup|Kétchup|Ketchup', ''],
    mayonnaise: ['Mayonnaise|Μαγιονέζα|Mayonnaise|Mayonnaise|Mayonesa|Maionese', ''],
    mustard: ['Mustard|Μουστάρδα|Moutarde|Senf|Mostaza|Senape', ''],
    sauce: ['Other sauces|Άλλες σάλτσες|Autres sauces|Andere Soßen|Otras salsas|Altre salse', 'dip dressing bbq hummus χούμους'],
    syrup: ['Syrup|Σιρόπι|Sirop|Sirup|Sirope|Sciroppo', 'agave maple'],
    'stuffed-leaves': ['Stuffed vine leaves|Ντολμάδες|Feuilles de vigne|Wein\u00ADblätter|Hojas de parra|Foglie di vite', 'dolmades']
  }],
  ['frozen', {
    pizza: ['Pizza|Πίτσα|Pizza|Pizza|Pizza|Pizza', ''],
    'ready-meal': ['Ready meals|Έτοιμα φαγητά|Plats préparés|Fertig\u00ADgerichte|Platos preparados|Piatti pronti', 'lasagne μουσακάς παστίτσιο'],
    veg: ['Vegetables, tins or frozen|Λαχανικά, κονσέρβα ή κατεψυγ\u00ADμένα|Légumes en boîte, surgelés|Gemüse, Dose oder TK|Verduras, lata o congeladas|Verdure, lattina o surgelate', 'corn peas αρακάς καλαμπόκι'],
    fruit: ['Fruit, tins or frozen|Φρούτα, κονσέρβα ή κατεψυγ\u00ADμένα|Fruits en boîte, surgelés|Obst, Dose oder TK|Fruta, lata o congelada|Frutta, lattina o surgelata', 'berries peach'],
    fries: ['Chips, fries|Πατάτες για τηγάνι ή φούρνο|Frites|Pommes|Patatas para freír|Patate fritte', 'potatoes'],
    dumplings: ['Dumplings|Ντάμ\u00ADπλινγκς|Raviolis asiatiques|Teigtaschen|Gyozas|Ravioli asiatici', 'gyoza']
  }],
  ['drinks', {
    water: ['Water|Νερό|Eau|Wasser|Agua|Acqua', 'mineral sparkling μεταλλικό ανθρακούχο'],
    coffee: ['Coffee drinks|Καφέδες|Cafés|Kaffee|Cafés|Caffè', 'cappuccino latte'],
    tea: ['Tea|Τσάι|Thé|Tee|Té|Tè', 'herbal'],
    'choc-drink': ['Chocolate drinks|Σοκολα\u00ADτούχα|Boissons au chocolat|Kakao\u00ADgetränke|Bebidas de cacao|Bevande al cacao', 'cocoa milkshake κακάο'],
    'tomato-juice': ['Vegetable juice|Χυμός ντομάτας|Jus de légumes|Gemüsesaft|Zumo de verduras|Succo di verdure', 'tomato carrot']
  }]
];
export const KINDS = AISLES.flatMap(([aisle, l]) => Object.entries(l).map(([key, [names, more]]) => ({ key, aisle, names: names.split('|'), more })));
const BY = new Map(KINDS.map(k => [k.key, k]));
export const kindBy = key => BY.get(key) || null;
/** The name on the screen; soft: with the places where a long word may break. */
export const kindName = (key, lang = 'en', soft = false) => { const n = BY.get(key)?.names[Math.max(0, SIX.indexOf(lang))] || ''; return soft ? n : n.replace(/\u00AD/g, ''); };
const fold = v => String(v || '').normalize('NFKD').replace(/[\u0300-\u036f\u00AD]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
/** Which kinds fit what was typed: the start of any word of the name, in the own language or else in any of the six; then the other words people use. */
export function findKinds(q, lang = 'en') {
  const want = fold(q); if (!want) return KINDS; const words = s => fold(s).split(/[^\p{L}\p{N}]+/u), hit = s => { const w = words(s); return want.includes(' ') ? fold(s).includes(want) : w.some(x => x.startsWith(want)); };
  const own = KINDS.filter(k => hit(kindName(k.key, lang))), other = own.length ? [] : KINDS.filter(k => k.names.some(hit)); return [...new Set([...own, ...other, ...KINDS.filter(k => hit(k.more))])];
}
/* Many different foods under one name: said on the screen. */
export const LOOSE = new Set(['sauce', 'dessert', 'ready-meal', 'salad', 'sausage', 'veg', 'fruit', 'cake', 'sweets', 'soda', 'meat-substitute', 'chocolate', 'crisps', 'soup', 'cold-cut']);
/* Dry against ready to eat is no comparison (200 g of cooked lentils are 70 g of dry ones). Above this many kcal in 100 g the food is the dry form or a powder. */
export const FORMS = { pulses: [225, 'cook'], pasta: [225, 'cook'], rice: [225, 'cook'], noodles: [250, 'cook'], soup: [150, 'powder'], coffee: [100, 'powder'], tea: [100, 'powder'], 'choc-drink': [150, 'powder'], milk: [120, 'powder'], 'plant-drink': [150, 'powder'], soda: [120, 'powder'], juice: [120, 'powder'] };
export const formOf = (key, kcal) => { const f = FORMS[key]; return !f || !Number.isFinite(kcal) ? '' : kcal > f[0] ? 'dry' : 'wet'; };
