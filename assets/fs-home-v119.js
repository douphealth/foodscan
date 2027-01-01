/* Start: the shelf that follows the person (fs-first), the search, and for people who came back, what they left here. 111.1: the shelf is there for everybody; in 111.0 people who came back still got the picture of 110. */
import { typed, long } from './fs-digits-v119.mjs';
import { j as history } from './chunk-JOUXBJOG-v119.js';
import { html, raw, s, u, num, badge, photo, packRow, on, icon, paint, know, addBtn, sheet, title, toast } from './fs-ui-v119.js';
import { me, profile, shop, entries, today, exportAll } from './fs-store-v119.mjs';
import { dayTotals, limitsFor, cleanMe, searchWords } from './fs-core-v119.mjs';
import { food, cube } from './fs-art-v119.mjs';
import { usualRows, wireUsual } from './fs-usual-v119.js';
import { rowLine, flagSlot, fillFlags } from './fs-answer-v119.js';
import { credit, guideLines, guideLinks, saveCopy } from './fs-links-v119.mjs';
import { firstShelf } from './fs-first-v119.js';
import { bestTeaser } from './fs-best-teaser-v119.js';
import { k as marketOf } from './chunk-TTXUOT36-v119.js';

/* Four real foods to try, two that surprise. Letters as Open Food Facts reports them (read 23 Dec 2026); the food's own screen always reads the live record. */
export const TRY = [
  { barcode: '3017620422003', pic: '/assets/packs/try-3017620422003.webp?v=1121', name: 'Nutella', brand: 'Ferrero', grade: 'E',},
  { barcode: '5449000000439', pic: '/assets/packs/try-5449000000439.webp?v=1121', name: 'Coca-Cola', brand: 'Coca-Cola', grade: 'E',},
  { barcode: '8076800195057', pic: '/assets/packs/try-8076800195057.webp', name: 'Spaghetti', brand: 'Barilla', grade: 'A',},
  { barcode: '5000157024671', pic: '/assets/packs/try-5000157024671.webp?v=1121', name: 'Baked Beans', brand: 'Heinz', grade: 'A',}
];
const P = { heart: '<path d="M12 22.500C5 17.500 2.500 13.500 2.500 9.500 2.500 6.400 4.800 4.200 7.500 4.200c1.900 0 3.500 1 4.500 2.700 1-1.700 2.600-2.700 4.500-2.700 2.700 0 5 2.200 5 5.300 0 4-2.500 8-9.500 13z" fill="#E4572E"/><path d="M6.300 9.800c0-1.500.8-2.500 2-2.700" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>', salt: '<path d="M7 9h10l2.500 13c.2 1.200-.6 2-1.800 2H6.300c-1.200 0-2-.8-1.800-2z" fill="#fff" stroke="#8D9B94" stroke-width="1.200"/><path d="M7 9c0-4 2-6 5-6s5 2 5 6z" fill="#8D9B94"/><path d="M10 6h.01M12 5h.01M14 6h.01" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>', child: '<circle cx="12" cy="13" r="9.500" fill="#F6C9A0"/><path d="M2.600 12C3 6 7 3 12 3s9 3 9.400 9c-3-1-5-3-6-5-2 3-7 5-12.800 5z" fill="#7A4A24"/><path d="M9 14.500v.01M15 14.500v.01" stroke="#3A2413" stroke-width="2.400" stroke-linecap="round"/><path d="M9 18c2 1.600 4 1.600 6 0" fill="none" stroke="#3A2413" stroke-width="1.500" stroke-linecap="round"/>' };
export const NEED = () => [['allergy', food('walnuts', 26), s('Allergy', 'Αλλεργία')], ['salt', `<svg viewBox="0 0 24 26">${P.salt}</svg>`, s('Blood pressure', 'Πίεση')], ['sugar', `<svg viewBox="0 0 24 26">${cube(1)}</svg>`, s('Sugar, diabetes', 'Ζάχαρη, διαβήτης')], ['heart', `<svg viewBox="0 0 24 26">${P.heart}</svg>`, u('Cholesterol', 'Χοληστερίνη')], ['weight', food('lettuce', 26), s('Weight', 'Βάρος')], ['muscle', food('egg', 26), s('Muscle', 'Μυς')], ['child', `<svg viewBox="0 0 24 26">${P.child}</svg>`, s('Child', 'Παιδί')]];

const tries = () => TRY.map(p => html`<li><a href="#/p/${p.barcode}"><span class="n-ph"><img src="${p.pic}" alt="" width="150" height="150" loading="lazy" decoding="async"></span><b>${p.name}</b>${badge(p.grade)}${flagSlot(p.barcode)}</a></li>`);
export function renderHome(el) {
  const back = history(), list = shop().filter(i => !i.done), all = entries(), day = all.filter(e => e.day === today()), old = back.length > 0 || list.length > 0 || all.length > 0, t = dayTotals(day), lim = limitsFor(me()), goal = Math.round(lim.plants / 80);
  back.slice(0, 5).forEach(h => know(h.product));
  paint(el, html`<div class="n-home ${old ? 'is-mine' : ''}">
    <div data-first class="f-wrap"></div>
    <form class="n-find" data-find role="search"><label class="sr" for="hq">${s('Search a food', 'Ψάξε ένα τρόφιμο')}</label>${icon('search', 22)}<input id="hq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${s('Or write it: yogurt, apple…', 'Ή γράψ’ το: γιαούρτι, μήλο…')}"><button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 22)}</button></form>
    ${old ? html`<nav class="n-two" aria-label="${s('Your day and your list', 'Η μέρα και η λίστα σου')}"><a href="#/choices"><b>${num(list.length)}</b><span>${s('left to buy', 'για αγορά')}</span></a>${entries().length ? html`<a href="#/day"><b>${num(t.portions)}<small>/${goal}</small></b><span>${s('fruit and veg today', 'φρούτα, λαχανικά σήμερα')}</span></a>` : html`<a href="#/day"><b>${icon('calendar', 24)}</b><span>${s('My day', 'Η μέρα μου')}</span></a>`}</nav>` : ''}
    <div data-usual>${usualRows({ max: 4 })}</div>
    ${bestTeaser()}
    ${old && back.length ? html`<section><h2>${s('You looked at', 'Τα τελευταία που είδες')}</h2><ul class="n-rows">${back.slice(0, 4).map(h => packRow(h.product, { flag: rowLine(h.product), end: addBtn('pack', h.product.barcode, title(h.product)) }))}</ul><a class="n-line" href="#/choices?t=mine">${icon('clock', 20)}<span>${s('All of them', 'Όλα')}</span>${icon('right', 18)}</a></section>` : ''}
    ${old ? '' : html`<section><h2>${s('Or try one of these', 'Ή δοκίμασε ένα από αυτά')}</h2><ul class="n-try" data-try>${tries()}</ul>${credit()}</section>`}
    <section class="n-keep"><a class="n-line" href="/prices/">${icon('columns', 20)}<span>${s('Supermarket prices', 'Τιμές σούπερ μάρκετ')}</span>${icon('right', 18)}</a>${old ? html`<button type="button" class="n-line" data-act="me:save">${icon('bookmark', 20)}<span>${s('Save a copy', 'Κράτα αντίγραφο')}</span>${icon('right', 18)}</button>` : ''}</section>
    <section class="n-guides"><h2>${s('Good to read', 'Αξίζει να διαβάσεις')}</h2><div>${guideLines(['nutella', 'scanner', 'calculators', 'plan'])}</div></section>
    <footer class="n-foot"><a href="/how/">${s('How the grade is worked out', 'Πώς βγαίνει ο βαθμός')}</a><a href="/credits/">${s('Where the data comes from', 'Από πού είναι τα δεδομένα')}</a><a href="/challenge/">${s('Food challenge', 'Πρόκληση τροφίμων')}</a><a href="https://gearuptofit.com/" target="_blank" rel="noopener">GearUpToFit.com</a>${guideLinks(['vegan', 'halfMarathon', 'keto', 'supplements'])}<p>${s('Free, no account. Information from labels, not medical advice. Food data: Open Food Facts (ODbL).', 'Δωρεάν, χωρίς λογαριασμό. Πληροφορίες από ετικέτες, όχι ιατρική συμβουλή. Δεδομένα: Open Food Facts (ODbL).')}</p></footer></div>`);
  wireUsual(() => { const b = el.querySelector('[data-usual]'); if (b) { paint(b, usualRows({ max: 4 })); fillFlags(b); } }); fillFlags(el);
  const first = firstShelf(el.querySelector('[data-first]'), { askAge });
  /* 112.0.3: with larger letters (the phone's or the app's own setting) the shelf is longer than the screen and the search stood under the bar at the bottom. Then the search comes first, really first, so that Tab and a screen reader meet it there too. */
  const fit = () => {
    const f = el.querySelector('.n-find'), w = el.querySelector('.f-wrap'), bar = document.querySelector('.n-dock'); if (!f || !w || f.contains(document.activeElement)) return; const is = f.nextElementSibling === w, large = parseFloat(getComputedStyle(document.documentElement).fontSize) > 17;
    const end = (is ? w : f).getBoundingClientRect().bottom + (el.closest('#view') || el).scrollTop, up = large && end > (bar?.offsetHeight ? bar.getBoundingClientRect().top : innerHeight); if (up !== is) up ? w.before(f) : w.after(f); el.querySelector('.n-home')?.classList.toggle('is-up', up);
  };
  fit(); let wide = innerWidth; const turned = () => { if (innerWidth !== wide) { wide = innerWidth; fit(); } }; addEventListener('resize', turned);
  const redo = () => { first(); fit(); const t = el.querySelector('[data-try]'); if (t) { paint(t, html`${tries()}`); fillFlags(t); } };
  on('me:save', () => { saveCopy(exportAll()); toast(s('Copy saved in your downloads', 'Το αντίγραφο είναι στις λήψεις σου')); });
  const heard = e => { if (['me', 'profile'].includes(e.detail)) redo(); }; addEventListener('fs:next', heard);
  /* only now is the country's search file fetched; at a short stop in the word (112.0.4), in Greece, also the files with its first foods, so that Enter shows them at once */
  const hq = el.querySelector('#hq'), ready = q => import('./fs-find-v119.mjs').then(m => m.warmSearch(marketOf(profile()), q)).catch(() => {}); let pause = 0;
  hq?.addEventListener('focus', () => ready(), { once: true }); hq?.addEventListener('input', () => { clearTimeout(pause); const q = hq.value.trim(); if (q.length > 2 && !typed(q)) pause = setTimeout(() => ready(searchWords(q)), 400); });
  el.onsubmit = e => { if (!e.target.matches('[data-find]')) return; e.preventDefault(); const q = e.target.querySelector('input').value.trim(), d = typed(q); if (long(d)) location.hash = '#/p/' + d; else location.hash = q ? '#/s/' + encodeURIComponent(q) : '#/s/'; };
  return () => { clearTimeout(pause); removeEventListener('fs:next', heard); removeEventListener('resize', turned); el.onsubmit = null; };
}
export function askAge() {
  const m = cleanMe(me());
  sheet(s('How old is the child?', 'Πόσων χρονών είναι το παιδί;'), html`<p class="n-mute">${s('Children need less salt and sugar. The limits change with age.', 'Τα παιδιά χρειάζονται λιγότερο αλάτι και ζάχαρη. Τα όρια αλλάζουν με την ηλικία.')}</p><div class="n-opts">${['2-3', '4-6', '7-10', '11+'].map(a => html`<button type="button" class="n-opt ${m.age === a ? 'is-on' : ''}" data-act="n:age" data-arg="${a}"><b>${a === '11+' ? s('11 and over', '11 και πάνω') : s('{a} years', '{a} χρονών', { a: a.replace('-', '–') })}</b></button>`)}</div>`);
}
