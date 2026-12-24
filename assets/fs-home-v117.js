/* Start: one thing to do (scan), one thing to say (what matters to you), and for people who came back, what they left here. */
import { j as history } from './chunk-JOUXBJOG-v117.js';
import { html, raw, s, u, num, badge, photo, packRow, on, icon, paint, know, addBtn, sheet, title, toast } from './fs-ui-v117.js';
import { me, setMe, profile, shop, entries, knows, today, exportAll } from './fs-store-v117.mjs';
import { dayTotals, limitsFor, cleanMe } from './fs-core-v117.mjs';
import { food, cube } from './fs-art-v117.mjs';
import { allergyGrid } from './fs-me-parts-v117.js';
import { usualRows, wireUsual } from './fs-usual-v117.js';
import { rowLine, flagSlot, fillFlags } from './fs-answer-v117.js';
import { credit, guideLines, guideLinks, saveCopy } from './fs-links-v117.mjs';

/* Four real foods to try, two that surprise. Letters as Open Food Facts reports them (read 23 Dec 2026); the food's own screen always reads the live record. */
const IMG = 'https://images.openfoodfacts.org/images/products/';
export const TRY = [
  { barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', grade: 'E', image: IMG + '301/762/042/2003/front_en.879.200.jpg' },
  { barcode: '5449000000996', name: 'Coca-Cola', brand: 'Coca-Cola', grade: 'E', image: IMG + '544/900/000/0996/front_en.1129.200.jpg' },
  { barcode: '8076800195057', name: 'Spaghetti', brand: 'Barilla', grade: 'A', image: IMG + '807/680/019/5057/front_en.3881.200.jpg' },
  { barcode: '5000157024671', name: 'Baked Beans', brand: 'Heinz', grade: 'A', image: IMG + '500/015/702/4671/front_en.459.200.jpg' }
];
const P = { salt: '<path d="M7 9h10l2.500 13c.2 1.200-.6 2-1.800 2H6.300c-1.200 0-2-.8-1.800-2z" fill="#fff" stroke="#8D9B94" stroke-width="1.200"/><path d="M7 9c0-4 2-6 5-6s5 2 5 6z" fill="#8D9B94"/><path d="M10 6h.01M12 5h.01M14 6h.01" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>', child: '<circle cx="12" cy="13" r="9.500" fill="#F6C9A0"/><path d="M2.600 12C3 6 7 3 12 3s9 3 9.400 9c-3-1-5-3-6-5-2 3-7 5-12.800 5z" fill="#7A4A24"/><path d="M9 14.500v.01M15 14.500v.01" stroke="#3A2413" stroke-width="2.400" stroke-linecap="round"/><path d="M9 18c2 1.600 4 1.600 6 0" fill="none" stroke="#3A2413" stroke-width="1.500" stroke-linecap="round"/>' };
export const NEED = () => [['allergy', food('walnuts', 26), s('Allergy', 'Αλλεργία')], ['salt', `<svg viewBox="0 0 24 26">${P.salt}</svg>`, s('Blood pressure', 'Πίεση')], ['sugar', `<svg viewBox="0 0 24 26">${cube(1)}</svg>`, s('Sugar, diabetes', 'Ζάχαρη, διαβήτης')], ['weight', food('lettuce', 26), s('Weight', 'Βάρος')], ['muscle', food('egg', 26), s('Muscle', 'Μυς')], ['child', `<svg viewBox="0 0 24 26">${P.child}</svg>`, s('Child', 'Παιδί')]];
const chips = () => { const m = me(), p = profile(); return html`${NEED().map(([k, ic, w]) => { const isOn = k === 'allergy' ? p.avoids.length > 0 : m.needs.includes(k); return html`<button type="button" class="n-chip ${isOn ? 'is-on' : ''}" data-act="${k === 'allergy' ? 'n:allergy' : 'n:need'}" data-arg="${k}" ${k === 'allergy' ? '' : raw(`aria-pressed="${isOn}"`)}>${isOn ? icon('check', 18) : raw(ic)}${w}${k === 'allergy' && isOn ? html` <b>${p.avoids.length}</b>` : ''}</button>`; })}`; };

/* The first opening shows the thing itself: three real cereals from Greek shelves come under the camera and take their places. Letters as Open Food Facts reports them (read 23 Dec 2026). */
const SHELF = [['A', IMG + '520/102/486/5353/front_el.14.400.jpg', 'Quaker'], ['D', IMG + '520/105/908/9496/front_el.4.400.jpg', 'Φυτρο'], ['E', IMG + '520/104/984/0168/front_en.16.400.jpg', 'Cocoa Bites']];
const first = () => html`<a class="d-first" href="#/scan"><span class="d-first__cam"><picture><source media="(min-width:900px)" srcset="/assets/editorial-groceries-wide-v1.webp"><img src="/assets/editorial-groceries-small-v1.webp" alt="" width="520" height="390" fetchpriority="high"></picture><i class="d-first__beam" aria-hidden="true"></i></span>
    <span class="d-first__h"><h1>${u('Which one should I take?', 'Ποιο να πάρω;')}</h1></span>
    <span class="d-shelf is-many" aria-hidden="true">${SHELF.map(([g, src, name], i) => html`<span class="d-item ${i ? '' : 'is-best'}"><span class="d-item__p"><img src="${src}" alt="" referrerpolicy="no-referrer" crossorigin="anonymous"><i><b>${name}</b></i></span><span class="d-tag"><b>${i + 1}</b>${badge(g)}</span></span>`)}</span>
    <span class="d-rail d-t-good">${icon('check', 26)}<b>${u('The best of the three', 'Το καλύτερο από τα τρία')}</b></span>
    <span class="d-first__b"><p>${u('Move the camera along the shelf. They line up, and you see why.', 'Πέρασε την κάμερα από το ράφι. Μπαίνουν στη σειρά, και βλέπεις γιατί.')}</p><span class="n-btn n-btn--main">${icon('scan', 24)}${u('Open the camera', 'Άνοιξε την κάμερα')}</span></span></a>`;
const tries = () => TRY.map(p => html`<li><a href="#/p/${p.barcode}">${photo(p)}<b>${p.name}</b>${badge(p.grade)}${flagSlot(p.barcode)}</a></li>`);
export function renderHome(el) {
  const back = history(), list = shop().filter(i => !i.done), all = entries(), day = all.filter(e => e.day === today()), old = back.length > 0 || list.length > 0 || all.length > 0, t = dayTotals(day), lim = limitsFor(me()), goal = Math.round(lim.plants / 80);
  back.slice(0, 5).forEach(h => know(h.product));
  paint(el, html`<div class="n-home ${old ? 'is-back' : ''}">
    ${old ? html`<a class="n-hero" href="#/scan" aria-label="${s('Scan a product', 'Σκάναρε ένα προϊόν')}"><picture><source media="(min-width:900px)" srcset="/assets/editorial-groceries-wide-v1.webp"><img src="/assets/editorial-groceries-small-v1.webp" alt="" width="520" height="390" fetchpriority="high"></picture><span class="n-hero__f" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span>
      <span class="n-hero__t"><h1>${old ? s('What are you holding?', 'Τι κρατάς στο χέρι;') : s('Is it good for you?', 'Είναι καλό για σένα;')}</h1>${old ? '' : html`<p>${s('Scan a food. Get a plain answer and a better choice.', 'Σκάναρε ένα τρόφιμο. Πάρε καθαρή απάντηση και μια καλύτερη επιλογή.')}</p>`}</span>
      <span class="n-btn n-btn--main n-hero__b">${icon('scan', 24)}${s('Scan a product', 'Σκάναρε ένα προϊόν')}</span></a>` : first()}
    <form class="n-find" data-find role="search"><label class="sr" for="hq">${s('Search a food', 'Ψάξε ένα τρόφιμο')}</label>${icon('search', 22)}<input id="hq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${s('Or write it: yogurt, apple…', 'Ή γράψ’ το: γιαούρτι, μήλο…')}"><button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 22)}</button></form>
    ${old ? html`<nav class="n-two" aria-label="${s('Your day and your list', 'Η μέρα και η λίστα σου')}"><a href="#/choices"><b>${num(list.length)}</b><span>${s('left to buy', 'για αγορά')}</span></a><a href="#/day"><b>${num(t.portions)}<small>/${goal}</small></b><span>${s('fruit and veg today', 'φρούτα, λαχανικά σήμερα')}</span></a></nav>` : ''}
    <div data-usual>${usualRows({ max: 4 })}</div>
    ${old && back.length ? html`<section><h2>${s('You looked at', 'Τα τελευταία που είδες')}</h2><ul class="n-rows">${back.slice(0, 4).map(h => packRow(h.product, { flag: rowLine(h.product), end: addBtn('pack', h.product.barcode, title(h.product)) }))}</ul><a class="n-line" href="#/choices?t=mine">${icon('clock', 20)}<span>${s('All of them', 'Όλα')}</span>${icon('right', 18)}</a></section>` : ''}
    <section class="n-need"><h2>${s('What should we watch for you?', 'Τι να προσέχουμε για σένα;')}</h2><div class="n-chips" data-chips>${chips()}</div><p class="n-mute" data-said>${knows() ? s('Every answer now looks at this first. It stays on this device.', 'Κάθε απάντηση κοιτάει πρώτα αυτά. Μένουν στη συσκευή σου.') : s('Tap what matters. It stays on this device.', 'Πάτα ό,τι σε νοιάζει. Μένει στη συσκευή σου.')}</p></section>
    ${old ? '' : html`<section><h2>${s('Or try one of these', 'Ή δοκίμασε ένα από αυτά')}</h2><ul class="n-try" data-try>${tries()}</ul>${credit()}</section>`}
    <section class="n-keep"><a class="n-line" href="/prices/">${icon('columns', 20)}<span>${s('Supermarket prices', 'Τιμές σούπερ μάρκετ')}</span>${icon('right', 18)}</a>${old ? html`<button type="button" class="n-line" data-act="me:save">${icon('bookmark', 20)}<span>${s('Save a copy', 'Κράτα αντίγραφο')}</span>${icon('right', 18)}</button>` : ''}</section>
    <section class="n-guides"><h2>${s('Good to read', 'Αξίζει να διαβάσεις')}</h2><div>${guideLines(['nutella', 'scanner', 'calculators', 'plan'])}</div></section>
    <footer class="n-foot"><a href="/how/">${s('How the grade is worked out', 'Πώς βγαίνει ο βαθμός')}</a><a href="/challenge/">${s('Food challenge', 'Πρόκληση τροφίμων')}</a><a href="https://gearuptofit.com/" target="_blank" rel="noopener">GearUpToFit.com</a>${guideLinks(['vegan', 'halfMarathon', 'keto', 'supplements'])}<p>${s('Free, no account. Information from labels, not medical advice. Food data: Open Food Facts (ODbL).', 'Δωρεάν, χωρίς λογαριασμό. Πληροφορίες από ετικέτες, όχι ιατρική συμβουλή. Δεδομένα: Open Food Facts (ODbL).')}</p></footer></div>`);
  wireUsual(() => { const b = el.querySelector('[data-usual]'); if (b) { paint(b, usualRows({ max: 4 })); fillFlags(b); } }); fillFlags(el);
  const redo = () => { const t = el.querySelector('[data-try]'); if (t) { paint(t, html`${tries()}`); fillFlags(t); } const c = el.querySelector('[data-chips]'); if (c) paint(c, chips()); const q = el.querySelector('[data-said]'); if (q && knows()) q.textContent = s('Every answer now looks at this first. It stays on this device.', 'Κάθε απάντηση κοιτάει πρώτα αυτά. Μένουν στη συσκευή σου.'); };
  on('n:need', b => { const k = b.dataset.arg, m = me(), has = m.needs.includes(k); setMe({ needs: has ? m.needs.filter(x => x !== k) : [...m.needs, k] }); redo(); el.querySelector(`[data-arg="${k}"]`)?.focus(); if (k === 'child' && !has) askAge(); });
  on('me:save', () => { saveCopy(exportAll()); toast(s('Copy saved in your downloads', 'Το αντίγραφο είναι στις λήψεις σου')); });
  on('n:allergy', () => { sheet(s('What do you avoid?', 'Τι αποφεύγεις;'), allergyGrid()); });
  const heard = e => { if (['me', 'profile'].includes(e.detail)) redo(); }; addEventListener('fs:next', heard);
  el.onsubmit = e => { if (!e.target.matches('[data-find]')) return; e.preventDefault(); const q = e.target.querySelector('input').value.trim(), d = q.replace(/\s/g, ''); if (/^(\d{8}|\d{12,14})$/.test(d)) location.hash = '#/p/' + d; else location.hash = q ? '#/s/' + encodeURIComponent(q) : '#/s/'; };
  return () => { removeEventListener('fs:next', heard); el.onsubmit = null; };
}
export function askAge() {
  const m = cleanMe(me());
  sheet(s('How old is the child?', 'Πόσων χρονών είναι το παιδί;'), html`<p class="n-mute">${s('Children need less salt and sugar. The limits change with age.', 'Τα παιδιά χρειάζονται λιγότερο αλάτι και ζάχαρη. Τα όρια αλλάζουν με την ηλικία.')}</p><div class="n-opts">${['2-3', '4-6', '7-10', '11+'].map(a => html`<button type="button" class="n-opt ${m.age === a ? 'is-on' : ''}" data-act="n:age" data-arg="${a}"><b>${a === '11+' ? s('11 and over', '11 και πάνω') : s('{a} years', '{a} χρονών', { a: a.replace('-', '–') })}</b></button>`)}</div>`);
}
