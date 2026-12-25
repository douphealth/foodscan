/* FoodScan 111: search inside one country's collected foods, on the phone, with letters at once. One file per country (packed by build-choices.mjs).
 *   packSearch(records, { market, exportedAt, max })   raw records -> { schema, market, ..., brands, rows }, most scanned first
 *   openSearch(file)                                   -> { search(query, { limit, offset }), size, market }
 *        search(...) -> { total, products: [{ barcode, name, brand, grade, image, scans, group, partial: true }], fixed, used, maybe, understood }
 *        112.0.3: nothing for the words as written and not { exact: true }: the closest words that find something (fs-spell); used is then the question as it should have been written. Next to nothing found: maybe is another spelling that finds far more
 * Row: [code, name, brand (index), letter, group (index), photo, scans, flags]. An empty answer means "not among the collected foods": ask the live search then.
 * Allergens are not in the rows: these foods are never called safe, and the full record is read when one is opened. */
import { skeleton, createRanker, flagsOf } from './search-rank-v119.mjs';
import { kindOf, clearRecord } from './better-rules-v119.mjs';
import { speller, mend, keyed, written, wordList, say as sayWord, FEW, worth } from './fs-spell-v119.mjs';
import { foodOf, imgOf, photo, known, homeOf, REVISION } from './choices-v119.mjs';

export const searchPath = market => `/assets/search-${REVISION}/${market}.json`;

/* group of better-rules -> [family of the bundled Greek catalogue, English word of the kind (always findable, whatever language the name is in)] */
const FAM = Object.fromEntries(('bar:bar:cereal bar|biscuit:biscuit:biscuits|rusk:bread:rusks|breadstick:savoury-snack:breadsticks|cracker:savoury-snack:crackers|wrap:bread:wrap|bread:bread:bread|croissant:cake:croissant|cake:cake:cake|doughnut:cake:doughnut|cheesecake:cake:cheesecake|cereal:cereal:cereal|cheese:cheese:cheese|white-cheese:cheese:cheese|fresh-cheese:cheese:cheese|cream-cheese:cheese:cheese|chocolate:chocolate:chocolate|coffee:coffee-tea:coffee|tea:coffee-tea:tea|dessert:dessert:dessert|dried-fruit:dried-fruit:dried fruit|oil:fat:oil|spread-fat:fat:|cream:fat:cream|tinned-fish:fish:fish|smoked-fish:fish:fish|fish-spread:fish:fish|ice-cream:ice-cream:ice cream|juice:juice:juice|tomato-juice:juice:tomato juice|pulses:legume-veg:|veg:legume-veg:vegetables|fruit:legume-veg:fruit|ready-meal:meal:meal|salad:meal:salad|dumplings:meal:dumplings|stuffed-leaves:meal:|cold-cut:meat:ham|sausage:meat:sausage|raw-meat:meat:meat|meat-substitute:meat:vegetarian|cheese-substitute:cheese:vegan|gnocchi:pasta:gnocchi|halva:sweets:halva|flour:other:flour|milk:milk:milk|creamer:milk:creamer|choc-drink:milk:|nuts:nut:nuts|pasta:pasta:pasta|filled-pasta:pasta:pasta|noodles:pasta:noodles|pizza:pizza:pizza|plant-drink:plant-drink:|rice:rice-grain:rice|rice-cake:savoury-snack:rice cakes|crisps:savoury-snack:crisps|fries:savoury-snack:fries|sauce:sauce:sauce|pasta-sauce:sauce:sauce|ketchup:sauce:ketchup|mayonnaise:sauce:mayonnaise|mustard:sauce:mustard|tomato-base:sauce:tomatoes|soda:soda:soda|syrup:sauce:syrup|water:water:water|soup:soup:soup|nut-butter:spread:|nut-powder:spread:|choc-spread:spread:spread|honey:spread:honey|jam:spread:jam|sweets:sweets:sweets|chewing-gum:sweets:chewing gum|yogurt:yogurt:yogurt').split('|').map(x => x.split(':')).map(([g, f, w]) => [g, [f, w]]));
/* what people of a country call a kind, where search-rank.mjs does not know it already */
const SAY = {
  spain: 'galletas=biscuits,galleta=biscuits,leche=milk,yogur=yogurt,yogures=yogurt,queso=cheese,quesos=cheese,pan de molde=bread,pan=bread,cereales=cereal,zumo=juice,zumos=juice,arroz=rice,aceite de oliva=olive oil,atun=tuna,jamon=ham,agua=water,mantequilla=butter,miel=honey,mermelada=jam,helado=ice cream,helados=ice cream,patatas fritas=crisps,chocolates=chocolate,galletas saladas=crackers,refresco=soda,sopa=soup,salsa=sauce,embutido=ham,bebida de avena=oat milk,bebida de soja=soy milk,bebida de almendras=almond milk,pasta=pasta,macarrones=pasta,sin gluten=gluten free,sin lactosa=lactose free,sin azucar=sugar free,integral=whole wheat',
  italy: 'biscotti=biscuits,latte=milk,formaggio=cheese,formaggi=cheese,pane=bread,cereali=cereal,succo=juice,succhi=juice,riso=rice,olio di oliva=olive oil,olio d oliva=olive oil,tonno=tuna,prosciutto=ham,acqua=water,burro=butter,miele=honey,marmellata=jam,confettura=jam,gelato=ice cream,gelati=ice cream,patatine=crisps,cioccolato=chocolate,cioccolata=chocolate,fette biscottate=rusks,zuppa=soup,sugo=sauce,salsa=sauce,bevanda di avena=oat milk,bevanda di soia=soy milk,merendine=cake,merendina=cake,senza glutine=gluten free,senza lattosio=lactose free,senza zucchero=sugar free,integrale=whole wheat,integrali=whole wheat',
  germany: 'müsli=cereal,cornflakes=corn flakes,frühstücksflocken=cereal,brötchen=bread,limonade=soda,suppe=soup,soße=sauce,sosse=sauce,wurst=sausage,nüsse=nuts,kuchen=cake,joghurt=yogurt,käse=cheese,chips=crisps,marmelade=jam',
  france: 'gateaux=biscuits,cereales=cereal,fromages=cheese,yaourts=yogurt,eau=water,pates=pasta,soupe=soup,soda=soda,biscottes=rusks,huile d olive=olive oil,pate a tartiner=spread,saucisson=sausage,noix=nuts,gouter=biscuits',
  'united-states': 'chips=crisps,cookies=biscuits,candy=sweets,candy bar=chocolate,granola bar=cereal bar,granola bars=cereal bar,pop=soda,jelly=jam,oatmeal=oat cereal,mac and cheese=macaroni cheese',
  'united-kingdom': 'sweets=sweets,porridge=oat cereal,fizzy drink=soda,fizzy drinks=soda,squash=squash,crisp=crisps', greece: ''
};
const GOOD = new Set(['healthy', 'healthier', 'healthiest', 'best', 'better', 'good', 'gesunde', 'gesundes', 'gesund', 'sain', 'saine', 'sano', 'sana', 'sani', 'saludable', 'saludables', 'υγιεινο', 'υγιεινα', 'breakfast'].map(skeleton)), LET = 'ABCDE';

export function packSearch(records, { market, exportedAt, max = 13000 } = {}) {
  const brands = [], at = new Map(), groups = [], seen = new Set(), rows = []; const id = (list, x) => { let i = list.indexOf(x); if (i < 0) i = list.push(x) - 1; return i; };
  for (const raw of [...records].sort((a, b) => known(b, market) - known(a, market) || String(a.code).localeCompare(String(b.code)))) {
    if (rows.length >= max) break; const f = foodOf(raw), code = f.barcode.replace(/^0+/, ''), name = f.name.slice(0, 70), brand = f.brand.split(',')[0].trim().slice(0, 30), same = name.toLowerCase() + '|' + brand.toLowerCase();
    if (!/^\d{8,14}$/.test(f.barcode) || (name.match(/\p{L}/gu) || []).length < 3 || seen.has(code) || seen.has(same) || (market && !f.countries.includes('en:' + market)) || /[\u0400-\u04FF\u0590-\u06FF\u0E00-\u0E7F\u3040-\u9FFF\uAC00-\uD7AF]/.test(name)) continue; seen.add(code); seen.add(same);
    let b = at.get(brand); if (b === undefined) at.set(brand, b = brands.push(brand) - 1);
    // a letter that rests on numbers which do not fit each other is not shown
    const c = clearRecord(f), sound = c.ok || /missing/.test(c.why); rows.push([f.barcode, name, b, sound && LET.includes(f.grade || '-') ? f.grade : '', id(groups, kindOf(f).group || ''), imgOf(f.image), f.scans, flagsOf(raw)]);
  }
  return { schema: 1, market, exportedAt, source: 'Open Food Facts', licence: 'ODbL-1.0', brands, groups, rows };
}

export function openSearch(file) {
  if (file?.schema !== 1 || !Array.isArray(file.rows) || !Array.isArray(file.brands) || !Array.isArray(file.groups)) throw new TypeError('search file'); const market = file.market, kindWord = file.groups.map(g => skeleton(FAM[g]?.[1] || '')), family = file.groups.map(g => 'part-' + (FAM[g]?.[0] || 'other') + '-0.json');
  const rows = file.rows.map((r, i) => { const brand = file.brands[r[2]] || '', own = skeleton(r[1] + ' ' + brand), kw = kindWord[r[4]], norm = kw && !(' ' + own + ' ').includes(' ' + kw + ' ') ? own + ' ' + kw : own; return { i, code: r[0], file: family[r[4]], text: ' ' + norm + ' ', norm, q: Math.min(7, Math.log10(1 + (r[6] || 0)) * 2.4) + homeOf(r[0], market) * 2 }; });
  const ranker = createRanker(rows, file.rows.map(r => r[7] | 0)), say = (SAY[market] || '').split(',').filter(Boolean).map(x => x.split('=')).map(([a, b]) => [skeleton(a), b]).sort((a, b) => b[0].length - a[0].length);
  const product = x => { const r = file.rows[x.i]; return { barcode: r[0], name: r[1], brand: file.brands[r[2]] || '', grade: r[3] || null, group: file.groups[r[4]] || '', image: photo(r[0], r[5]), scans: r[6], countries: ['en:' + market], partial: true }; };
  /* the words of these foods and of the country, for the spelling help: made the first time somebody mistypes */
  let help = null; const helpOf = () => { if (help) return help; const n = new Map(); for (const x of rows) for (const w of new Set(x.norm.split(' '))) n.set(w, (n.get(w) || 0) + 1); const list = wordList((SAY[market] || '').split(',').map(x => x.split('=')[0])); for (const [k, v] of list) n.set(k, Math.max(n.get(k) || 0, v.n)); const text = ks => ks.map(k => rows.find(x => x.text.includes(' ' + k + ' '))).filter(Boolean).map(x => file.rows[x.i][1] + ' ' + (file.brands[file.rows[x.i][2]] || ''));
    return (help = { n, list, text, near: speller(n, { form: (k, raw) => sayWord(k, raw, list.has(k) ? [] : text([k]), list) }) }); };
  const ask = q => {
    let ans = ranker.search(q, { exact: true }), s = ' ' + skeleton(q) + ' '; if (say.length) { let t = s; for (const [a, b] of say) if (t.includes(' ' + a + ' ')) t = t.replace(' ' + a + ' ', ' ' + b + ' '); if (t !== s) { const more = ranker.search(t.trim(), { exact: true }), best = new Map(more.hits.map(h => [h.i, h])); for (const h of ans.hits) { const o = best.get(h.i); best.set(h.i, o ? { ...h, rank: Math.max(h.rank, o.rank) + 4 } : h); } ans = { ...more, hits: [...best.values()] }; } } return ans; };
  return { market, size: rows.length, search(query, { limit = 24, offset = 0, exact = false } = {}) {
    const parts = String(query || '').trim().split(/\s+/), good = parts.length > 1 && parts.some(p => GOOD.has(skeleton(p))); const q = good ? parts.filter(p => !GOOD.has(skeleton(p))).join(' ') || query : query;
    let ans = ask(q), used = '', fixed = {};
    let maybe = ''; const found = ans.hits.length; if (found <= FEW && !exact) { const h = helpOf(), typed = keyed(q), text = ws => written(ws, typed, h.text(ws.map(x => x.w)), h.list), m = mend(typed, { near: h.near, known: k => (found && !h.list.has(k) ? h.n.get(k) > FEW : h.n.has(k)), count: (ks, ws) => ask(text(ws)).hits.length, tries: 8 });
      if (m && found) { if (worth(m, found)) maybe = text(m.words); } else if (m) { used = text(m.words); ans = ask(used); typed.forEach((t, i) => { if (!m.words.some(x => x.i === i)) fixed[t.k] = m.words.filter(x => x.i < 0).map(x => x.w).join(' '); }); } }
    const gain = h => { const g = file.rows[h.i][3]; return g ? (good ? 3.2 * (4 - LET.indexOf(g)) : 0.8) : 0; }; const hits = ans.hits.map(h => ({ h, s: h.rank + gain(h) })).sort((a, b) => b.s - a.s || a.h.i - b.h.i).map(x => x.h);
    return { total: hits.length, products: hits.slice(offset, offset + limit).map(product), fixed, used, maybe, understood: ans.understood };
  } };
}
