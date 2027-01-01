/* #/best: the foods of one kind in one country, in order. No page, no network, no storage: tested in qa/best112.test.mjs.
 * The file is opened by choices (openFile), the order is the one of the camera shelf and of the first screen (rankShelf): nothing is ranked by a second rule here.
 * The files know nothing about allergens. With something to avoid at home (must) nobody gets a first place; the screen then reads the full record of each food it shows. */
import { openFile, homeOf } from './choices-v119.mjs';
import { kindOf, isDrink } from './better-rules-v119.mjs';
import { skeleton } from './search-rank-v119.mjs';
import { rankShelf, doubts, watched } from './fs-shelf-v119.mjs';
import { familyOf } from './fs-facts-v119.mjs';
import { readableName, BANDS, cleanMe } from './fs-core-v119.mjs';
import { formOf } from './fs-best-kinds-v119.mjs';

/* A food whose own name says another kind stands on the wrong shelf ("Spaghetti No 10" under bread, a pudding under yogurt). Only pairs that were wrong whenever we looked. */
const STRAY = { bread: ['pasta', 'filled-pasta', 'pizza'], yogurt: ['dessert'], cheese: ['cereal'], flour: ['pasta'], chocolate: ['crisps'] }, ANIMAL = /goat|κατσικ|αγελαδ|προβει|\bcow/;
const strays = (x, key) => (STRAY[key] || []).includes(kindOf({ name: x.name, categories: [] }).group) || (key === 'plant-drink' && ANIMAL.test(plain(x.name)));

/* Milk and yogurt always have the milk's own sugar (3 to 5 g). A record that says 0 was not filled in; it would come first for everybody who watches sugar. Plant ones really can have 0. */
const PLANT = /soy|soja|σογια|alpro|plant|vegan|vegetal|pflanz|φυτικ|oat|avena|avoine|hafer|βρωμη|coco|kokos|καρυδα|almond|amande|mandel|mandorl|almendr|αμυγδαλ/, plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const unfilled = (x, key) => x.nutrition.sugars < ({ milk: 3, yogurt: 1 }[key] || 0) && !PLANT.test(plain(x.name + ' ' + x.brand));

/* Lemon and lime juice is for cooking: nobody pours a glass of it, and with its 2 g of sugar it would be the best juice of every country. */
const squeezed = (x, key) => key === 'juice' && x.nutrition.sugars <= 4 && /zitron|limett|lemon|\blime|citron|limon|λεμον|λαιμ|μοσχολεμ/.test(plain(x.name));

/** The file as foods the ranking can read. left: how many stay out, and why. Throws when the file is damaged. */
export function openKind(file, { market, key }) {
  const left = { name: 0, abroad: 0, stray: 0, unfilled: 0 }, items = [];
  for (const x of openFile(file, { market, group: key })) {
    // in the United States a barcode from another country nearly always means that a traveller scanned it
    const why = !readableName(x.name, '', market) ? 'name' : market === 'united-states' && homeOf(x.barcode, market) === 0 ? 'abroad' : strays(x, key) || squeezed(x, key) ? 'stray' : unfilled(x, key) ? 'unfilled' : ''; if (why) { left[why]++; continue; }
    const form = formOf(key, x.nutrition.kcal), product = { barcode: x.barcode, name: x.name, brand: x.brand, basis: isDrink(key) && form !== 'dry' ? 'ml' : 'g', categories: x.categories, countries: x.countries, nutrition: x.nutrition, image: x.image, letter: x.grade, partial: true, allergens: [], traces: [], labels: [], analysis: [], ingredients: '', quantity: '' };
    items.push({ product, grade: x.grade, score: x.score, held: false, family: key, form, doubts: doubts(product, familyOf(product)), scans: x.scans || 0, home: homeOf(x.barcode, market) });
  }
  const n = f => items.filter(x => x.form === f).length;
  return { market, key, date: String(file.exportedAt || '').slice(0, 10), all: file.rows.length, items, left, forms: n('dry') > 3 && n('wet') > 3 ? { wet: n('wet'), dry: n('dry') } : null, main: n('dry') > n('wet') ? 'dry' : 'wet' };
}

const N = (x, k) => x.product.nutrition[k];
/** The middle food: at least half have this much or more (protein: this much or less). */
export function middle(list, k) { const v = list.map(x => N(x, k)).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[k === 'protein' ? Math.floor((v.length - 1) / 2) : Math.floor(v.length / 2)] : null; }
/** kind: from openKind. -> { rows, best, tie, low, compared, left, keys, mid } ; rows: [{ ...item, place, more }], more = other packs of the same maker with the same numbers. */
export function orderKind(kind, me = cleanMe(), { form = '', must = false } = {}) {
  const use = form || kind.main, none = { rows: [], best: null, tie: false, low: false, compared: 0, left: kind.all, keys: watched(me), mid: {}, form: use, against: '' };
  // the ones with a photo, a maker, a barcode of this country and more look-ups first: that decides only between foods the numbers cannot tell apart
  const first = (a, b) => !!b.product.image - !!a.product.image || !!b.product.brand - !!a.product.brand || b.home - a.home || b.scans - a.scans, all = kind.items.filter(x => !x.form || x.form === use).sort(first);
  // packs of one maker with the same numbers are one food on the screen (170 g, 500 g, 1 kg)
  const seen = new Map(), items = []; for (const x of all) { const id = x.grade + skeleton(x.product.brand).replace(/ /g, '').slice(0, 4) + '|' + ['kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'protein', 'salt'].map(k => N(x, k)).join(), old = x.product.brand && seen.get(id); if (old) { old.more++; continue; } const r = { ...x, more: 0 }; seen.set(id, r); items.push(r); }
  const g = rankShelf(items, me).sort((a, b) => b.ranked.length - a.ranked.length)[0], keys = none.keys; if (!g?.ranked.length) return none;
  const rows = g.ranked.map((x, i) => [x, i]).sort(([a, i], [b, j]) => a.place - b.place || first(a, b) || i - j).map(x => x[0]), compared = rows.reduce((n, x) => n + 1 + x.more, 0);
  const best = must || g.tie || !g.best ? null : rows.find(x => x.product.barcode === g.best.product.barcode) || null;
  return { rows, best, tie: !must && g.tie, low: !must && rows[0].grade > 'C', compared, left: Object.values(kind.left).reduce((a, b) => a + b, 0) + items.length - rows.length, keys, form: use, mid: Object.fromEntries(['sugars', 'salt', 'saturatedFat', 'protein', 'kcal'].map(k => [k, middle(g.ranked, k)])), against: best ? g.why.find(d => !d.better && ['sugar', 'salt', 'sat'].includes(d.key))?.key || '' : '' };
}
/** The number that speaks for a food: what this person watches, calories for weight, or (for anyone) where it is furthest below the middle food. mid is null when it is not on the better side. */
export function speaks(x, o, me = cleanMe()) {
  const n = x.product.nutrition, t = BANDS[x.product.basis] || BANDS.g, k = o.keys[0] || (me.needs.includes('weight') ? 'kcal' : ['sugars', 'salt', 'saturatedFat'].map(k => [k, (o.mid[k] - n[k]) / t[k][1]]).filter(x => x[1] > 0.03).sort((a, b) => b[1] - a[1])[0]?.[0]); if (!k || !Number.isFinite(n[k])) return null;
  const m = o.mid[k]; return { k, v: n[k], mid: m !== null && (k === 'protein' ? n[k] > m : n[k] < m) ? m : null };
}
