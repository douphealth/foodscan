/* Foods without a barcode. Numbers per 100 g: USDA FoodData Central, SR Legacy (public domain), read 23 Dec 2026; the last number before the list is the
 * record's id: https://fdc.nal.usda.gov/food-details/<id>/nutrients. Salt = sodium x 2.5. null = the record does not report it. Built by nt/foods-gen.mjs.
 * Usual amounts: 80 g is one portion of fruit or vegetables (WHO: 400 g a day, five portions); other amounts are ordinary household ones, shown as such. */
const R = [
["apple","Μήλο","Apple",150,"1 μέτριο","1 medium","p","μηλα",171688,[52,0.26,13.8,10.4,0.17,0.028,0.003,2.4]],
["orange","Πορτοκάλι","Orange",140,"1 μέτριο","1 medium","p","πορτοκαλια",169097,[47,0.94,11.8,9.35,0.12,0.015,0,2.4]],
["banana","Μπανάνα","Banana",120,"1 μέτρια","1 medium","p","μπανανες",173944,[89,1.09,22.8,12.2,0.33,0.112,0.003,2.6]],
["pear","Αχλάδι","Pear",160,"1 μέτριο","1 medium","p","αχλαδια",169118,[57,0.36,15.2,9.75,0.14,0.022,0.003,3.1]],
["grapes","Σταφύλι","Grapes",80,"1 χούφτα","1 handful","p","σταφυλια",174683,[69,0.72,18.1,15.5,0.16,0.054,0.005,0.9]],
["strawberry","Φράουλες","Strawberries",80,"7 φράουλες","7 strawberries","p","φραουλα",167762,[32,0.67,7.68,4.89,0.3,0.015,0.003,2]],
["watermelon","Καρπούζι","Watermelon",200,"1 φέτα","1 slice","p","",167765,[30,0.61,7.55,6.2,0.15,0.016,0.003,0.4]],
["peach","Ροδάκινο","Peach",150,"1 μέτριο","1 medium","p","ροδακινα",169928,[39,0.91,9.54,8.39,0.25,0.019,0,1.5]],
["kiwi","Ακτινίδιο","Kiwi",75,"1 ακτινίδιο","1 kiwi","p","ακτινιδια",168153,[61,1.14,14.7,8.99,0.52,0.029,0.008,3]],
["cherry","Κεράσια","Cherries",80,"14 κεράσια","14 cherries","p","",171719,[63,1.06,16,12.8,0.2,0.038,0,2.1]],
["melon","Πεπόνι","Melon",160,"1 φέτα","1 slice","p","",169092,[34,0.84,8.16,7.86,0.19,0.051,0.04,0.9]],
["fig","Σύκα","Figs",100,"2 σύκα","2 figs","p","συκο",173021,[74,0.75,19.2,16.3,0.3,0.06,0.003,2.9]],
["mandarin","Μανταρίνι","Mandarin",90,"1 μανταρίνι","1 mandarin","p","μανταρινια",169105,[53,0.81,13.3,10.6,0.31,0.039,0.005,1.8]],
["lemon","Λεμόνι","Lemon",50,"1 λεμόνι","1 lemon","p","λεμονια",167746,[29,1.1,9.32,2.5,0.3,0.039,0.005,2.8]],
["avocado","Αβοκάντο","Avocado",80,"μισό","half","p","",171705,[160,2,8.53,0.66,14.7,2.13,0.018,6.7]],
["tomato","Ντομάτα","Tomato",120,"1 μέτρια","1 medium","p","ντοματες τοματα",170457,[18,0.88,3.89,2.63,0.2,0.028,0.013,1.2]],
["cucumber","Αγγούρι","Cucumber",100,"μισό μικρό","half a small one","p","αγγουρια",168409,[15,0.65,3.63,1.67,0.11,0.037,0.005,0.5]],
["carrot","Καρότο","Carrot",80,"1 μέτριο","1 medium","p","καροτα",170393,[41,0.93,9.58,4.74,0.24,0.032,0.173,2.8]],
["pepper","Πιπεριά","Pepper",120,"1 μέτρια","1 medium","p","πιπεριες",170108,[26,0.99,6.03,4.2,0.3,0.059,0.01,2.1]],
["lettuce","Μαρούλι","Lettuce",80,"1 μπολ","1 bowl","p","σαλατα",169247,[17,1.23,3.29,1.19,0.3,0.039,0.02,2.1]],
["spinach","Σπανάκι","Spinach",80,"4 κουταλιές μαγειρεμένο","4 tablespoons cooked","p","",168462,[23,2.86,3.63,0.42,0.39,0.063,0.198,2.2]],
["broccoli","Μπρόκολο","Broccoli",80,"2 κλαδάκια","2 spears","p","",170379,[34,2.82,6.64,1.7,0.37,0.114,0.083,2.6]],
["cauliflower","Κουνουπίδι","Cauliflower",80,"8 μπουκετάκια","8 florets","p","",169986,[25,1.92,4.97,1.91,0.28,0.13,0.075,2]],
["cabbage","Λάχανο","Cabbage",80,"1 μπολ","1 bowl","p","",169975,[25,1.28,5.8,3.2,0.1,0.034,0.045,2.5]],
["onion","Κρεμμύδι","Onion",80,"1 μέτριο","1 medium","p","κρεμμυδια",170000,[40,1.1,9.34,4.24,0.1,0.042,0.01,1.7]],
["courgette","Κολοκυθάκι","Courgette",100,"1 μικρό","1 small","p","κολοκυθακια zucchini",169291,[17,1.21,3.11,2.5,0.32,0.084,0.02,1]],
["aubergine","Μελιτζάνα","Aubergine",150,"μισή","half","p","μελιτζανες eggplant",169228,[25,0.98,5.88,3.53,0.18,0.034,0.005,3]],
["okra","Μπάμιες","Okra",100,"1 φλιτζάνι","1 cup","p","μπαμια",169260,[33,1.93,7.45,1.48,0.19,0.026,0.018,3.2]],
["greenbeans","Φασολάκια","Green beans",100,"1 φλιτζάνι","1 cup","p","",169961,[31,1.83,6.97,3.26,0.22,0.05,0.015,2.7]],
["peas","Αρακάς","Peas",80,"3 κουταλιές","3 tablespoons","p","μπιζελια",170017,[78,5.15,14.3,4.4,0.27,0.049,0.18,4.5]],
["beetroot","Παντζάρι βραστό","Beetroot, boiled",80,"1 μικρό","1 small","p","παντζαρια",169146,[44,1.68,9.96,7.96,0.18,0.028,0.193,2]],
["mushroom","Μανιτάρια","Mushrooms",80,"4 μανιτάρια","4 mushrooms","p","μανιταρι",169251,[22,3.09,3.26,1.98,0.34,0.05,0.013,1]],
["potato","Πατάτα βραστή","Potato, boiled",150,"1 μέτρια","1 medium","","πατατες",170440,[86,1.71,20,0.89,0.1,0.026,0.013,1.8]],
["sweetpotato","Γλυκοπατάτα ψητή","Sweet potato, baked",130,"1 μέτρια","1 medium","p","γλυκοπατατες",168483,[90,2.01,20.7,6.48,0.15,0.052,0.09,3.3]],
["lentils","Φακές μαγειρεμένες","Lentils, cooked",200,"1 πιάτο","1 plate","pP","φακη οσπρια",172421,[116,9.02,20.1,1.8,0.38,0.053,0.005,7.9]],
["chickpeas","Ρεβίθια μαγειρεμένα","Chickpeas, cooked",200,"1 πιάτο","1 plate","pP","ρεβιθι οσπρια",173757,[164,8.86,27.4,4.8,2.59,0.269,0.018,7.6]],
["beans","Φασόλια μαγειρεμένα","White beans, cooked",200,"1 πιάτο","1 plate","pP","φασολαδα γιγαντες οσπρια",175203,[139,9.73,25.1,0.34,0.35,0.091,0.015,6.3]],
["favabeans","Κουκιά μαγειρεμένα","Broad beans, cooked",200,"1 πιάτο","1 plate","pP","οσπρια",173753,[110,7.6,19.6,1.82,0.4,0.066,0.013,5.4]],
["rice","Ρύζι βραστό","White rice, cooked",160,"1 φλιτζάνι","1 cup","","",168930,[130,2.38,28.6,null,0.21,0.057,0,null]],
["brownrice","Ρύζι καστανό βραστό","Brown rice, cooked",160,"1 φλιτζάνι","1 cup","G","ολικης",169704,[123,2.74,25.6,0.24,0.97,0.26,0.01,1.6]],
["pasta","Μακαρόνια βρασμένα","Pasta, cooked",180,"1 πιάτο","1 plate","","ζυμαρικα σπαγγετι",168928,[158,5.8,30.9,0.56,0.93,0.176,0.003,1.8]],
["wholepasta","Μακαρόνια ολικής βρασμένα","Whole wheat pasta, cooked",180,"1 πιάτο","1 plate","G","ζυμαρικα",168910,[149,5.99,30.1,0.75,1.71,0.243,0.01,3.9]],
["bulgur","Πλιγούρι βρασμένο","Bulgur, cooked",160,"1 φλιτζάνι","1 cup","G","",170287,[83,3.08,18.6,0.1,0.24,0.042,0.013,4.5]],
["oats","Βρώμη","Oats",40,"1 μικρό μπολ","1 small bowl","G","νιφαδες",173904,[379,13.2,67.7,0.99,6.52,1.11,0.015,10.1]],
["wholebread","Ψωμί ολικής","Wholemeal bread",35,"1 φέτα","1 slice","G","",172688,[252,12.4,42.7,4.34,3.5,0.722,1.138,6]],
["bread","Ψωμί άσπρο","White bread",35,"1 φέτα","1 slice","","",174924,[266,8.85,49.4,5.67,3.33,0.698,1.225,2.7]],
["egg","Αυγό βραστό","Egg, boiled",50,"1 αυγό","1 egg","","αυγα",173424,[155,12.6,1.12,1.12,10.6,3.27,0.31,0]],
["chicken","Κοτόπουλο ψητό (στήθος)","Chicken breast, roast",120,"1 μερίδα","1 portion","","κοτα",171477,[165,31,0,0,3.57,1.01,0.185,0]],
["beef","Μοσχαρίσιο μπιφτέκι (10% λιπαρά)","Beef patty (10% fat)",100,"1 μπιφτέκι","1 patty","","κιμας μοσχαρι κρεας",174031,[217,26.1,0,0,11.8,4.63,0.17,0]],
["pork","Χοιρινό φιλέτο ψητό","Pork fillet, roast",120,"1 μερίδα","1 portion","","κρεας",168250,[143,26.2,0,0,3.51,1.2,0.143,0]],
["salmon","Σολομός ψητός","Salmon, baked",140,"1 φιλέτο","1 fillet","F","ψαρι",175168,[206,22.1,0,0,12.4,2.4,0.153,0]],
["seabass","Λαβράκι ψητό","Sea bass, baked",140,"1 φιλέτο","1 fillet","F","ψαρι τσιπουρα",173694,[124,23.6,0,null,2.56,0.655,0.218,0]],
["cod","Μπακαλιάρος ψητός","Cod, baked",140,"1 φιλέτο","1 fillet","F","ψαρι",171956,[105,22.8,0,0,0.86,0.168,0.195,0]],
["sardine","Σαρδέλες (κονσέρβα)","Sardines, canned",90,"1 κονσέρβα","1 can","F","ψαρι σαρδελα",175139,[208,24.6,0,0,11.4,1.53,0.768,0]],
["anchovy","Γαύρος (ωμός)","Anchovy, raw",140,"1 μερίδα","1 portion","F","ψαρι",174182,[131,20.4,0,0,4.84,1.28,0.26,0]],
["shrimp","Γαρίδες βραστές","Prawns, cooked",100,"1 μερίδα","1 portion","","shrimp",175180,[99,24,0.2,null,0.28,0.056,0.278,null]],
["walnuts","Καρύδια","Walnuts",30,"1 μικρή χούφτα","1 small handful","N","ξηροι καρποι",170187,[654,15.2,13.7,2.61,65.2,6.13,0.005,6.7]],
["almonds","Αμύγδαλα","Almonds",30,"1 μικρή χούφτα","1 small handful","N","ξηροι καρποι",170567,[579,21.2,21.6,4.35,49.9,3.8,0.003,12.5]],
["yogurt","Στραγγιστό γιαούρτι 2%","Greek yogurt, 2% fat",200,"1 κεσεδάκι","1 pot","","γιαουρτι",170903,[73,9.95,3.94,3.56,1.92,1.23,0.085,0]],
["milk","Γάλα 1% λιπαρά","Milk, 1% fat",250,"1 ποτήρι","1 glass","ml","",170872,[42,3.37,4.99,5.2,0.97,0.633,0.11,0]],
["feta","Φέτα","Feta",30,"1 κομμάτι σαν σπιρτόκουτο","1 matchbox-size piece","","τυρι",173420,[265,14.2,3.88,0,21.5,13.3,2.85,0]],
["olives","Ελιές","Olives",30,"8 ελιές","8 olives","","ελια",169094,[116,0.84,6.04,0,10.9,2.28,1.838,1.6]],
["oliveoil","Ελαιόλαδο","Olive oil",10,"1 κουταλιά της σούπας","1 tablespoon","","λαδι",171413,[884,0,0,0,100,13.8,0.005,0]],
["honey","Μέλι","Honey",15,"1 κουταλιά της σούπας","1 tablespoon","f","",169640,[304,0.3,82.4,82.1,0,0,0.01,0.2]]
];
const K = ['kcal', 'protein', 'carbohydrates', 'sugars', 'fat', 'saturatedFat', 'salt', 'fiber'];
export const FOODS = R.map(([id, el, en, amount, lel, len, fl, words, fdc, n]) => ({ id, el, en, amount, lel, len, words, fdc, n: Object.fromEntries(K.map((k, i) => [k, n[i]])), plant: fl.includes('p'), unit: fl.includes('ml') ? 'ml' : 'g', free: fl.includes('f'), group: fl.includes('P') ? 'pulse' : fl.includes('F') ? 'fish' : fl.includes('N') ? 'nuts' : fl.includes('G') ? 'grain' : '' }));
const BY = new Map(FOODS.map(f => [f.id, f]));
export const foodOf = id => BY.get(id) || null;
export const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ').trim();
/* 112.0.3: what the name in the visitor's language (fs-words) does not say itself: the other number of the word, other spellings, the family. French, German, Spanish, Italian, without accents. */
const MORE = { apple: 'pommes apfel manzanas mele', orange: 'orangen naranjas arance', banana: 'bananes bananen platanos bananas', pear: 'poires birnen peras pere', grapes: 'raisins trauben', strawberry: 'fraise erdbeere fresa fragola', watermelon: 'pasteques wassermelonen sandias angurie cocomero', peach: 'peches pfirsiche melocotones pesche', cherry: 'cerise kirsche cereza ciliegia', melon: 'melonen melones meloni', fig: 'figue feige higo fico', mandarin: 'mandarinen mandarinas mandarini', lemon: 'citrons zitronen limones limoni', avocado: 'avocats avocados aguacates', tomato: 'tomates tomaten pomodori', cucumber: 'concombres gurken pepinos cetrioli', carrot: 'carottes karotten mohre mohren zanahorias carote', pepper: 'poivrons pimientos peperoni', lettuce: 'salade salat ensalada insalata', spinach: 'epinard espinaca', cauliflower: 'chou', cabbage: 'weisskohl kohl col cavolo', onion: 'oignons zwiebeln cebollas cipolle', courgette: 'calabacines zucchine', aubergine: 'auberginen berenjenas melanzane', greenbeans: 'haricot bohnen judias fagiolino', peas: 'erbse guisante pisello', beetroot: 'betteraves remolachas barbabietole', mushroom: 'pilze champinon setas fungo', potato: 'pommes kartoffeln patatas patate', sweetpotato: 'susskartoffel susskartoffeln boniatos batata', lentils: 'lentille linse lenteja lenticchia', chickpeas: 'kichererbse garbanzo', beans: 'haricot bohnen judias alubia fagiolo', favabeans: 'feve saubohnen haba', rice: 'reis', brownrice: 'reis vollkornreis', pasta: 'spaghetti macarrones nouilles', wholepasta: 'nudeln spaghetti macarrones', oats: 'avoine hafer avena', wholebread: 'brot', bread: 'brot weissbrot', egg: 'oeuf oeufs eier huevos uova', chicken: 'poulet hahnchen huhn pollo', beef: 'boeuf rind rindfleisch ternera manzo viande fleisch carne', pork: 'schwein schweinefleisch viande fleisch carne', salmon: 'poisson fisch pescado pesce', seabass: 'poisson fisch pescado pesce', cod: 'dorsch poisson fisch pescado pesce', sardine: 'sardina poisson fisch pescado pesce', anchovy: 'alici boquerones sardellen poisson fisch pescado pesce', shrimp: 'crevette garnele gamba gambero', walnuts: 'nusse walnuss nuez noce', almonds: 'amande mandel almendra mandorla', yogurt: 'yoghurt yaourt joghurt yogur', feta: 'fromage kase queso formaggio', olives: 'oliva aceituna' };
const IDX = FOODS.map(f => [f, fold(f.el + ' ' + f.en + ' ' + f.words + ' ' + (MORE[f.id] || '')).split(/[\s,()]+/)]);
/** nameOf: the food's name in the language of the app (fs-ui freshName); its words count first. */
export function findFoods(q, max = 6, nameOf = null) { const w = fold(q).split(/\s+/).filter(x => x.length > 1); if (!w.length) return []; return IDX.map(([f, k]) => { const own = nameOf ? fold(nameOf(f)).split(/[\s,()]+/).concat(k) : k; let s = 0; for (const x of w) { const i = own.findIndex(y => y.startsWith(x)); if (i < 0) return null; s += i; } return [f, s]; }).filter(Boolean).sort((a, b) => a[1] - b[1]).slice(0, max).map(x => x[0]); }
export const fdcURL = f => `https://fdc.nal.usda.gov/food-details/${f.fdc}/nutrients`;
const HAS = { gluten: 'pasta wholepasta bulgur oats wholebread bread', eggs: 'egg', milk: 'yogurt milk feta', nuts: 'walnuts almonds', fish: 'salmon seabass cod sardine anchovy', crustaceans: 'shrimp' };
/** Allergens this person avoids that the food itself is, or ['diet']. Lentils and other plain foods can still pick up traces: the shop's label decides. */
export function clash(f, rules) { const out = Object.keys(HAS).filter(k => rules?.avoids?.includes(k) && HAS[k].split(' ').includes(f.id)); if (rules?.avoids?.includes('pork') && f.id === 'pork') out.push('pork'); for (const w of rules?.words || []) if (fold(w).length > 2 && ` ${fold(f.el + ' ' + f.en)}`.includes(' ' + fold(w))) out.push('w:' + w); if (out.length) return out; const meat = ['chicken', 'beef', 'pork', 'shrimp'].includes(f.id) || f.group === 'fish', animal = meat || ['egg', 'milk', 'yogurt', 'feta', 'honey'].includes(f.id); return (rules?.diet === 'vegan' && animal) || (rules?.diet === 'vegetarian' && meat) ? ['diet'] : []; }
/** Kinds of food we must not suggest to this person: against an allergy or a diet, and whole nuts for small children (choking; NHS: not under 5). */
export function notFor(rules, me) { const no = id => clash(foodOf(id), rules).length > 0, small = me?.needs?.includes('child') && ['2-3', '4-6'].includes(me.age); return ['fish', 'nuts', 'pulse'].filter(g => ({ fish: no('seabass'), nuts: no('walnuts') || small, pulse: no('lentils') })[g]); }
/** The quick foods this person can have. */
export const quickFor = (rules, me) => { const skip = notFor(rules, me); return SHELF.map(foodOf).filter(f => !clash(f, rules).length && !skip.includes(f.group)); };
/** What is in season or simply handy: a short first shelf for the day and the list. */
export const SHELF = ['apple', 'banana', 'tomato', 'lettuce', 'orange', 'lentils', 'egg', 'yogurt', 'carrot', 'seabass', 'chicken', 'walnuts', 'wholebread', 'oats'];
