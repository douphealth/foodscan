/* One product, one answer: is it good for me, why, what it really holds, and the one better choice. The long report of 108.8 stays at #/p/CODE?full=1. */
import { d as lookup, b as problem, peekProduct } from './chunk-BIWX2LG4-v119.js';
import { k as remember, t as stored } from './chunk-JOUXBJOG-v119.js';
import { o as check, c as allergenFacts } from './chunk-TTXUOT36-v119.js';
import { q as stale } from './chunk-6K6QREZY-v119.js';
import { b as since, d as track } from './chunk-TM35ZLZG-v119.js';
import { c as sharedOpen, g as sharedScan, i as shareLink, j as shareDone } from './chunk-6K2A3QNO-v119.js';
import { b as beep } from './chunk-CMYEZZXL-v119.js';
import { k as marketOf } from './chunk-TTXUOT36-v119.js';
import { credit, amazonLine, liveURL, guideLines, guidesFor } from './fs-links-v119.mjs';
import { html, raw, s, u, named, num, grams, HALF, pct, NAME, listWords, badge, photo, title, brandOf, packOf, know, packItem, portionWord, on, icon, paint, assess, sheet, toast, empty, money, dateWord, freshName, freshAmount } from './fs-ui-v119.js';
import { judge, contents, portions, hundred, differences, limitsFor, bandOf, overPortion, BANDS, isDrink, CUBE, half } from './fs-core-v119.mjs';
import { me, profile, people, inShop } from './fs-store-v119.mjs';
import { choice, whyNone, choiceWord, choiceLine, notThis, peek, forgetPeek, warm, GF } from './fs-better-v119.js';
import { j as codeOk } from './chunk-6K6QREZY-v119.js'; import { typed, wrongDigits } from './fs-digits-v119.mjs';
import { grocery } from './fs-grocery-v119.js';
import { cube, spoon, butter } from './fs-art-v119.mjs';
import { first, newest, withFix } from './fs-fast-v119.mjs';
import { trusted, againstUsual, changed } from './fs-shelf-v119.mjs';
import { bought } from './fs-store-v119.mjs';
import { doubtWords, recordLine, familyOf, missingWords, record } from './fs-facts-v119.mjs';
import { inside, beside } from './fs-ingredients-v119.js';
import { mountNew, openFix, ownWords, kindChips, setKind } from './fs-fix-v119.js';
import { household, sayFor, whyWords } from './fs-scan-v119.js';

import { silent, hasMust } from './fs-must-v119.mjs';
import { answer, sharedWarn, lacking } from './fs-answer-v119.js';
import { skin, seal, scale, pointsPod, tiles, pointRows, priceWords } from './fs-card-v119.js';
export const MARK = { stop: 'x', care: 'alert', ok: 'minus', good: 'check', unknown: 'info' };
export const per = p => p.basis === 'ml' ? s('in 100 ml', 'στα 100 ml') : s('in 100 g', 'στα 100 g');
export const POINT = (k, b) => ({
  sugars: { high: s('A lot of sugar', 'Πολλή ζάχαρη'), medium: s('Some sugar', 'Μέτρια ζάχαρη'), low: s('Little sugar', 'Λίγη ζάχαρη'), unknown: s('Sugar is not stated', 'Η ζάχαρη δεν αναφέρεται') },
  salt: { high: s('A lot of salt', 'Πολύ αλάτι'), medium: s('Some salt', 'Μέτριο αλάτι'), low: s('Little salt', 'Λίγο αλάτι'), unknown: s('Salt is not stated', 'Το αλάτι δεν αναφέρεται') },
  saturatedFat: { high: s('A lot of saturated fat', 'Πολλά κορεσμένα λιπαρά') },
  protein: { high: s('High in protein', 'Πολλή πρωτεΐνη'), source: s('Has protein', 'Έχει πρωτεΐνη'), low: s('Little protein', 'Λίγη πρωτεΐνη'), unknown: s('Protein is not stated', 'Η πρωτεΐνη δεν αναφέρεται') },
  fiber: { high: s('High in fibre', 'Πολλές φυτικές ίνες'), source: s('Has fibre', 'Έχει φυτικές ίνες') },
  sweetener: { info: s('Has sweeteners', 'Έχει γλυκαντικά') }, carbohydrates: { info: s('Carbohydrates', 'Υδατάνθρακες') }, kcal: { info: s('Energy', 'Ενέργεια') } })[k]?.[b] || NAME(k);
const small = { sugars: () => `<svg viewBox="0 0 24 26" width="26" height="28">${cube(1)}</svg>`, salt: () => '<svg viewBox="0 0 24 26" width="26" height="28"><path d="M7 9h10l2.5 13c.2 1.2-.6 2-1.8 2H6.300c-1.2 0-2-.8-1.8-2z" fill="var(--sl-1)" stroke="var(--sp-h)" stroke-width="1.2"/><path d="M7 9c0-4 2-6 5-6s5 2 5 6z" fill="var(--sp-h)"/><path d="M10 6h.01M12 5h.01M14 6h.01" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>', saturatedFat: () => `<svg viewBox="2 2 34 24" width="30" height="24">${butter(1)}</svg>` };
export const pointPic = k => small[k] ? raw(small[k]()) : icon({ protein: 'bolt', fiber: 'wheat', carbohydrates: 'wheat', kcal: 'bolt', sweetener: 'sparkle' }[k] || 'info', 22);
const pic = pointPic;

export { LETTER, packLine, answer, forPerson, warnLine, headline } from './fs-answer-v119.js';
export const labelLine = v => { const l = v.label, r = profile(), w = listWords(r.avoids), diet = { vegetarian: s('vegetarian', 'χορτοφαγικό'), vegan: s('vegan', 'βίγκαν') }[r.diet];
  if (l.state === 'none' || l.state === 'hit' || l.state === 'traces') return l.state === 'none' ? '' : html`<p class="n-allergy">${icon('shield', 20)}<span>${s('Always read the package too: recipes change.', 'Διάβαζε πάντα και τη συσκευασία: οι συνταγές αλλάζουν.')}</span></p>`;
  if (l.state === 'nohit') return html`<p class="n-allergy">${icon('shield', 20)}<span>${w ? s('We did not find {w} in its record.', 'Δεν βρήκαμε στα στοιχεία του: {w}.', { w }) : s('Its record says {diet}.', 'Τα στοιχεία του λένε: {diet}.', { diet })} <b>${s('The pack decides.', 'Αποφασίζει η συσκευασία.')}</b></span></p>`;
  return html`<p class="n-allergy is-unknown">${icon('info', 20)}<span><b>${w ? s('Not known: {w}.', 'Άγνωστο: {w}.', { w }) : s('We do not know if it is {diet}.', 'Δεν ξέρουμε αν είναι {diet}.', { diet })}</b> ${s('Its record is not complete. Read the package.', 'Τα στοιχεία του δεν είναι πλήρη. Διάβασε τη συσκευασία.')}</span></p>`; };

/* ---- the stage: sugar cubes, a spoon of salt, butter ---- */
const CAP = 40, exact = n => { const a = []; for (let i = 0; i < Math.min(12, Math.ceil((n || 0) - 0.02)); i++) a.push(Math.max(0.12, Math.min(1, n - i))); return a; }, fr = n => { const h = half(n) || 0, a = []; for (let i = 0; i < Math.min(CAP, Math.ceil(h)); i++) a.push(Math.min(1, h - i)); return a; };
let uid = 0;
/** The visual for one or two foods at one amount. It is built once per amount; showing the other food moves the same pieces. */
function shelf(a, b, amount, limits, own) {
  const A = contents(a.nutrition, amount), B = b ? contents(b.nutrition, amount) : null, max = (x, y) => Math.max(x || 0, y || 0);
  const nc = Math.min(CAP, Math.ceil(max(half(A.cubes), B && half(B.cubes)))), ns = Math.min(4, Math.max(1, Math.ceil(max(A.spoons, B?.spoons) - 0.02))), nb = Math.min(12, Math.ceil(max(A.pats, B?.pats) - 0.02));
  const size = nc <= 9 ? 'is-l' : nc <= 20 ? 'is-m' : 'is-s';
  return html`<div class="n-hold n-hold--sugar" data-h="sugar"><div class="n-cubes ${size}">${Array.from({ length: Math.max(nc, 1) }, (_, i) => html`<svg viewBox="0 0 24 26" data-i="${i}" data-css="--i:${i}"></svg>`)}<em data-more></em></div><p><b data-big></b><span data-sub></span></p></div>
    <div class="n-hold" data-h="salt"><div class="n-spoons">${Array.from({ length: ns }, (_, i) => html`<svg viewBox="0 0 92 40" data-i="${i}">${raw(spoon(0, 'sp' + (++uid)))}</svg>`)}</div><p><b data-big></b><span data-sub></span></p></div>
    <div class="n-hold" data-h="sat"><div class="n-butter ${nb > 4 ? 'is-s' : ''}">${Array.from({ length: Math.max(nb, 1) }, (_, i) => html`<svg viewBox="2 2 34 24" data-i="${i}" data-css="--i:${i}"></svg>`)}</div><p><b data-big></b><span data-sub></span></p></div>`;
}
function setShelf(root, p, amount, limits, own) {
  const c = contents(p.nutrition, amount), put = (box, big, sub) => { box.querySelector('[data-big]').textContent = big; box.querySelector('[data-sub]').textContent = sub; };
  const pieces = (box, list, draw) => { for (const el of box.querySelectorAll('svg[data-i]')) { const f = list[+el.dataset.i] || 0; if (f && el.dataset.f !== String(f)) { el.innerHTML = draw(f); el.dataset.f = f; } el.classList.toggle('is-gone', !f); if (!f && !el.innerHTML) { el.innerHTML = draw(1); el.dataset.f = 1; } } };
  const sg = root.querySelector('[data-h=sugar]'), sl = root.querySelector('[data-h=salt]'), st = root.querySelector('[data-h=sat]');
  pieces(sg, fr(c.cubes), cube); const h = half(c.cubes); sg.querySelector('[data-more]').textContent = h > CAP ? `+${num(h - CAP, 0)}` : '';
  put(sg, h === null ? s('Sugar: not stated', 'Ζάχαρη: δεν αναφέρεται') : h < 0.5 ? s('Almost no sugar', 'Σχεδόν καθόλου ζάχαρη') : h === 1 || h === 0.5 ? s('{n} sugar cube', '{n} κύβος ζάχαρη', { n: HALF(c.cubes) }) : s('{n} sugar cubes', '{n} κύβοι ζάχαρη', { n: HALF(c.cubes) }),
    h === null ? '' : own ? s('{g}, with the food’s own sugar', '{g}, μαζί με τη φυσική του', { g: grams(c.sugar) }) : limits.sugar && h >= 0.5 ? s('{g} · {p} of a day’s limit', '{g} · {p} του ορίου της ημέρας', { g: grams(c.sugar), p: pct(c.sugar / limits.sugar) }) : grams(c.sugar));
  const spoons = [...sl.querySelectorAll('svg[data-i]')]; spoons.forEach((el, i) => { const f = Math.max(0, Math.min(1, (c.spoons || 0) - i)); el.querySelector('.n-salt')?.style.setProperty('--k', (f > 0 ? Math.max(0.3, Math.sqrt(f)) : 0).toFixed(2)); el.classList.toggle('is-empty', i > 0 && !f); });
  put(sl, c.salt === null ? s('Salt: not stated', 'Αλάτι: δεν αναφέρεται') : c.salt < 0.05 ? s('Almost no salt', 'Σχεδόν καθόλου αλάτι') : limits.plain ? s('Salt', 'Αλάτι') : s('{p} of a day’s salt', '{p} από το αλάτι της ημέρας', { p: pct(c.salt / limits.salt) }), c.salt === null ? '' : grams(c.salt));
  pieces(st, c.sat >= 0.1 ? exact(c.pats) : [], butter); const b = c.pats;
  put(st, b === null ? s('Saturated fat: not stated', 'Κορεσμένα: δεν αναφέρονται') : c.sat < 0.1 ? s('Almost no saturated fat', 'Σχεδόν καθόλου κορεσμένα') : limits.child || limits.plain ? s('Saturated fat', 'Κορεσμένα λιπαρά') : s('{p} of a day’s saturated fat', '{p} από τα κορεσμένα της ημέρας', { p: pct(c.sat / limits.sat) }), b === null ? '' : c.pats < 0.1 ? grams(c.sat) : s('{g}, as in {n} g of butter', '{g}, όσα σε {n} g βούτυρο', { g: grams(c.sat), n: num(c.pats * 10, 0) }));
}
function deltaWords(d) {
  const n = Math.abs(d.d), less = d.d < 0;
  if (d.key === 'sugar') { const c = half(n / CUBE); return c >= 0.5 ? (less ? (c <= 1 ? s('{n} cube of sugar less', '{n} κύβος ζάχαρη λιγότερος', { n: HALF(n / CUBE) }) : s('{n} cubes of sugar less', '{n} κύβοι ζάχαρη λιγότεροι', { n: HALF(n / CUBE) })) : s('{n} cube(s) of sugar more', '{n} κύβοι ζάχαρη παραπάνω', { n: HALF(n / CUBE) })) : ''; }
  const w = { salt: s('salt', 'αλάτι'), sat: s('saturated fat', 'κορεσμένα'), fiber: s('fibre', 'φυτικές ίνες'), protein: s('protein', 'πρωτεΐνη') }[d.key];
  return less ? s('{g} less {w}', '{g} λιγότερο: {w}', { g: grams(n), w }) : s('{g} more {w}', '{g} περισσότερο: {w}', { g: grams(n), w });
}

/** Which of the visitor's own choices changed the answer, and where to change it. */
export const whyYou = () => { const n = me().needs, r = profile(), l = [n.includes('sugar') && s('Sugar, diabetes', 'Ζάχαρη, διαβήτης'), n.includes('salt') && s('Blood pressure', 'Πίεση'), n.includes('heart') && u('Cholesterol', 'Χοληστερίνη'), n.includes('child') && s('Child', 'Παιδί'), n.includes('muscle') && s('Muscle', 'Μυς'), n.includes('weight') && s('Weight', 'Βάρος'), r.avoids.length && u('Avoids: {w}', 'Αποφεύγεις: {w}', { w: listWords(r.avoids) }), r.words?.length && u('Your words: {w}', 'Δικές σου λέξεις: {w}', { w: r.words.join(', ') }), r.diet !== 'none' && ({ vegetarian: s('Vegetarian', 'Χορτοφαγική'), vegan: s('Vegan', 'Βίγκαν') })[r.diet]].filter(Boolean); return l.length ? html`<p class="n-tip">${icon('user', 18)}<span>${u('“For you”, because in Me you chose: {l}.', '«Για σένα», επειδή στο «Εγώ» έχεις διαλέξει: {l}.', { l: l.join(' · ') })} <a href="#/me">${u('Change it', 'Άλλαξέ το')}</a></span></p>` : ''; };

/* ---- learning the label, when it matters ---- */
export function learn(p, key) {
  const quiet = silent(p);
  if (key === 'sweetener') return quiet ? sheet(s('Sweeteners', 'Γλυκαντικά'), html`<p>${s('They taste sweet and are not sugar. Since 2023 a drink with them loses points in Nutri-Score, so even a drink without sugar rarely gets a B.', 'Δίνουν γλύκα χωρίς ζάχαρη. Από το 2023 ένα ποτό με γλυκαντικά χάνει πόντους στο Nutri-Score, γι’ αυτό και χωρίς ζάχαρη δύσκολα παίρνει B.')}</p>`) : sheet(s('Sweeteners', 'Γλυκαντικά'), html`<p>${s('They taste sweet and are not sugar. Since 2023 a drink with them loses points in Nutri-Score, so even a drink without sugar rarely gets a B.', 'Δίνουν γλύκα χωρίς ζάχαρη. Από το 2023 ένα ποτό με γλυκαντικά χάνει πόντους στο Nutri-Score, γι’ αυτό και χωρίς ζάχαρη δύσκολα παίρνει B.')}</p><p>${s('The WHO suggests not using them as a way to lose weight. Water is the drink for every day.', 'Ο Παγκόσμιος Οργανισμός Υγείας προτείνει να μην τα χρησιμοποιούμε για αδυνάτισμα. Για κάθε μέρα είναι το νερό.')} ${s('This advice does not cover people who already have diabetes: ask your doctor.', 'Η οδηγία αυτή δεν αφορά όσους έχουν ήδη διαβήτη: ρώτα τον γιατρό σου.')}</p><p class="n-src"><a href="https://www.who.int/news/item/15-05-2023-who-advises-not-to-use-non-sugar-sweeteners-for-weight-control-in-newly-released-guideline" target="_blank" rel="noopener noreferrer">${s('Where this comes from', 'Από πού το ξέρουμε')} ${icon('external', 14)}</a></p>`);
  const v = p.nutrition?.[key], t = BANDS[p.basis]?.[key], b = bandOf(p, key), ml = p.basis === 'ml', child = me().needs.includes('child');
  const why = { sugars: s('The WHO asks for less than 50 g of added and free sugar a day (12 cubes), better under 25 g. The label counts all sugar, also the milk’s or the fruit’s own.', 'Ο Παγκόσμιος Οργανισμός Υγείας λέει κάτω από 50 g πρόσθετη ζάχαρη τη μέρα (12 κύβοι), καλύτερα κάτω από 25. Η ετικέτα μετράει όλη τη ζάχαρη, και τη φυσική του γάλακτος ή του φρούτου.'),
    salt: s('The WHO asks for less than 5 g of salt a day, just under a teaspoon. Most of it comes from ready foods, not from the salt shaker.', 'Ο Παγκόσμιος Οργανισμός Υγείας λέει κάτω από 5 g αλάτι τη μέρα, λίγο λιγότερο από ένα κουταλάκι. Το περισσότερο έρχεται από έτοιμα τρόφιμα, όχι από την αλατιέρα.'),
    saturatedFat: s('Butter, palm oil, fatty meat and cheese have a lot of it. The EU label uses 20 g a day as its reference for an adult.', 'Πολλά έχουν το βούτυρο, το φοινικέλαιο, τα παχιά κρέατα και τα τυριά. Η ευρωπαϊκή ετικέτα έχει για έναν ενήλικα τα 20 g τη μέρα.'),
    protein: s('“High in protein” means that at least a fifth of the energy comes from protein (EU rule).', '«Πολλή πρωτεΐνη» σημαίνει ότι τουλάχιστον το ένα πέμπτο της ενέργειας έρχεται από πρωτεΐνη (κανόνας ΕΕ).'),
    fiber: s('From 3 g in 100 g a food is a source of fibre, from 6 g it is high (EU rule). An adult needs at least 25 g a day.', 'Από 3 g στα 100 g ένα τρόφιμο έχει φυτικές ίνες, από 6 g έχει πολλές (κανόνας ΕΕ). Ένας ενήλικας χρειάζεται τουλάχιστον 25 g τη μέρα.'),
    carbohydrates: s('Everything that turns into sugar in the body: sugar and starch together. For diabetes it matters more than the sugar line alone. Agree your amounts with your doctor or dietitian.', 'Όλα όσα γίνονται σάκχαρο στο σώμα: ζάχαρη και άμυλο μαζί. Στον διαβήτη μετράει περισσότερο από τη γραμμή της ζάχαρης μόνη της. Τις ποσότητές σου τις ορίζεις με τον γιατρό ή τον διαιτολόγο σου.'),
    kcal: s('The label gives energy in kJ and kcal. An average adult needs about 2000 kcal; your need may be different.', 'Η ετικέτα γράφει την ενέργεια σε kJ και kcal. Ένας μέσος ενήλικας χρειάζεται περίπου 2000 kcal· εσύ μπορεί να χρειάζεσαι άλλα.') }[key] || '';
  const src = { sugars: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', salt: 'https://www.who.int/news-room/fact-sheets/detail/sodium-reduction', saturatedFat: 'https://www.legislation.gov.uk/eur/2011/1169/annex/XIII', carbohydrates: 'https://www.legislation.gov.uk/eur/2011/1169/annex/XIII', kcal: 'https://www.legislation.gov.uk/eur/2011/1169/annex/XIII' }[key] || 'https://food.ec.europa.eu/food-safety/labelling-and-nutrition/nutrition-and-health-claims/nutrition-claims_en';
  const need = me().needs, mine = (key === 'salt' && need.includes('salt')) || (['sugars', 'carbohydrates'].includes(key) && need.includes('sugar')) || (key === 'protein' && need.includes('muscle')) || (key === 'saturatedFat' && need.includes('heart'));
  const top = t ? Math.max(t[1] * 1.6, v || 0) : 0, x = n => (100 * n / top).toFixed(1) + '%';
  sheet(NAME(key), html`<p class="n-learn__v"><b>${key === 'kcal' ? `${num(v ?? 0, 0)} kcal` : grams(v ?? null)}</b> ${per(p)}</p>
    ${t && b !== 'unknown' ? html`<div class="n-ruler" role="img" aria-label="${POINT(key, b)}"><i class="is-low" data-css="width:${x(t[0])}"></i><i class="is-mid" data-css="width:${x(t[1] - t[0])}"></i><i class="is-high"></i><span data-css="left:${x(v)}"></span></div>
      <div class="n-ruler__k"><span>${s('little', 'λίγο')}<br><b>${s('to {n} g', 'ως {n} g', { n: num(t[0], 2) })}</b></span><span>${s('medium', 'μέτριο')}</span><span>${s('a lot', 'πολύ')}<br><b>${s('over {n} g', 'πάνω από {n} g', { n: num(t[1], 2) })}</b></span></div>` : ''}
    ${quiet ? html`<p>${s('For this food read the pack first.', 'Γι’ αυτό το τρόφιμο διάβασε πρώτα τη συσκευασία.')}</p>` : ''}${!quiet && t && v <= t[1] && overPortion(p, key) ? html`<p><b>${s('In one portion of {a} it is {g}: a lot for one go.', 'Σε μία μερίδα {a} είναι {g}: πολύ για μία φορά.', { a: `${num(overPortion(p, key), 0)} ${p.basis}`, g: grams(v * overPortion(p, key) / 100) })}</b></p>` : ''}${quiet ? '' : html`<p>${why}</p>`}${mine ? whyYou() : ''}${!quiet && child && ['salt', 'sugars'].includes(key) ? html`<p>${s('Children need less: the marks on this page use the limit for the age you chose.', 'Τα παιδιά χρειάζονται λιγότερο: τα ποσοστά σε αυτή τη σελίδα χρησιμοποιούν το όριο για την ηλικία που διάλεξες.')}</p>` : ''}
    <p class="n-tip">${icon('info', 18)}<span>${s('On any package, look at the column “per 100 {u}”. It lets you compare two packs of different size.', 'Σε κάθε συσκευασία κοίτα τη στήλη «ανά 100 {u}». Έτσι συγκρίνεις δύο πακέτα με άλλο μέγεθος.', { u: ml ? 'ml' : 'g' })}</span></p>
    <p class="n-src"><a href="${src}" target="_blank" rel="noopener noreferrer">${s('Where this comes from', 'Από πού το ξέρουμε')} ${icon('external', 14)}</a></p>`);
}

/* ---- the screen ---- */
const wait = () => html`<div class="n-pro n-pro--wait" aria-hidden="true"><i class="n-w0"></i><i class="n-w2"></i></div>`;
export async function renderProduct(el, { code, demo = null, fix = false }, { signal } = {}) {
  const stop = new AbortController(); signal?.addEventListener('abort', () => stop.abort(), { once: true }); const live = () => !stop.signal.aborted; let undo = () => {};
  const start = performance.now(), kept = demo ? demo.product(code) : peekProduct(code) || stored(code); let local = kept && !demo ? withFix(kept) : kept, quick = local && !local.partial && Date.now() - (local.fetchedAt || 0) < 7 * 864e5 && !stale(local);
  // a food this device never opened: the Greek catalogue answers at once, the live record follows. Both are asked for together.
  const asked = demo || quick ? null : newest(code, { signal: stop.signal }); asked?.catch(() => {});
  /* 116: the price is asked for at the same moment as the food, not after everything else on the screen */
  const early = !demo && navigator.onLine && codeOk(code) ? priceOf(code) : null;
  if (!demo && !quick) { const wait4 = setTimeout(() => { el.setAttribute('aria-busy', 'true'); paint(el, wait()); }, 120); try { const f = await first(code); if (f && !f.product.partial && (!f.old || !local)) { local = f.product; quick = !f.old; } } catch {} clearTimeout(wait4); if (!live()) return () => {}; }
  if (demo && local) { undo = show(local); return () => { stop.abort(); undo(); }; }
  if (quick) { undo = show(local); remember(local); } else { el.setAttribute('aria-busy', 'true'); paint(el, wait()); warm(); }
  try {
    const r = await (asked || newest(code, { signal: stop.signal })); if (!live()) return () => {};
    track('lookup', { outcome: 'found', cache: String(r.cache || 'none').toLowerCase(), via: r.via, kind: quick ? 'instant' : 'fresh', durationMs: since(start) });
    remember(r.product); sharedScan(r.product);
    const same = quick && JSON.stringify([local.name, local.nutrition, local.nutriScore, local.allergens, local.traces, local.ingredients, local.image, local.nova, local.own?.at]) === JSON.stringify([r.product.name, r.product.nutrition, r.product.nutriScore, r.product.allergens, r.product.traces, r.product.ingredients, r.product.image, r.product.nova, r.product.own?.at]);
    if (!same) { undo(); undo = show(r.product); }
  } catch (e) {
    if (!live()) return () => {};
    track('lookup', { outcome: String(e?.code || 'network').replace(/[^a-z_]/g, '') || 'network', cache: quick || local ? 'saved_copy' : 'none', kind: quick ? 'instant' : 'fresh', durationMs: since(start) });
    if (!quick && local && e.retryable) undo = show(local, { old: true }); else if (!quick) missing(e);
  }
  return () => { stop.abort(); undo(); };

  function missing(e) {
    /* 112.0.2: a number with a wrong digit stands ready to be corrected; asking again for the same number could never help */
    if (!codeOk(code)) { el.setAttribute('aria-busy', 'false'); document.title = 'FoodScan'; paint(el, html`<div class="n-page">${empty(html`<span class="n-empty__i">${icon('barcode', 34)}</span>`, s('Check the numbers', 'Κοίτα ξανά τους αριθμούς'), wrongDigits(code), html`<form class="d-type" data-retype novalidate><label class="sr" for="redo">${u('Type the numbers', 'Γράψε τους αριθμούς')}</label><input id="redo" inputmode="numeric" autocomplete="off" enterkeyhint="go" value="${code}"><p role="alert" data-bad></p><button class="n-btn n-btn--main n-btn--wide">${u('Show me', 'Δείξε μου')}</button></form><a class="n-btn n-btn--soft" href="#/s/">${icon('search', 20)}${s('Search by name', 'Ψάξε με το όνομα')}</a><a class="n-btn n-btn--soft" href="#/scan">${icon('scan', 20)}${s('Scan another', 'Σκάναρε άλλο')}</a>`)}</div>`);
      const f = el.querySelector('[data-retype]'); f.onsubmit = x => { x.preventDefault(); const d = typed(f.querySelector('input').value), bad = wrongDigits(d); f.querySelector('[data-bad]').textContent = bad; if (!bad) location.replace('#/p/' + d); }; return; }
    if (e.code === 'not_found' || (codeOk(code) && !/invalid/.test(e.code || ''))) { const late = e.code !== 'not_found'; el.setAttribute('aria-busy', 'false'); document.title = 'FoodScan'; paint(el, html`<div class="n-page"><h1 class="sr">${late ? u('Not found right now. Three numbers are enough', 'Δεν το βρήκαμε τώρα. Φτάνουν τρεις αριθμοί') : s('We do not know this one yet', 'Αυτό δεν το ξέρουμε ακόμα')}</h1><div data-host></div></div>`); undo = mountNew(el.querySelector('[data-host]'), code, { signal: stop.signal, late, onRetry: () => dispatchEvent(new HashChangeEvent('hashchange')), onSave: () => dispatchEvent(new HashChangeEvent('hashchange')) }); return; }
    el.setAttribute('aria-busy', 'false'); const nf = e.code === 'not_found', w = problem(e), off = !navigator.onLine;
    paint(el, html`<div class="n-page">${empty(html`<span class="n-empty__i">${icon(nf ? 'barcode' : 'alert', 34)}</span>`, nf ? s('We do not know this one yet', 'Αυτό δεν το ξέρουμε ακόμα') : off ? s('You are offline', 'Δεν έχεις σύνδεση') : w.title,
      nf ? s('Barcode {code} is not in the food database. Read its label with your camera and see the grade in a few seconds.', 'Ο κωδικός {code} δεν υπάρχει στη βάση τροφίμων. Διάβασε την ετικέτα με την κάμερα και δες τον βαθμό σε λίγα δευτερόλεπτα.', { code }) : off ? s('Foods you opened before still work. This one needs the internet once.', 'Όσα έχεις ανοίξει πριν λειτουργούν. Αυτό χρειάζεται μια φορά ίντερνετ.') : w.body,
      html`${nf ? html`<a class="n-btn n-btn--main" href="#/p/${code}?full=1">${icon('photo', 20)}${s('Read the label', 'Διάβασε την ετικέτα')}</a>` : html`<button type="button" class="n-btn n-btn--main" data-act="n:again">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>`}<a class="n-btn n-btn--soft" href="#/s/">${icon('search', 20)}${s('Search by name', 'Ψάξε με το όνομα')}</a><a class="n-btn n-btn--soft" href="#/scan">${icon('scan', 20)}${s('Scan another', 'Σκάναρε άλλο')}</a>`)}</div>`);
    document.title = 'FoodScan'; on('n:again', () => dispatchEvent(new HashChangeEvent('hashchange')));
  }

  function show(p, { old = false } = {}) {
    know(p); const person = me(), a = assess(p), limits = silent(p) ? { ...limitsFor(person), sugar: null, plain: true } : limitsFor(person), rules = profile(), c = check(p, rules), v = judge({ product: trusted(p, a.doubts), grade: a.grade, held: a.status === 'withheld', check: c, me: person }), ans = answer(v, p, person), quiet = ans.must, said = !quiet && !ans.pack && p.own && !a.grade ? ownWords(v, p) : null, { h, sub } = said || ans, tone = said?.tone || ans.tone, rec = record(p), buys = demo ? [] : bought(), mineB = buys.find(b => b.code === String(p.barcode)), news = changed(mineB, p), usualB = demo || hasMust(rules) ? null : againstUsual({ product: p, grade: a.grade, score: null, held: a.status === 'withheld', family: familyOf(p), verdict: v }, buys, person), opts = quiet ? hundred(p) : portions(p), est = a.status === 'estimated';
    const st = { amount: opts[0].amount, alt: null, alts: [], shown: 'a', price: {}, full: null, asking: !demo && navigator.onLine && codeOk(String(p.barcode)) }, gone = new AbortController(); let name = title(p);
    beep(quiet || ans.pack ? '' : a.grade, tone === 'stop'); document.title = `${name} · ${h} · FoodScan`; el.setAttribute('aria-busy', 'false');
    const at = demo || p.provenance === 'local' ? 0 : p.catalogueSnapshot?.exportedAt || p.fetchedAt || 0, asOf = at > 0 ? dateWord(new Date(at).toISOString().slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const k = { must: quiet, skin: skin({ v, p, a, ans, tone }) }, TILE = ['sugars', 'saturatedFat', 'salt', 'kcal'], rest = v.points.filter(x => !TILE.includes(x.key)), stopped = v.tone === 'stop', need = stopped || (a.grade && a.grade !== 'A' && v.tone !== 'good'), betterWord = o => (stopped ? s('Without it', 'Χωρίς αυτό') : choiceWord(o));
    paint(el, html`<article class="n-pro n-t-${tone}" data-ready data-grade="${a.grade || 'none'}">
      ${old ? html`<p class="n-note">${icon('info', 18)}${asOf ? s('Saved copy ({date}): the food database did not answer.', 'Αποθηκευμένο αντίγραφο ({date}): η βάση τροφίμων δεν απάντησε.', { date: asOf }) : s('Saved copy: the food database did not answer.', 'Αποθηκευμένο αντίγραφο: η βάση τροφίμων δεν απάντησε.')}</p>` : ''}
      <section class="gc gc-${k.skin}" aria-labelledby="say"><header class="n-pro__top">${photo(p, 'n-ph--xl', { large: true, eager: true })}<div><h1 tabindex="-1">${name}</h1><p>${[brandOf(p), packOf(p)].filter(Boolean).join(' · ')}</p></div><span class="n-pro__share"><button type="button" class="n-ib" data-act="n:share" aria-label="${s('Send it to someone', 'Στείλ’ το σε κάποιον')}">${icon('share', 21)}</button><a class="n-ib" href="#/p/${p.barcode}?full=1&card=1" aria-label="${s('Picture with the grade', 'Εικόνα με τον βαθμό')}">${icon('photo', 21)}</a></span></header>
      <div class="gc-core"><div class="n-say"><h2 id="say" class="${h.length > 44 ? 'is-long' : h.length > 24 ? 'is-mid' : ''}">${h}</h2><p>${sub}</p></div>${seal(a, k, est)}</div>
      <div class="gc-acts" data-top></div>
      ${quiet ? '' : pointsPod(a, est)}${scale(p, a)}<div data-swap hidden></div>${stopped || quiet ? '' : tiles(p, v.points)}
        ${rest.length ? html`<ul class="n-points">${rest.map(x => html`<li><button type="button" class="n-point is-${x.tone}" data-act="n:learn" data-arg="${x.key}"><span class="n-point__p">${pic(x.key)}</span><b>${POINT(x.key, x.band)}</b><small>${x.key === 'sweetener' ? s('what does it mean?', 'τι σημαίνει;') : x.value === null ? s('see the package', 'δες τη συσκευασία') : grams(x.value)}</small></button></li>`)}</ul>` : ''}
        <p class="gc-pod n-price" data-cprice></p></section>
      <div class="gc-after">${a.doubts?.length && sub !== doubtWords(a.doubts, p) ? html`<p class="d-miss">${icon('alert', 20)}<span>${doubtWords(a.doubts, p)}</span></p>` : ''}${v.head === 'noGrade' && lacking(p) === 'kind' ? kindChips() : v.head === 'noGrade' && lacking(p) === 'scope' ? '' : v.head === 'noGrade' || v.head === 'notKnown' || a.doubts?.length ? html`<button type="button" class="n-btn n-btn--main" data-act="n:fix">${icon('photo', 20)}${s('Read the label', 'Διάβασε την ετικέτα')}</button>` : ''}</div>
      ${demo ? '' : household(p, a, 'n:who')}${mineB ? html`<p class="d-usual">${icon('bookmark', 20)}<span>${mineB.on.length > 1 ? u('You have taken it {n} times.', 'Το έχεις πάρει {n} φορές.', { n: mineB.on.length }) : u('You took it on {d}.', 'Το πήρες στις {d}.', { d: dateWord(mineB.on.at(-1), { day: 'numeric', month: 'long' }) })}${news.length ? ' ' + u('Since then: {w}.', 'Από τότε: {w}.', { w: news.slice(0, 2).map(c => whyWords({ key: { sugars: 'sugar', saturatedFat: 'sat' }[c.k] || c.k, d: c.to - c.from, from: c.from, to: c.to }).toLowerCase()).join(', ') }) : ''}</span></p>` : usualB ? html`<p class="d-usual">${icon(usualB.better ? 'check' : 'bookmark', 20)}<span>${usualB.better ? u('Better than your usual: {n}', 'Καλύτερο από αυτό που παίρνεις: {n}', { n: usualB.usual.name }) : u('Your usual is better: {n}', 'Αυτό που παίρνεις είναι καλύτερο: {n}', { n: usualB.usual.name })}</span></p>` : ''}
      ${labelLine(v)}
      <section class="n-stage" aria-labelledby="stage-h"><h2 id="stage-h">${u('Sugar, salt, saturated fat', 'Ζάχαρη, αλάτι, κορεσμένα')}</h2>
        ${need ? html`<div class="n-duo" role="radiogroup" aria-label="${s('Which food to show', 'Ποιο τρόφιμο να δείξουμε')}"><button type="button" role="radio" class="n-duo__b" data-act="n:show" data-arg="a" aria-checked="true">${badge(a.grade)}<span><small>${s('This one', 'Αυτό')}</small><b>${name}</b></span></button><div data-alt><span class="n-duo__w">${stopped ? s('Looking for one without it…', 'Ψάχνουμε ένα χωρίς αυτό…') : s('Looking for a better one…', 'Ψάχνουμε καλύτερο…')}</span></div></div>` : v.tone === 'good' && !quiet && !ans.pack ? html`<p class="d-usual">${icon('check', 20)}<span>${whyNone({ state: 'already-good' })}</span></p>` : ''}
        <p class="n-price" data-price></p>
        <div class="n-shelf" data-shelf></div>${quiet ? html`<p class="d-sub">${per(p)}</p>` : ''}
        <p class="n-delta" data-delta aria-live="polite"></p>
        <div class="n-ports" role="radiogroup" aria-label="${s('Amount', 'Ποσότητα')}" ${quiet ? raw('hidden') : ''}>${opts.map((o, i) => { const w = portionWord(o); return html`<button type="button" role="radio" class="n-port" aria-checked="${String(!i)}" data-act="n:amount" data-arg="${o.amount}"><b>${w.w}</b>${w.a ? html`<span>${w.a}</span>` : ''}</button>`; })}</div>
        <div class="n-acts" data-acts></div><div data-shop></div></section>
      <p class="d-rec">${recordLine(p, rec)}${rec.missing.length && rec.missing.length < 7 ? html` · ${u('Missing: {w}', 'Λείπει: {w}', { w: missingWords(rec) })}` : ''}${demo ? '' : html` · <button type="button" class="n-lnk" data-act="n:fix">${u('Something is wrong', 'Κάτι είναι λάθος')}</button>`}</p>
      ${!old && asOf && Date.now() - at > 864e5 ? html`<p class="n-mute" data-asof>${s('Saved record: {date}', 'Αποθηκευμένη εγγραφή: {date}', { date: asOf })}</p>` : ''}${p.provenance === 'local' ? '' : credit(p.barcode)}
      ${beside(trusted(p, a.doubts))}${inside(p)}
      <section class="n-more"><h2>${s('More about it', 'Περισσότερα')}</h2>${more(p, a)}</section><section class="n-more n-guides"><h2>GearUpToFit.com</h2>${guideLines(guidesFor(p))}</section></article>`);
    const q = x => el.querySelector(x), cur = () => (st.shown === 'b' && st.alt ? st.alt.product : p);
    const build = () => { paint(q('[data-shelf]'), shelf(p, st.alt?.product, st.amount, limits, v.own)); setShelf(q('[data-shelf]'), cur(), st.amount, limits, v.own); };
    /* the two things people do with a food stand right under the answer; beside the better one they are about that one */
    const pair = (x, lead, better_) => { const on_ = inShop('pack', String(x.barcode)), has = on_ && !on_.done;
      return html`<button type="button" class="n-btn ${lead ? 'n-btn--main' : 'n-btn--soft'} ${has ? 'is-on' : ''}" data-act="n:list" data-kind="pack" data-ref="${x.barcode}" ${better_ ? raw(`data-was="${name.replace(/["<&]/g, '')}"`) : ''} aria-pressed="${String(!!has)}">${icon('plus', 20)}<span data-t data-on="${s('On your list', 'Στη λίστα σου')}" data-off="${s('Add to list', 'Στη λίστα')}">${has ? s('On your list', 'Στη λίστα σου') : s('Add to list', 'Στη λίστα')}</span></button>${silent(x) ? '' : html`<button type="button" class="n-btn n-btn--soft" data-act="n:eat" data-kind="pack" data-ref="${x.barcode}" data-amount="${st.amount}">${s('I had it', 'Το έφαγα')}</button>`}`; };
    const acts = () => { const x = cur(), better_ = st.shown === 'b';
      paint(q('[data-top]'), pair(p, !quiet && (!st.alt || v.tone === 'good'), false)); paint(q('[data-acts]'), better_ ? pair(x, true, true) : ''); q('[data-acts]').hidden = !better_;
      const line = x => { const pr = st.price[x.barcode], own = x === p; return html`<span class="n-price__v" ${own ? raw('role="status"') : ''}>${pr ? priceWords(pr) : own && st.asking ? html`<span class="n-price__w">${s('Looking for the price…', 'Ψάχνουμε την τιμή…')}</span>` : html`${s('No price recorded yet.', 'Δεν έχουμε τιμή ακόμα.')}`}</span>${own ? matchLine(st.full) : ''}<a href="/prices/?barcode=${x.barcode}">${pr ? s('All prices', 'Όλες οι τιμές') : s('Search prices', 'Ψάξε τιμές')}</a> <a href="${liveURL(x.barcode)}" target="_blank" rel="noopener noreferrer" aria-label="${s('Live prices online: opens a Google search for this barcode', 'Ζωντανές τιμές: ανοίγει αναζήτηση Google για αυτόν τον κωδικό')}">${s('Live prices', 'Ζωντανές τιμές')} ${icon('external', 14)}</a>`; };
      paint(q('[data-cprice]'), line(p)); q('[data-price]').hidden = !better_; paint(q('[data-price]'), better_ ? line(x) : '');
      paint(q('[data-shop]'), st.alt ? amazonLine(st.alt.product, marketOf(rules)) : ''); };
    const turn = which => { st.shown = which; for (const b of el.querySelectorAll('[data-act="n:show"]')) b.setAttribute('aria-checked', String(b.dataset.arg === which)); setShelf(q('[data-shelf]'), cur(), st.amount, limits, v.own); acts(); delta(); };
    const delta = () => { const d = q('[data-delta]'), no = html` <button type="button" class="n-lnk" data-act="n:notit">${u('Not a good match', 'Δεν ταιριάζει')}</button>`; if (st.shown !== 'b' || !st.alt) { d.textContent = ''; return; } const l = differences(p, st.alt.product, st.amount), w = [...l.filter(x => x.better).slice(0, 2), ...l.filter(x => !x.better).slice(0, 1)].map(x => ({ t: deltaWords(x), g: x.better })).filter(x => x.t); paint(d, stopped || quiet ? html`<span class="is-more">${icon('shield', 16)}${s('Its record does not name it. Read the package before you buy.', 'Τα στοιχεία του δεν το αναφέρουν. Διάβασε τη συσκευασία πριν το πάρεις.')}</span>${no}` : w.length ? html`${w.map(x => html`<span class="${x.g ? 'is-good' : 'is-more'}">${icon(x.g ? 'check' : 'info', 16)}${x.t}</span>`)}${no}` : html`<span class="is-good">${icon('check', 16)}${s('Better grade for the same amount', 'Καλύτερος βαθμός στην ίδια ποσότητα')}</span>${no}`); };
    build(); acts();
    on('n:amount', b => { st.amount = Number(b.dataset.arg); for (const x of el.querySelectorAll('.n-port')) x.setAttribute('aria-checked', String(x === b)); build(); acts(); delta(); });
    on('n:show', b => turn(b.dataset.arg)); on('n:learn', b => learn(p, b.dataset.arg)); on('n:why', () => { const d = q('#why'); d.open = true; d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); d.querySelector('summary').focus({ preventScroll: true }); });
    on('n:fix', () => openFix(String(p.barcode), p, { onSaved: () => dispatchEvent(new HashChangeEvent('hashchange')) })); on('n:kind', b => { if (setKind(String(p.barcode), b.dataset.arg)) dispatchEvent(new HashChangeEvent('hashchange')); }); on('n:who', b => sayFor(b.dataset.arg, p, a)); if (fix && !show.fixed) { show.fixed = true; openFix(String(p.barcode), p, { onSaved: () => { location.hash = '#/p/' + p.barcode; } }); }
    on('n:share', async () => { const l = shareLink({ path: `/p/${p.barcode}`, via: 'verdict', demo: !!demo }), text = `${name}: ${quiet || ans.pack ? `Nutri-Score ${a.grade || '?'}. ${sharedWarn(p)?.h || ''}`.replace(/\.\s*$/, '') : h}${st.alt && !st.alt.instead ? `. ${s('Better', 'Καλύτερο')}: ${named(st.alt.product)} (${st.alt.grade})` : ''}`; try { if (navigator.share) { await navigator.share({ title: name, text, url: l.url }); shareDone(l, 'native'); } else { await navigator.clipboard.writeText(`${text} ${l.url}`); shareDone(l, 'copy'); toast(s('Copied', 'Αντιγράφηκε')); } } catch {} });
    sharedOpen(p, { demo: !!demo });
    const alive = () => live() && !gone.signal.aborted;
    /* 116: the food's own price, by itself: what is known comes first, a shop still being read fills in later, and "no price" is said only when nobody is looking any more */
    const gotPrice = r => { if (!alive() || !r) return; const o = r.best || r.latest; st.full = r; st.asking = !!(r.webPending || r.livePending) && !(o?.price > 0);
      if (o?.price > 0) st.price[p.barcode] = { price: o.price, currency: o.currency || 'EUR', shop: o.retailer, date: o.date, now: !!r.best }; else delete st.price[p.barcode]; acts(); outcome(p, a, r, el); };
    const askPrice = again => (!again && early && String(p.barcode) === String(code) ? early : priceOf(String(p.barcode), { quantity: p.quantity })).then(r => gotPrice(r || { status: 'temporarily_unavailable' }));
    if (st.asking) { askPrice(false); addEventListener('foodscan:prices-updated', e => { if (e.detail?.code === String(p.barcode) && !e.detail.cheap) gotPrice(e.detail.result); }, { signal: gone.signal });
      /* "is it this one?": the answer stays on this phone and counts, without a name, for the others too */
      const say = (b, yes) => { const id = b.dataset.arg, label = b.dataset.ref || '', code = String(p.barcode); import('../prices/price-client-v83.mjs').then(c => { if (yes) c.setConfirmed(code, { id, name: label }); else { c.setConfirmed(code, null); c.setRefused(code, id); } forgetPeek(code); c.shareConfirmation(code, id, yes ? 1 : -1); st.full = null; st.asking = true; delete st.price[code]; acts(); askPrice(true); }).catch(() => {}); };
      on('n:same', b => say(b, true)); on('n:notsame', b => say(b, false));
      on('n:resame', b => { const code = String(p.barcode), id = b.dataset.arg; import('../prices/price-client-v83.mjs').then(c => { c.setConfirmed(code, null); forgetPeek(code); c.shareConfirmation(code, id, 0); st.full = null; st.asking = true; delete st.price[code]; acts(); askPrice(true); }).catch(() => {}); }); }
    (async () => {
      if (need) {
        const swap = o => { const b = q('[data-swap]'); b.hidden = !o; paint(b, o ? html`<button type="button" class="gc-swap ${o.step !== 'clear' || o.similar ? 'is-small' : ''}" data-act="n:swap">${photo(o.product)}<span><small>${o.instead ? choiceLine(o) : betterWord(o)}</small><b>${named(o.product)}</b></span>${badge(o.grade)}</button>` : ''); };
        on('n:swap', () => { turn('b'); q('.n-stage').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); q('[data-act="n:show"][data-arg="b"]')?.focus({ preventScroll: true }); });
        const pick = l => { st.alts = l; st.alt = l[0]; know(l[0].product); paint(q('[data-alt]'), html`<button type="button" role="radio" class="n-duo__b is-better ${l[0].step !== 'clear' || l[0].similar ? 'is-small' : ''}" data-act="n:show" data-arg="b" aria-checked="false">${badge(l[0].grade)}<span><small>${betterWord(l[0])}</small><b>${named(l[0].product)}</b></span></button>`); swap(l[0]); build(); acts(); };
        const look = async () => { let r; try { r = demo?.choice ? demo.choice(p) : await choice(p, { signal: gone.signal, max: 3 }); } catch { r = { state: 'unavailable', offers: [], retry: true }; } if (!alive()) return; const box = q('[data-alt]');
        const l = r.offers.length ? r.offers : r.instead || []; if (l.length) pick(l); else paint(box, r.retry ? html`<span class="n-duo__w" role="status">${whyNone(r)} <button type="button" class="n-lnk" data-act="n:look">${s('Try again', 'Δοκίμασε ξανά')}</button></span>` : GF(p) && stopped ? html`<a class="n-duo__w" href="#/s/${encodeURIComponent(GF(p))}">${s('Search: {q}', 'Ψάξε: {q}', { q: GF(p) })}</a>` : html`<span class="n-duo__w">${whyNone(r)}</span>`); };
        on('n:look', () => { paint(q('[data-alt]'), html`<span class="n-duo__w">${s('Looking for a better one…', 'Ψάχνουμε καλύτερο…')}</span>`); look(); });
        on('n:notit', () => { const x = st.alt; if (!x) return; notThis(p, x.product); const l = st.alts.filter(o => o !== x); if (l.length) { pick(l); turn('b'); } else { st.alts = []; st.alt = null; swap(null); paint(q('[data-alt]'), html`<span class="n-duo__w">${whyNone({ state: 'nothing', looked: 0 })}</span>`); build(); turn('a'); } });
        await look(); if (!alive()) return;
      }
      const codes = [...(demo ? [String(p.barcode)] : []), ...(st.alt ? [String(st.alt.product.barcode)] : [])], got = await peek(codes, gone.signal).catch(() => ({})); if (!alive()) return; if (Object.keys(got).length) { Object.assign(st.price, got); acts(); }
    })();
    return () => gone.abort();
  }
}

/** The price service's answer for one barcode (one request, shared by whoever asks). Never throws: null when it could not be asked. */
const priceOf = (code, o = {}) => import('../prices/price-client-v83.mjs').then(c => c.getPrices(String(code), o)).catch(() => null);
/** Whose price this is, when the barcode was tied to it by name or by the shopper; or the one it most likely is, with that product's own price and a yes or no. */
function matchLine(r) {
  if (!r) return ''; const b = r.best || r.latest;
  if (r.confirmed?.offers) return html`<span class="n-match"><span>${s('Price of: {n}', 'Τιμή για: {n}', { n: r.confirmed.name })}</span><button type="button" class="n-lnk" data-act="n:resame" data-arg="${r.confirmed.id}">${s('Change', 'Αλλαγή')}</button></span>`;
  if (r.named && b?.match === 'auto-name') return html`<span class="n-match"><span>${s('Price of: {n}', 'Τιμή για: {n}', { n: r.named.name })}</span><button type="button" class="n-lnk" data-act="n:notsame" data-arg="${r.named.id}">${s('Not this one', 'Δεν είναι αυτό')}</button></span>`;
  const c = r.best ? null : (r.candidates || []).find(x => x.likely && x.price > 0); if (!c) return '';
  return html`<span class="n-match is-ask"><span><small>${s('Is it this one?', 'Μήπως είναι αυτό;')}</small>${c.name}<br>${priceWords({ price: c.price, currency: 'EUR', shop: c.retailer, date: c.date, now: true })}</span><span class="n-match__b"><button type="button" class="n-btn n-btn--soft" data-act="n:same" data-arg="${c.id}" data-ref="${c.name}">${s('Yes, this one', 'Ναι, αυτό')}</button><button type="button" class="n-btn n-btn--soft" data-act="n:notsame" data-arg="${c.id}">${s('No', 'Όχι')}</button></span></span>`;
}

/* The same daily count as before (native-v83.js reportOutcome): once per product per visit, no id of any kind, never under Do Not Track or Global Privacy Control. */
const counted = globalThis.__fsCounted ||= new Set();
function outcome(p, a, r, el) {
  const code = String(p.barcode); if (counted.has(code) || !r || r.status === 'temporarily_unavailable' || (r.webPending && !r.best && !r.latest)) return; const img = el.querySelector('.n-pro__top img'); if (img && !img.complete) { img.addEventListener('load', () => outcome(p, a, r, el), { once: true }); img.addEventListener('error', () => setTimeout(() => outcome(p, a, r, el), 50), { once: true }); return; }
  counted.add(code); if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
  const grade = a.status === 'estimated' ? 'estimated' : a.grade ? 'source' : a.status === 'exempt' ? 'exempt' : 'none', price = r.best ? 'current' : r.latest ? 'older' : r.estimate ? 'estimate' : 'none';
  try { fetch('/api/prices/outcome', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ barcode: code, grade, price, photo: !!(img && img.naturalWidth > 0) }) }).catch(() => {}); } catch {}
}

/* ---- details, closed until asked ---- */
function more(p, a) {
  const n = p.nutrition || {}, facts = allergenFacts(p), rows = ['kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'], word = b => ({ low: s('little', 'λίγο'), medium: s('medium', 'μέτριο'), high: s('a lot', 'πολύ') })[b] || '';
  const al = l => l.map(k => facts.label(k)).join(', ');
  return html`<details><summary>${icon('columns', 20)}${s('The numbers on the label', 'Οι αριθμοί της ετικέτας')}</summary><div><table class="n-nums"><caption>${per(p)}</caption><tbody>${rows.map(k => { const v = n[k], b = ['fat', 'saturatedFat', 'sugars', 'salt'].includes(k) ? bandOf(p, k) : ''; return html`<tr><th scope="row">${NAME(k)}</th><td>${typeof v === 'number' ? (k === 'kcal' ? `${num(v, 0)} kcal` : grams(v)) : s('not stated', 'δεν αναφέρεται')}</td><td>${b && b !== 'unknown' ? html`<span class="n-band is-${b}">${word(b)}</span>` : ''}</td></tr>`; })}</tbody></table><p class="n-mute">${s('Little, medium, a lot: the bands of the UK food label. The data is Open Food Facts’, written by volunteers. If the package differs, the package is right.', 'Λίγο, μέτριο, πολύ: οι ζώνες της βρετανικής ετικέτας. Τα στοιχεία είναι του Open Food Facts, από εθελοντές. Αν η συσκευασία γράφει άλλα, ισχύει η συσκευασία.')}</p></div></details>
    <details><summary>${icon('leaf', 20)}${u('Allergens', 'Αλλεργιογόνα')}</summary><div>${facts.declared.length || facts.mentioned.length ? html`<p><b>${s('Contains', 'Περιέχει')}:</b> ${al([...new Set([...facts.declared, ...facts.mentioned])])}</p>` : html`<p><b>${s('Allergens: none recorded. That does not mean there are none.', 'Αλλεργιογόνα: κανένα καταγεγραμμένο. Αυτό δεν σημαίνει ότι δεν έχει.')}</b></p>`}${facts.traces.length ? html`<p><b>${s('May contain', 'Μπορεί να έχει ίχνη')}:</b> ${al(facts.traces)}</p>` : ''}<p class="n-mute">${s('For an allergy always read the package.', 'Για αλλεργία διάβαζε πάντα τη συσκευασία.')}</p></div></details>
    <details id="why"><summary>${icon('info', 20)}${a.grade ? s('Why {g}?', 'Γιατί {g};', { g: a.grade }) : s('Why no grade?', 'Γιατί δεν έχει βαθμό;')}</summary><div><div class="n-five" aria-hidden="true">${['A', 'B', 'C', 'D', 'E'].map(g => html`<span class="n-g n-g-${g} ${g === a.grade ? 'is-me' : ''}">${g}</span>`)}</div>${pointRows(a)}${a.anatomy?.why?.length ? html`<ul class="n-why">${a.anatomy.why.filter(w => w.tone === 'note' || !a.anatomy.negative?.items?.length).map(w => html`<li>${w.text}</li>`)}</ul>` : ''}<p>${s('Nutri-Score compares foods of the same kind, from A to E. Sugar, salt, saturated fat and energy lower it; fibre, protein, fruit, vegetables and pulses raise it.', 'Το Nutri-Score συγκρίνει τρόφιμα του ίδιου είδους, από A ως E. Το χαμηλώνουν η ζάχαρη, το αλάτι, τα κορεσμένα και η ενέργεια· το ανεβάζουν οι φυτικές ίνες, η πρωτεΐνη, τα φρούτα, τα λαχανικά και τα όσπρια.')} ${isDrink(p) ? s('Drinks have their own scale: only water gets an A.', 'Τα ποτά έχουν δική τους κλίμακα: μόνο το νερό παίρνει A.') : ''}</p><p><a href="/how/">${s('How we work it out', 'Πώς το υπολογίζουμε')}</a></p></div></details>
    <a class="n-line" href="#/p/${p.barcode}?full=1">${icon('sliders', 20)}<span>${s('Full report, points and comparison', 'Πλήρης αναφορά, πόντοι και σύγκριση')}</span>${icon('right', 18)}</a>
    <button type="button" class="n-line" data-act="n:share">${icon('share', 20)}<span>${s('Send it to someone', 'Στείλ’ το σε κάποιον')}</span>${icon('right', 18)}</button>
    <a class="n-line" href="https://world.openfoodfacts.org/product/${p.barcode}" target="_blank" rel="noopener noreferrer">${icon('external', 20)}<span>${s('Source: Open Food Facts', 'Πηγή: Open Food Facts')}</span>${icon('right', 18)}</a>`;
}

/* ---- a food without a barcode ---- */
export async function renderFresh(el, { id }, ctx) {
  const F = await import('./fs-foods-v119.mjs'), f = F.foodOf(id); if (!f) { location.replace('#/s/'); return () => {}; }
  const person = me(), limits = limitsFor(person), rules = profile(), hit = F.clash(f, rules), others = people().map(x => ({ n: x.name, k: F.clash(f, x) })).filter(x => x.k.length), no = hit.length > 0 || others.length > 0, c = contents(f.n, f.amount), st = { amount: f.amount }, name = freshName(f); document.title = `${name} · FoodScan`;
  const u = f.unit, fakeP = { nutrition: f.n, basis: u };
  const draw = () => { const x = contents(f.n, st.amount), por = f.plant ? st.amount / 80 : 0;
    paint(el.querySelector('[data-facts]'), html`${f.plant && !no ? html`<li><b>${f.group === 'pulse' ? '1' : num(Math.max(0.5, Math.floor(por * 2) / 2))}</b><span>${s('of the 5 fruit and vegetable portions of a day', 'από τις 5 μερίδες φρούτων και λαχανικών της ημέρας')}</span></li>` : ''}
      ${x.fiber >= 1 ? html`<li><b>${grams(x.fiber)}</b><span>${no ? s('Fibre', 'Φυτικές ίνες') : s('fibre, {p} of a day', 'φυτικές ίνες, {p} της ημέρας', { p: pct(x.fiber / limits.fiber) })}</span></li>` : ''}${x.protein >= 3 ? html`<li><b>${grams(x.protein)}</b><span>${s('protein', 'πρωτεΐνη')}</span></li>` : ''}
      <li><b>${x.salt < 0.05 ? '0' : grams(x.salt)}</b><span>${x.salt < 0.05 ? s('almost no salt', 'σχεδόν καθόλου αλάτι') : no ? s('Salt', 'Αλάτι') : s('salt, {p} of a day', 'αλάτι, {p} της ημέρας', { p: pct(x.salt / limits.salt) })}</span></li>
      ${x.sugar >= 1 ? html`<li><b>${grams(x.sugar)}</b><span>${f.free ? s('sugar, counts as added', 'ζάχαρη, μετράει σαν πρόσθετη') : f.plant ? s('sugar, inside the plant: not the kind to limit', 'ζάχαρη, μέσα στο ίδιο το τρόφιμο: όχι αυτή που περιορίζουμε') : s('sugar, the food’s own', 'ζάχαρη, του ίδιου του τροφίμου')}</span></li>` : ''}
      ${person.needs.includes('sugar') && x.carbohydrates !== null ? html`<li><b>${grams(x.carbohydrates)}</b><span>${s('carbohydrates in all', 'υδατάνθρακες συνολικά')}</span></li>` : ''}${person.kcal && x.kcal !== null ? html`<li><b>${num(x.kcal, 0)}</b><span>kcal</span></li>` : ''}`); };
  paint(el, html`<article class="n-pro n-fresh ${no ? 'n-t-stop' : 'n-t-good'}" data-ready><header class="n-fresh__top"><span class="n-fresh__art">${grocery(f.id, 124)}</span><h1 tabindex="-1">${name}</h1><p>${freshAmount(f)}, ${f.amount} ${u}</p></header>
    ${hit.length ? html`<section class="n-say"><span class="n-say__m" aria-hidden="true">${icon('x', 26)}</span><div><h2>${hit[0] === 'diet' ? s('Does not fit your diet', 'Δεν ταιριάζει στη διατροφή σου') : s('It is {what}. Not for you.', 'Έχει {what}. Όχι για σένα.', { what: listWords(hit) })}</h2><p>${s('You asked us to tell you.', 'Μας ζήτησες να σου το λέμε.')}</p></div></section>` : others.length ? html`<section class="n-say"><span class="n-say__m" aria-hidden="true">${icon('x', 26)}</span><div><h2>${s('Not for: {n}.', 'Όχι για: {n}.', { n: others.map(x => x.n).join(', ') })}</h2></div></section>` : ''}
    <ul class="n-facts" data-facts></ul>
    <div class="n-ports" role="radiogroup" aria-label="${s('Amount', 'Ποσότητα')}" ${no ? raw('hidden') : ''}>${[[0.5, s('Half', 'Μισό')], [1, freshAmount(f)], [2, s('Double', 'Διπλό')]].map(([k, w]) => html`<button type="button" role="radio" class="n-port" aria-checked="${String(k === 1)}" data-act="n:famount" data-arg="${f.amount * k}"><b>${w}</b><span>${num(f.amount * k)} ${u}</span></button>`)}</div>
    <div class="n-acts"><button type="button" class="n-btn ${no ? 'n-btn--soft' : 'n-btn--main'} ${inShop('fresh', f.id) && !inShop('fresh', f.id).done ? 'is-on' : ''}" data-act="n:list" data-kind="fresh" data-ref="${f.id}" aria-pressed="${String(!!inShop('fresh', f.id))}">${icon('plus', 20)}<span data-t data-on="${s('On your list', 'Στη λίστα σου')}" data-off="${s('Add to list', 'Στη λίστα')}">${inShop('fresh', f.id) && !inShop('fresh', f.id).done ? s('On your list', 'Στη λίστα σου') : s('Add to list', 'Στη λίστα')}</span></button>${no ? '' : html`<button type="button" class="n-btn n-btn--soft" data-act="n:eat" data-kind="fresh" data-ref="${f.id}">${s('I had it', 'Το έφαγα')}</button>`}</div>
    <p class="n-src">${s('Average values from the US food database (USDA). The real food varies.', 'Μέσες τιμές από την αμερικανική βάση τροφίμων (USDA). Το πραγματικό τρόφιμο διαφέρει λίγο.')} <a href="${F.fdcURL(f)}" target="_blank" rel="noopener noreferrer">${s('See the record', 'Δες την εγγραφή')} ${icon('external', 14)}</a></p></article>`);
  on('n:famount', b => { st.amount = Number(b.dataset.arg); for (const x of el.querySelectorAll('.n-port')) x.setAttribute('aria-checked', String(x === b)); draw(); }); draw(); return () => {};
}
