/* The first screen says what FoodScan does by showing it: three real packs, a letter under each, the one to take. Then the two ways in, and what one scan answers. */
import { typed, long } from './fs-digits-v119.mjs';
import { j as history } from './chunk-JOUXBJOG-v119.js';
import { html, raw, s, u, num, badge, photo, packRow, on, icon, paint, know, addBtn, sheet, title, toast } from './fs-ui-v119.js';
import { me, profile, shop, entries, today, exportAll } from './fs-store-v119.mjs';
import { dayTotals, limitsFor, cleanMe, searchWords, half, CUBE } from './fs-core-v119.mjs';
import { grocery } from './fs-grocery-v119.js';
import { food, cube } from './fs-art-v119.mjs';
import { usualRows, wireUsual } from './fs-usual-v119.js';
import { rowLine, flagSlot, fillFlags } from './fs-answer-v119.js';
import { credit, guideLines, guideLinks, saveCopy } from './fs-links-v119.mjs';
import { firstShelf, shelfPacks, shelfEnd, shelfNow } from './fs-first-v119.js';
import { bestTeaser } from './fs-best-teaser-v119.js';
import { k as marketOf } from './chunk-TTXUOT36-v119.js';

import { TRY } from './fs-local-v119.mjs';
export { TRY };
const P = { heart: '<path d="M12 22.500C5 17.500 2.500 13.500 2.500 9.500 2.500 6.400 4.800 4.200 7.500 4.200c1.900 0 3.500 1 4.500 2.700 1-1.700 2.600-2.700 4.500-2.700 2.700 0 5 2.200 5 5.300 0 4-2.500 8-9.500 13z" fill="#E4572E"/><path d="M6.300 9.800c0-1.500.8-2.500 2-2.700" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>', salt: '<path d="M7 9h10l2.500 13c.2 1.200-.6 2-1.800 2H6.300c-1.200 0-2-.8-1.800-2z" fill="#fff" stroke="#8D9B94" stroke-width="1.200"/><path d="M7 9c0-4 2-6 5-6s5 2 5 6z" fill="#8D9B94"/><path d="M10 6h.01M12 5h.01M14 6h.01" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>', child: '<circle cx="12" cy="13" r="9.500" fill="#F6C9A0"/><path d="M2.600 12C3 6 7 3 12 3s9 3 9.400 9c-3-1-5-3-6-5-2 3-7 5-12.800 5z" fill="#7A4A24"/><path d="M9 14.500v.01M15 14.500v.01" stroke="#3A2413" stroke-width="2.400" stroke-linecap="round"/><path d="M9 18c2 1.600 4 1.600 6 0" fill="none" stroke="#3A2413" stroke-width="1.500" stroke-linecap="round"/>' };
export const NEED = () => [['allergy', food('walnuts', 26), s('Allergy', 'Αλλεργία')], ['salt', `<svg viewBox="0 0 24 26">${P.salt}</svg>`, s('Blood pressure', 'Πίεση')], ['sugar', `<svg viewBox="0 0 24 26">${cube(1)}</svg>`, s('Sugar, diabetes', 'Ζάχαρη, διαβήτης')], ['heart', `<svg viewBox="0 0 24 26">${P.heart}</svg>`, u('Cholesterol', 'Χοληστερίνη')], ['weight', food('lettuce', 26), s('Weight', 'Βάρος')], ['muscle', food('egg', 26), s('Muscle', 'Μυς')], ['child', `<svg viewBox="0 0 24 26">${P.child}</svg>`, s('Child', 'Παιδί')]];

/* With larger text the phone shows scan and search before the shelf; then they also come first in the page, for the keyboard and for a screen reader. */
const shelf = items => html`<div class="f-shelf" data-shelf>${shelfPacks(items)}${shelfEnd}</div>`, large = () => !!document.documentElement.dataset.big;
export const welcome = (items = shelfNow()) => html`<section class="welcome" aria-labelledby="welcome-title">
  <div class="welcome-text">
    <h1 id="welcome-title"><span>${u('Scan the barcode.', 'Σκάναρε το barcode.')}</span> <span>${u('See which one to buy.', 'Δες ποιο να πάρεις.')}</span></h1>
    <p>${u('A grade from A to E, the sugar, the allergens and, where we have them, the prices.', 'Βαθμός από A έως E, ζάχαρη, αλλεργιογόνα και, όπου υπάρχουν, τιμές.')}</p>
  </div>
  ${large() ? '' : shelf(items)}
  <div class="welcome-actions">
    <a class="n-btn n-btn--main" href="#/scan">${icon('scan', 24)}<span>${u('Scan barcode', 'Σάρωση barcode')}</span></a>
    <form class="n-find" data-find role="search">
      <label class="sr" for="hq">${u('Or type a food', 'Ή γράψε ένα τρόφιμο')}</label>
      ${icon('search', 20)}<input id="hq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${u('Or type a food', 'Ή γράψε ένα τρόφιμο')}">
      <button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 19)}</button>
    </form>
  </div>
  ${large() ? shelf(items) : ''}
  <p class="welcome-trust">${icon('shield', 17)}<span>${u('Free, no account.', 'Δωρεάν, χωρίς εγγραφή.')}</span> <a href="/credits/"><span>${u('Data: Open Food Facts', 'Στοιχεία: Open Food Facts')}</span></a></p>
  <div class="welcome-who" data-first></div>
</section>`;
/* What one scan answers, each with the thing itself and not with a symbol: the letters, the sugar of the sweetest of the three packs in cubes, the foods people avoid, a price label.
 * Every card opens the place where the answer stands. */
const answers = items => {
  const best = items.find(x => x.grade === 'A' || x.grade === 'B') || items[0], sweet = [...items].sort((a, b) => b.product.nutrition.sugars - a.product.nutrition.sugars)[0], n = half(sweet.product.nutrition.sugars / CUBE), whole = Math.round(n);
  const card = (href, art, h, p) => html`<li><a href="${href}"><span class="ask-art" aria-hidden="true">${art}</span><span><b>${h}</b><small>${p}</small></span>${icon('right', 18)}</a></li>`;
  return html`<section class="asks"><h2>${u('One scan, four answers', 'Μία σάρωση, τέσσερις απαντήσεις')}</h2><ul>
    ${card('#/p/' + best.product.barcode, html`<span class="ask-abc">${['A', 'B', 'C', 'D', 'E'].map(g => html`<i class="n-g-${g} ${g === best.grade ? 'is-on' : ''}">${g}</i>`)}</span>`, u('Is it good?', 'Είναι καλό;'), u('A is the best, E the lowest. With the reason in one line.', 'Το A είναι το καλύτερο, το E το χειρότερο. Με τον λόγο σε μία γραμμή.'))}
    ${card('#/p/' + sweet.product.barcode, html`<span class="ask-cubes">${Array.from({ length: Math.min(whole, 10) }, () => raw(`<svg viewBox="0 0 24 26">${cube(1)}</svg>`))}</span>`, u('What is in it?', 'Τι έχει μέσα;'), u('{n}: {c} sugar cubes in 100 g.', '{n}: {c} κύβοι ζάχαρη στα 100 g.', { n: sweet.product.name, c: num(whole, 0) }))}
    ${card('#/me?t=allergy', html`<span class="ask-food">${['milk', 'egg', 'walnuts'].map(k => grocery(k, 52))}</span>`, u('Can I eat it?', 'Κάνει για μένα;'), u('Say once what you avoid. Every scan looks for it first.', 'Πες μία φορά τι αποφεύγεις. Κάθε σάρωση το ψάχνει πρώτο.'))}
    ${card('/prices/', html`<span class="ask-tag">${icon('tag', 30)}</span>`, u('Where is it cheaper?', 'Πού είναι πιο φθηνό;'), u('Supermarket prices with their date, where we have them.', 'Τιμές σούπερ μάρκετ με την ημερομηνία τους, όπου υπάρχουν.'))}
  </ul></section>`;
};
const shortcuts = (left, t, goal) => html`<nav class="tasks" aria-label="${s('Your day and your list', 'Η μέρα και η λίστα σου')}">
  <a href="/prices/"><span>${icon('tag', 23)}</span><div><b>${u('Compare prices', 'Σύγκριση τιμών')}</b><small>${u('Check supermarket prices', 'Βρες τιμές σούπερ μάρκετ')}</small></div>${icon('right', 18)}</a>
  <a href="#/choices"><span>${icon('basket', 23)}</span><div><b>${u('My shopping list', 'Λίστα αγορών')}</b><small>${left ? html`${num(left)} ${s('left to buy', 'για αγορά')}` : u('Add items as you shop', 'Πρόσθεσε ό,τι χρειάζεσαι')}</small></div>${icon('right', 18)}</a>
  <a href="#/day"><span>${icon('calendar', 23)}</span><div><b>${s('My day', 'Η μέρα μου')}</b><small>${t.n ? html`${num(t.portions)}/${goal} ${s('fruit and veg today', 'φρούτα, λαχανικά σήμερα')}` : u('Log a meal', 'Κατέγραψε τι έφαγες')}</small></div>${icon('right', 18)}</a>
</nav>`;
const tries = () => TRY.map(p => html`<li><a href="#/p/${p.barcode}">
  <span class="n-ph"><img data-preview="${p.pic}" alt="" width="150" height="150" loading="lazy" decoding="async" fetchpriority="low"></span>
  <span class="try-name"><b>${p.name}</b><small>${p.brand}</small>${flagSlot(p.barcode)}</span>${badge(p.grade)}</a></li>`);
export function renderHome(el) {
  const back = history(), list = shop().filter(i => !i.done), all = entries(), shelf = shelfNow(), day = all.filter(e => e.day === today()), old = back.length > 0 || list.length > 0 || all.length > 0, t = dayTotals(day), lim = limitsFor(me()), goal = Math.round(lim.plants / 80);
  back.slice(0, 5).forEach(h => know(h.product));
  paint(el, html`<div class="n-home ${old ? 'is-mine' : ''}">
    ${welcome(shelf)}
    ${old ? html`<div data-tasks>${shortcuts(list.length, t, goal)}</div>` : ''}
    ${old && back.length ? html`<section class="recent"><div class="section-title"><h2>${s('You looked at', 'Τα τελευταία που είδες')}</h2><a href="#/choices?t=mine">${s('All of them', 'Όλα')}${icon('right', 17)}</a></div>
      <ul class="n-rows">${back.slice(0, 4).map(h => packRow(h.product, { flag: rowLine(h.product), end: addBtn('pack', h.product.barcode, title(h.product)) }))}</ul></section>` : ''}
    <div data-usual>${usualRows({ max: 4 })}</div>
    ${old ? '' : answers(shelf)}
    ${bestTeaser()}
    ${old && back.length ? '' : html`<section class="examples"><div class="section-title"><h2>${u('Try a product', 'Δοκίμασε ένα προϊόν')}</h2><a href="#/demo">${icon('play', 16)}${u('See an example scan', 'Δες παράδειγμα σάρωσης')}</a></div><ul class="n-try" data-try>${tries()}</ul>${credit()}</section>`}
    ${old ? html`<section class="n-keep"><button type="button" class="n-line" data-act="me:save">${icon('bookmark', 20)}<span>${s('Save a copy', 'Κράτα αντίγραφο')}</span>${icon('right', 18)}</button></section>` : ''}
    <section class="n-guides"><h2>${s('Good to read', 'Αξίζει να διαβάσεις')}</h2><div>${guideLines(['nutella', 'scanner', 'calculators', 'plan'])}</div></section>
    <footer class="n-foot"><a href="/how/">${s('How the grade is worked out', 'Πώς βγαίνει ο βαθμός')}</a><a href="/credits/">${s('Where the data comes from', 'Από πού είναι τα δεδομένα')}</a><a href="/challenge/">${s('Food challenge', 'Πρόκληση τροφίμων')}</a><a href="https://gearuptofit.com/" target="_blank" rel="noopener">GearUpToFit.com</a>${guideLinks(['vegan', 'halfMarathon', 'keto', 'supplements'])}<p>${s('Free, no account. Information from labels, not medical advice. Food data: Open Food Facts (ODbL).', 'Δωρεάν, χωρίς λογαριασμό. Πληροφορίες από ετικέτες, όχι ιατρική συμβουλή. Δεδομένα: Open Food Facts (ODbL).')}</p></footer></div>`);
  wireUsual(() => { const b = el.querySelector('[data-usual]'); if (b) { paint(b, usualRows({ max: 4 })); fillFlags(b); } }); fillFlags(el);
  const first = firstShelf(el, { askAge });
  // Native lazy loading may fetch several screens ahead. Only request the examples near the shopper.
  const reveal = box => {
    for (const img of box.querySelectorAll('img[data-preview]')) {
      img.src = img.dataset.preview;
      delete img.dataset.preview;
    }
  };
  const previews = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(rows => {
    for (const row of rows) if (row.isIntersecting) { reveal(row.target); previews.unobserve(row.target); }
  }, { root: el.closest('#view'), rootMargin: '170px 0px' });
  const watch = () => {
    for (const box of el.querySelectorAll('[data-try]')) {
      if (previews) previews.observe(box);
      else reveal(box);
    }
  };
  watch();
  on('me:save', () => { saveCopy(exportAll()); toast(s('Copy saved in your downloads', 'Το αντίγραφο είναι στις λήψεις σου')); });
  const heard = e => {
    if (['me', 'profile'].includes(e.detail)) {
      first(); const panel = el.querySelector('[data-try]');
      if (panel) { paint(panel, html`${tries()}`); fillFlags(panel); }
      watch();
    }
    if (['shop', 'me', 'day'].includes(e.detail)) {
      const current = dayTotals(entries().filter(x => x.day === today()));
      const box = el.querySelector('[data-tasks]'); if (box) paint(box, shortcuts(shop().filter(i => !i.done).length, current, Math.round(limitsFor(me()).plants / 80)));
    }
  };
  addEventListener('fs:next', heard);
  /* only now is the country's search file fetched; at a short stop in the word (112.0.4), in Greece, also the files with its first foods, so that Enter shows them at once */
  const hq = el.querySelector('#hq'), ready = q => {
    if (!navigator.connection?.saveData) globalThis.__fsAsk?.('fs-search.js');
    import('./fs-find-v119.mjs').then(m => m.warmSearch(marketOf(profile()), q)).catch(() => {});
  }; let pause = 0;
  hq?.addEventListener('focus', () => ready(), { once: true }); hq?.addEventListener('input', () => { clearTimeout(pause); const q = hq.value.trim(); if (q.length > 2 && !typed(q)) pause = setTimeout(() => ready(searchWords(q)), 400); });
  el.onsubmit = e => { if (!e.target.matches('[data-find]')) return; e.preventDefault(); const q = e.target.querySelector('input').value.trim(), d = typed(q); if (long(d)) location.hash = '#/p/' + d; else location.hash = q ? '#/s/' + encodeURIComponent(q) : '#/s/'; };
  return () => { clearTimeout(pause); previews?.disconnect(); removeEventListener('fs:next', heard); el.onsubmit = null; };
}
export function askAge() {
  const m = cleanMe(me());
  sheet(s('How old is the child?', 'Πόσων χρονών είναι το παιδί;'), html`<p class="n-mute">${s('Children need less salt and sugar. The limits change with age.', 'Τα παιδιά χρειάζονται λιγότερο αλάτι και ζάχαρη. Τα όρια αλλάζουν με την ηλικία.')}</p><div class="n-opts">${['2-3', '4-6', '7-10', '11+'].map(a => html`<button type="button" class="n-opt ${m.age === a ? 'is-on' : ''}" data-act="n:age" data-arg="${a}"><b>${a === '11+' ? s('11 and over', '11 και πάνω') : s('{a} years', '{a} χρονών', { a: a.replace('-', '–') })}</b></button>`)}</div>`);
}
