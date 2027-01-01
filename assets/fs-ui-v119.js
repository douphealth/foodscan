import { packPhoto } from './fs-local-v119.mjs';
import { grocery } from './fs-grocery-v119.js';
/* Shared pieces of the 109 screens: words, numbers, the grade letter, food rows, "how much?", "put on the list". */
import { c as html, b as raw, a as esc, g as on, i as toast, j as sheet, k as closeSheet, l as icon, d as draw } from './chunk-4O7IN74N-v119.js';
import { b as lang } from './chunk-6K6QREZY-v119.js';
import { l as assessRecord } from './chunk-2OB4V521-v119.js';
import { gradeOwn } from './fs-fast-v119.mjs';
import { finite, half, portions, contents, eatPack, eatFresh, NUTRIENTS } from './fs-core-v119.mjs';
import { doubts, clashes } from './fs-shelf-v119.mjs';
import { familyOf } from './fs-facts-v119.mjs';
import { shop, setShop, putShop, inShop, eat, uneat, today } from './fs-store-v119.mjs';
import { food } from './fs-art-v119.mjs';
/** The letter: from the record, or worked out from the visitor's own numbers when they corrected them. */
/* A record whose numbers do not look right (fs-shelf doubts) gives no letter: it was worked out from those numbers.
 * Numbers that only contradict each other (112.0.1, engine: disagreements) take away a letter we worked out; the source's own letter stays, with the same doubts beside it. */
export function assess(p) { if (p?.own && (p.own.all || p.own.moved)) return gradeOwn(p); const a = assessRecord(p); let d = []; try { d = p?.nutrition ? doubts(p, familyOf(p)) : []; } catch {} return d.length && a.status !== 'exempt' ? { ...a, status: 'withheld', grade: null, doubts: d } : a.disagree ? { ...a, doubts: a.disagree } : a; }
export { html, raw, esc, on, toast, sheet, closeSheet, icon, lang };

/* Words: English first, Greek second. French, German, Spanish and Italian come from fs-words-v119.mjs (loaded only for them); a missing one shows English. */
const more = {}; /* per language: a bundle hands out one language at a time, the source file all four */ const COL = { fr: 0, de: 1, es: 2, it: 3 };
/* The camera screen and the error messages are older modules with their own Greek dictionary: the same plain, familiar tone here too. */
const PLAIN = { 'Scan a barcode': 'Σκάναρε τον κωδικό', 'Look up barcode': 'Βρες το', 'Use a photo instead': 'Από φωτογραφία', 'Search by name': 'Ψάξε με το όνομα', 'Or type the digits under the bars': 'Ή γράψε τους αριθμούς κάτω από τις γραμμές', 'Point the camera at the barcode. Hold steady, about a hand’s length away.': 'Δείξε στην κάμερα τις γραμμές του κωδικού. Κράτα σταθερά, μια παλάμη μακριά.',
  'Camera permission was denied. Allow camera access in your browser settings, or enter the barcode instead.': 'Η κάμερα δεν έχει άδεια. Δώσ’ της από τις ρυθμίσεις του browser ή γράψε τους αριθμούς.', 'No camera was found on this device. You can upload a barcode photo or type its number.': 'Δεν βρήκαμε κάμερα. Διάλεξε μια φωτογραφία του κωδικού ή γράψε τους αριθμούς.', 'Another app may be using the camera. Close it and try again, or enter the barcode manually.': 'Μάλλον άλλη εφαρμογή έχει την κάμερα. Κλείσ’ την και δοκίμασε ξανά ή γράψε τους αριθμούς.', 'The camera could not start. Try a barcode photo or manual entry.': 'Η κάμερα δεν ξεκίνησε. Δοκίμασε μια φωτογραφία ή γράψε τους αριθμούς.', 'Camera access needs HTTPS and a compatible browser. Open your deployed site over HTTPS, or enter the barcode.': 'Αυτός ο browser δεν ανοίγει την κάμερα εδώ. Γράψε τους αριθμούς.',
  'This image is too large. Crop it to the barcode and try again.': 'Η εικόνα είναι πολύ μεγάλη. Κόψ’ την γύρω από τον κωδικό και δοκίμασε ξανά.', 'No readable EAN or UPC barcode was found. Crop tightly, keep the bars straight and sharp, or enter the digits.': 'Δεν διαβάζεται ο κωδικός. Δοκίμασε πιο κοντινή, καθαρή φωτογραφία ή γράψε τους αριθμούς.', 'Your browser could not open this image. Try a JPG or PNG.': 'Η εικόνα δεν άνοιξε. Δοκίμασε JPG ή PNG.', 'Check the barcode': 'Κοίτα ξανά τους αριθμούς', 'The number or its check digit looks wrong. Check the digits printed under the bars.': 'Κάποιο ψηφίο μοιάζει λάθος. Σύγκρινέ τα με αυτά κάτω από τις γραμμές.', 'Try again': 'Δοκίμασε ξανά', 'You are offline': 'Δεν έχεις σύνδεση', 'Saved foods still open. Reconnect to look up something new.': 'Όσα έχεις ανοίξει πριν λειτουργούν. Για καινούργια χρειάζεται ίντερνετ.', 'This is a server setting, not something you did. Try again later.': 'Είναι δικό μας θέμα, όχι κάτι που έκανες. Δοκίμασε αργότερα.', 'Type a little more': 'Γράψε λίγο ακόμα', 'Enter at least two letters to search.': 'Γράψε τουλάχιστον δύο γράμματα.' };
let plain = false;
export async function loadWords() { if (lang() === 'el' && !plain) { plain = true; try { Object.assign((await import('./chunk-BQKWV521-v119.js')).default, PLAIN); } catch {} } const l = lang(); if (l in COL && !more[l]) { try { more[l] = (await import('./fs-words-v119.mjs')).WORDS; } catch { more[l] = {}; } } }
const said = (en, l) => { const w = more[l]?.[en]; return Array.isArray(w) ? w[COL[l]] : w; };
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => typeof v[k] === 'number' && v[k] % 1 ? num(v[k], 2) : v[k] ?? m) : s; /* 112.0.3: a bare 0.5 in a sentence follows the language too */
export const s = (en, el, v) => fill(lang() === 'el' ? el : lang() in COL ? said(en, lang()) || en : en, v);
/** New words of 110: Greek and English are complete; a language without the sentence yet shows English (qa/daily110 checks that nothing breaks). */
export const u = (en, el, v) => s(en, el, v);
export const many = (n, one, others) => (n === 1 ? s(...one, { n: num(n) }) : s(...others, { n: num(n) }));
const LOC = { el: 'el-GR', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT' };
export const num = (v, d = 1) => new Intl.NumberFormat(LOC[lang()] || 'en-GB', { maximumFractionDigits: d }).format(v);
export const grams = v => v === null || v === undefined ? '–' : `${num(v, v < 1 ? 2 : v < 10 ? 1 : 0)} g`;
export const HALF = v => { const h = half(v); if (h === null) return '–'; const w = Math.floor(h); return h - w ? (w ? `${w}½` : '½') : num(h, 0); };
export const pct = v => `${Math.round(v * 100)}%`;
export const dateWord = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(LOC[lang()] || 'en-GB', { ...o, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
export const money = (v, cur = 'EUR') => new Intl.NumberFormat(LOC[lang()] || 'en-GB', { style: 'currency', currency: cur }).format(v);

export const NAME = k => ({ sugars: s('Sugar', 'Ζάχαρη'), salt: s('Salt', 'Αλάτι'), saturatedFat: s('Saturated fat', 'Κορεσμένα λιπαρά'), protein: s('Protein', 'Πρωτεΐνη'), fiber: s('Fibre', 'Φυτικές ίνες'), carbohydrates: s('Carbohydrates', 'Υδατάνθρακες'), kcal: s('Energy', 'Ενέργεια'), fat: s('Fat', 'Λιπαρά') })[k];
export const ALLERGEN = k => k?.startsWith?.('w:') ? `«${k.slice(2)}»` : ({ gluten: s('gluten', 'γλουτένη'), milk: s('milk', 'γάλα'), eggs: s('eggs', 'αυγά'), nuts: s('nuts', 'ξηρούς καρπούς'), peanuts: s('peanuts', 'φιστίκια'), soy: s('soy', 'σόγια'), fish: s('fish', 'ψάρι'), crustaceans: s('shellfish', 'καρκινοειδή (γαρίδες, καβούρια)'), molluscs: s('molluscs', 'μαλάκια (καλαμάρι, μύδια)'), sesame: s('sesame', 'σουσάμι'), celery: s('celery', 'σέλινο'), mustard: s('mustard', 'μουστάρδα'), lupin: s('lupin', 'λούπινο'), sulphites: s('sulphites', 'θειώδη'), seed_oil: s('palm or seed oil', 'φοινικέλαιο ή σπορέλαιο'), sweeteners: s('sweeteners', 'γλυκαντικά'), azo_dyes: s('certain artificial colours', 'ορισμένες τεχνητές χρωστικές'), pork: u('pork', 'χοιρινό'), alcohol: u('alcohol', 'αλκοόλ') })[k] || k;
export const listWords = a => { const l = a.map(ALLERGEN); return l.length > 1 ? `${l.slice(0, -1).join(', ')} ${s('and', 'και')} ${l.at(-1)}` : l[0] || ''; };

/* for a headline: short names, at most two of them */
const brief = k => ALLERGEN(k).replace(/\s*\(.*\)/, '');
export const orWords = a => a.map(brief).join(` ${s('or', 'ή')} `);
export const twoWords = a => a.length > 2 ? `${a.slice(0, 2).map(brief).join(', ')} ${s('and more', 'και άλλα')}` : a.map(brief).join(` ${s('and', 'και')} `);
/** Only for a food that nobody at home must avoid (fs-must-v119.mjs): every caller goes through headline() in fs-product. */
export const GRADE_WORD = g => ({ A: s('Good for every day', 'Καλό για κάθε μέρα'), B: s('Good for every day', 'Καλό για κάθε μέρα'), C: s('Fine now and then', 'Εντάξει, πού και πού'), D: s('A little, not every day', 'Λίγο, όχι κάθε μέρα'), E: s('Rarely, and a little', 'Σπάνια, και λίγο') })[g] || s('No grade', 'Χωρίς βαθμό');
export const badge = (g, size = '', est = false) => html`<span class="n-g ${size} ${g ? 'n-g-' + g : 'n-g-0'}" role="img" aria-label="${g ? `Nutri-Score ${g}${est ? ', ' + s('worked out from the label', 'υπολογισμένο από την ετικέτα') : ''}` : s('No grade', 'Χωρίς βαθμό')}">${g || '?'}</span>`;

const big = u => String(u || '').replace(/\.200\.jpg$/, '.400.jpg');
/* 112.0.3: the pictures come from outside and can take seconds. Until one is there (is-in, set below) its place shows the quiet box with the bars, never a white one. A picture the browser still
 * has is there at once (paint). On the product's page the small one from the list stands there until the large one has come. */
const came = new Set(), srcOf = (p, large) => (large && !came.has(big(p.image)) && came.has(p.image) ? [p.image, big(p.image)] : [large ? big(p.image) : p.image, '']);
/* Only a known barcode can supply a replacement pack photo. The remote front stays first. */
export function packImage(p, { large = false, eager = false } = {}) {
  const local = packPhoto(p?.barcode || p?.ref);
  if (!p?.image && !local) return '';
  const [src, next] = p?.image ? srcOf(p, large) : [local, ''];
  return html`<img src="${src}" ${next ? html`data-big="${next}"` : ''} ${local && local !== src ? html`data-pack="${local}"` : ''} alt="" ${eager ? raw('fetchpriority="high"') : raw('loading="lazy"')} decoding="async" referrerpolicy="no-referrer" crossorigin="anonymous">`;
}
export function photo(p, cls = '', options) {
  const img = packImage(p, options);
  return html`<span class="n-ph ${cls} ${img ? '' : 'is-none'}">${img}${icon('barcode', 26)}</span>`;
}
const arrived = i => { i.closest('.d-item__p, .n-ph')?.classList.add('is-in'); if (i.closest('.n-ph')) { came.add(i.getAttribute('src')); if (i.dataset.big) { const n = new Image(); n.crossOrigin = 'anonymous'; n.referrerPolicy = 'no-referrer'; n.alt = ''; n.onload = () => i.replaceWith(n); n.src = i.dataset.big; i.removeAttribute('data-big'); } } };
if (typeof document !== 'undefined') document.addEventListener('load', e => { if (e.target?.tagName === 'IMG') arrived(e.target); }, true);
export const paint = (el, h) => { draw(el, h); for (const i of el.querySelectorAll?.('.n-ph > img') || []) if (i.complete && i.naturalWidth) arrived(i); return el; };
/** The next smaller file of the same photo: 400, 200, 100; a photo nobody chose as the front has no 200. */
export const smaller = u => { const m = /^(https:\/\/images\.openfoodfacts\.org\/.+?)(\/\d+)?\.(400|200)\.jpg$/.exec(String(u || '')); return m ? `${m[1]}${m[2] || ''}.${m[3] === '400' && !m[2] ? 200 : 100}.jpg` : ''; };
if (typeof document !== 'undefined') document.addEventListener('error', e => {
  const i = e.target;
  if (i?.tagName !== 'IMG') return;
  const box = i.closest('.n-ph,.d-item__p');
  if (!box) return;
  const u = navigator.onLine && smaller(i.getAttribute('src'));
  if (u) { i.src = u; return; }
  if (i.dataset.pack) {
    const local = i.dataset.pack;
    delete i.dataset.pack;
    delete i.dataset.big;
    i.src = local;
    return;
  }
  box.classList.remove('is-in');
  box.classList.add(box.matches('.n-ph') ? 'is-none' : 'is-bare');
  i.remove();
}, true);
export const title = p => p?.nameMissing || !p?.name ? s('Food {code}', 'Τρόφιμο {code}', { code: p?.barcode || p?.ref || '' }) : p.name;
export const packOf = p => { const t = String(p?.quantity || '').replace(/\s*(?:℮|\be)\s*$/i, ''); return globalThis.__fsAmount?.(t) ?? t; };
export const brandOf = p => String(p?.brand || '').split(',')[0].trim().replace(/^[a-z]{2}:(?=\S)/, '');

const bare = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** The brand together with the name: two makers may use the same name. */
export const named = p => { const b = brandOf(p), t = title(p); return b && !bare(t).includes(bare(b)) ? `${b} ${t}` : t; };

/* rows */
export function packRow(p, { sub = '', flag = '', end = '', href, grade } = {}) {
  if (!sub && clashes(p).length) sub = u('Numbers do not agree', 'Οι αριθμοί δεν συμφωνούν');
  const g = grade === undefined ? letterOf(p) : grade, code = p.barcode || p.ref;
  return html`<li class="n-row"><a class="n-row__go" href="${href || `#/p/${code}`}">${photo(p)}<span class="n-row__t"><b>${title(p)}</b><small>${[brandOf(p), packOf(p)].filter(Boolean).join(' · ')}</small>${sub ? html`<small class="n-row__s">${sub}</small>` : ''}</span>${badge(g)}${flag ? html`<span class="d-line">${flag}</span>` : ''}</a>${end}</li>`;
}
/* tiles are narrow: the food without how it was cooked */
const TWO = { potato: ['Πατάτα', 'Potato'], lentils: ['Φακές', 'Lentils'], chickpeas: ['Ρεβίθια', 'Chickpeas'], beans: ['Φασόλια', 'Beans'], favabeans: ['Κουκιά', 'Broad beans'], egg: ['Αυγό', 'Egg'], yogurt: ['Γιαούρτι', 'Yogurt'], chicken: ['Κοτόπουλο', 'Chicken'], seabass: ['Λαβράκι', 'Sea bass'], salmon: ['Σολομός', 'Salmon'], cod: ['Μπακαλιάρος', 'Cod'], sardine: ['Σαρδέλες', 'Sardines'], anchovy: ['Γαύρος', 'Anchovy'], shrimp: ['Γαρίδες', 'Prawns'], beef: ['Μπιφτέκι', 'Beef patty'], pork: ['Χοιρινό', 'Pork'], rice: ['Ρύζι', 'Rice'], pasta: ['Μακαρόνια', 'Pasta'], milk: ['Γάλα', 'Milk'], beetroot: ['Παντζάρι', 'Beetroot'], bulgur: ['Πλιγούρι', 'Bulgur'] };
export const freshShort = f => (TWO[f.id] ? s(TWO[f.id][1], TWO[f.id][0]) : freshName(f));
/* 112.0.3: in all six languages. The English name is the key of the other four in fs-words; an old note on the list, without a food behind it, keeps its own words. */
export const freshName = f => s(f.en, f.el), freshAmount = f => s(f.len, f.lel);
export const freshRow = (f, { end = '' } = {}) => html`<li class="n-row"><a class="n-row__go" href="#/f/${f.id}"><span class="n-ph n-ph--art">${grocery(f.id, 44)}</span><span class="n-row__t"><b>${freshName(f)}</b><small>${freshAmount(f)} · ${num(f.amount)} ${f.unit}</small></span></a>${end}</li>`;
export const addBtn = (kind, ref, name) => { const i = inShop(kind, ref), has = i && !i.done; return html`<button type="button" class="n-add ${has ? 'is-on' : ''}" data-act="n:list" data-kind="${kind}" data-ref="${ref}" aria-pressed="${String(!!has)}" aria-label="${has ? s('On your list: {name}', 'Στη λίστα: {name}', { name }) : s('Put on the list: {name}', 'Βάλε στη λίστα: {name}', { name })}">${icon(has ? 'check' : 'plus', 22)}</button>`; };

/* what a tapped button refers to: the last products drawn */
const seen = new Map();
export const know = p => { const k = String(p?.barcode || ''); if (k && !(p.partial && seen.has(k) && !seen.get(k).partial)) seen.set(k, p); return p; };
export const known = code => seen.get(String(code)) || null;
/** The letter for a row or the list. A short record (a search row, a food of a country's file) has not been worked out here: it carries the source's letter, unless its numbers look wrong. */
export const letterOf = p => { const a = assess(p); return a.grade || (p?.partial && !a.doubts?.length && /^[A-E]$/.test(p.letter || '') ? p.letter : null); };
export const packItem = (p, extra = {}) => ({ kind: 'pack', ref: String(p.barcode), name: title(p), brand: brandOf(p), grade: letterOf(p), image: p.image, basis: p.basis, n: Object.fromEntries(NUTRIENTS.map(k => [k, p.nutrition?.[k] ?? null])), cats: p.categories, ...extra });
export const freshItem = f => ({ kind: 'fresh', ref: f.id, name: freshName(f), n: f.n });
let foods = null; const freshOf = async id => (foods ||= await import('./fs-foods-v119.mjs')).foodOf(id);

export async function toggleList(kind, ref, extra) {
  const before = shop(), has = before.find(i => i.id === `${kind}:${ref}` && !i.done);
  if (has) { setShop(before.filter(i => i !== has)); toast(s('Taken off the list', 'Βγήκε από τη λίστα'), { action: { label: s('Undo', 'Αναίρεση'), run: () => setShop(before) } }); return false; }
  const item = kind === 'fresh' ? freshItem(await freshOf(ref)) : known(ref) ? packItem(known(ref), extra) : null; if (!item) return false;
  putShop(item); toast(s('On your list', 'Μπήκε στη λίστα'), { tone: 'good', action: { here: true, label: s('See the list', 'Δες τη λίστα'), run: () => { location.hash = '#/choices'; } } }); return true;
}
on('n:list', async b => { const now = await toggleList(b.dataset.kind, b.dataset.ref, b.dataset.was ? { was: b.dataset.was } : {}); for (const x of document.querySelectorAll('[data-act="n:list"]')) if (x.dataset.kind === b.dataset.kind && x.dataset.ref === b.dataset.ref) { x.classList.toggle('is-on', now); x.setAttribute('aria-pressed', String(now)); if (x.classList.contains('n-add')) paint(x, icon(now ? 'check' : 'plus', 22)); else { const t = x.querySelector('[data-t]'); if (t) t.textContent = now ? t.dataset.on : t.dataset.off; } } });

/* how much? one sheet for every food */
export const portionWord = o => { const a = `${num(o.amount)} ${o.unit}`; const w = { serving: s('1 serving', '1 μερίδα'), spoon: s('1 tablespoon', '1 κουταλιά'), smallspoon: s('1 small spoon', '1 μικρή κουταλιά'), bowl: s('1 small bowl', '1 μικρό μπολ'), pot: s('1 pot', '1 κεσεδάκι'), glass: s('1 glass', '1 ποτήρι'), slice: s('1 slice', '1 φέτα'), dry: s('1 plate, dry weight', '1 πιάτο, άβραστο'), handful: s('1 handful', '1 χούφτα'), plate: s('1 plate', '1 πιάτο'), scoop: s('1 scoop', '1 μπάλα'), pack: s('Whole pack', 'Όλο το πακέτο'), one: s('1 piece of the pack', '1 τεμάχιο') }[o.kind]; return w ? { w, a } : { w: a, a: '' }; };
let pending = null;
export async function askEat(kind, ref, day = today(), first = null) {
  const f = kind === 'fresh' ? await freshOf(ref) : null, p = f ? null : known(ref); if (!f && !p) return;
  const F = p ? await import('./fs-answer-v119.js') : null, flag = F ? F.fullLine(p) : '', quiet = F ? F.answerIsOpen(p) : false;   // no ready portions for a food that somebody at home must not eat; an amount can still be written down
  const opts = quiet ? [] : f ? [{ w: freshAmount(f), a: `${num(f.amount)} ${f.unit}`, amount: f.amount }, { w: s('Half of that', 'Το μισό'), a: `${num(f.amount / 2)} ${f.unit}`, amount: f.amount / 2 }, { w: s('Double', 'Διπλό'), a: `${num(f.amount * 2)} ${f.unit}`, amount: f.amount * 2 }] : portions(p).map(o => ({ ...portionWord(o), amount: o.amount }));
  if (first && !quiet && !opts.some(o => o.amount === first)) opts.unshift({ w: `${num(first)} ${p?.basis === 'ml' ? 'ml' : 'g'}`, a: '', amount: first });
  pending = { f, p, day };
  sheet(s('How much?', 'Πόσο;'), html`<p class="n-mute">${f ? freshName(f) : title(p)}</p>${flag ? html`<div class="n-row__t">${flag}</div>` : ''}<div class="n-opts" ${quiet ? raw('hidden') : ''}>${opts.map(o => html`<button type="button" class="n-opt" data-act="n:ate" data-arg="${o.amount}"><b>${o.w}</b><span>${o.a}</span></button>`)}</div>
    <form class="n-own" data-own><label for="own-g">${quiet ? s('Amount', 'Ποσότητα') : s('Another amount', 'Άλλη ποσότητα')}</label><div><input id="own-g" inputmode="decimal" autocomplete="off" placeholder="${f?.unit === 'ml' || p?.basis === 'ml' ? 'ml' : 'g'}"><button class="n-btn n-btn--soft" type="submit">${s('Add', 'Πρόσθεσε')}</button></div></form>`);
}
export function logEaten(amount) {
  if (!pending) return; const { f, p, day } = pending, at = Date.now();
  const e = f ? eatFresh(f, amount, { day, at, name: freshName(f) }) : eatPack(p, amount, { day, at, grade: letterOf(p) });
  if (!e) { toast(s('Write an amount from 1 to 2000', 'Γράψε ποσότητα από 1 έως 2000')); return; }
  eat({ ...e, name: f ? freshName(f) : title(p) }); pending = null; closeSheet();
  toast(day === today() ? s('Added to your day', 'Μπήκε στη μέρα σου') : s('Added', 'Μπήκε'), { tone: 'good', action: { label: s('Undo', 'Αναίρεση'), run: () => uneat(e.id) } });
}
on('n:ate', b => logEaten(Number(b.dataset.arg)));
on('n:eat', b => askEat(b.dataset.kind, b.dataset.ref, b.dataset.day || today(), Number(b.dataset.amount) || null));
if (typeof document !== 'undefined') document.addEventListener('submit', e => { if (e.target.matches?.('[data-own]')) { e.preventDefault(); logEaten(Number(String(e.target.querySelector('input').value).replace(',', '.'))); } });

export const empty = (ic, h, t, actions = '') => html`<section class="n-empty">${ic}${document.querySelector('#view h1') ? html`<h2>${h}</h2>` : html`<h1 tabindex="-1">${h}</h1>`}<p>${t}</p>${actions ? html`<div class="n-acts">${actions}</div>` : ''}</section>`;
export const skeleton = n => html`<ul class="n-rows" aria-hidden="true">${Array.from({ length: n }, () => html`<li class="n-row n-row--wait"><i></i><span><i></i><i></i></span></li>`)}</ul>`;
export const holds = (n, amount) => contents(n, amount);
export { finite };

/* The selected view owns the tab key. The arrow keys follow the visible tab order. */
export const tabs = (id, label, options) => html`<div class="n-seg" role="tablist" aria-label="${label}">${options.map(([key, text]) => html`<button type="button" id="${id}-${key}" role="tab" data-act="${id}:tab" data-arg="${key}" aria-controls="${id}-panel">${text}</button>`)}</div>`;
export function markTab(el, id, key) {
  for (const btn of el.querySelectorAll('[role="tab"]')) {
    const active = btn.dataset.arg === key;
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
  }
  el.querySelector('[role="tabpanel"]')?.setAttribute('aria-labelledby', id + '-' + key);
}
