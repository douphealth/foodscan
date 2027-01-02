/* The one shopping list: packages and fresh foods together, the whole basket at a glance (fs-basket: its letters, "Make it better"), recorded prices. */
import { d as lookup } from './chunk-BIWX2LG4-v119.js';
import { j as history, m as saved, q as unsave } from './chunk-JOUXBJOG-v119.js';
import { i as shareLink, j as shareDone } from './chunk-6K2A3QNO-v119.js';
import { html, raw, s, u, tabs, markTab, badge, photo, packRow, on, icon, paint, know, known, packItem, freshItem, freshName, freshShort, addBtn, toast, empty, title, brandOf, money, dateWord, listWords, many, sheet, closeSheet } from './fs-ui-v119.js';
import { me, shop, setShop, putShop, profile, buyNow, undoBuy } from './fs-store-v119.mjs';
import { familyOf } from './fs-facts-v119.mjs';
import { first } from './fs-fast-v119.mjs'; import { anyMust, avoided, silent, openFor } from './fs-must-v119.mjs'; import { shortWarn, rowLine, fillFlags } from './fs-answer-v119.js';
import { usualRows, wireUsual } from './fs-usual-v119.js';
import { trolley, cleanItem } from './fs-core-v119.mjs';
import { peek, priceMarket } from './fs-better-v119.js';
import { hasBasket, basketCard, makeBetter } from './fs-basket-v119.js';
import { grocery } from './fs-grocery-v119.js';
import { FOODS, findFoods, foodOf, fold, quickFor } from './fs-foods-v119.mjs';
import { credit } from './fs-links-v119.mjs';
const BASKET = 'foodscan:price-basket:v65';
const pic = i => i.kind === 'fresh' ? html`<span class="n-ph n-ph--art">${grocery(i.ref, 40)}</span>` : i.kind === 'note' ? html`<span class="n-ph is-none">${icon('check', 20)}</span>` : photo(i);
const label = i => i.kind === 'fresh' ? freshOnList(foodOf(i.ref) || { el: i.name, en: i.name }) : i.name;
const freshOnList = f => (f.id ? freshShort(f) : freshName(f)), link = i => i.kind === 'fresh' ? `#/f/${i.ref}` : i.kind === 'pack' ? `#/p/${i.ref}` : '';

export async function renderList(el, { t = 'buy', codes = '', fresh = '', share = '' } = {}, { signal } = {}) {
  const st = { tab: t === 'mine' || t === 'recent' ? 'mine' : 'buy', price: {}, must: {}, not: new Set(), asked: '' };
  paint(el, html`<div class="n-page n-list">
    <div class="n-head"><h1>${u('My shopping list', 'Λίστα αγορών')}</h1>
      <button type="button" class="n-ic" data-act="l:share" aria-label="${s('Send the list', 'Στείλε τη λίστα')}">${icon('share', 21)}</button>
    </div>
    ${tabs('l', s('My list', 'Η λίστα μου'), [['buy', s('To buy', 'Για ψώνια')], ['mine', s('My foods', 'Τα τρόφιμά μου')]])}
    <div data-body role="tabpanel" id="l-panel"></div></div>`);
  const q = x => el.querySelector(x), body = q('[data-body]');
  const better = makeBetter({ el, signal, redraw: () => list(), hit: i => st.not.has(i.ref) });

  function buy() {
    paint(body, html`<form class="n-find" data-add><label class="sr" for="add">${s('Add to the list', 'Πρόσθεσε στη λίστα')}</label>${icon('plus', 22)}<input id="add" type="text" enterkeyhint="done" autocomplete="off" aria-controls="sug" placeholder="${s('Add: tomatoes, yogurt…', 'Πρόσθεσε: ντομάτες, γιαούρτι…')}"><button class="n-find__b" aria-label="${s('Add', 'Πρόσθεσε')}">${icon('arrow', 22)}</button></form><div id="sug" data-sug></div><div data-list></div>`);
    list();
  }
  let queued = false;
  function list() {
    queued = false;
    const box = q('[data-list]'); if (!box) return; const items = shop(), left = items.filter(i => !i.done), done = items.filter(i => i.done), v = trolley(left), card = hasBasket(items), seen = card ? items : left;
    if (!items.length) {
      paint(box, html`<section class="list-start">
        <div><h2>${u('Start your shopping list', 'Φτιάξε τη λίστα σου')}</h2>
          <p>${u('Type an item above or tap a food below to add it.', 'Γράψε τι χρειάζεσαι ή πάτησε ένα τρόφιμο για να το προσθέσεις.')}</p>
          <a class="n-btn" href="#/scan">${icon('scan', 19)}${u('Scan barcode', 'Σάρωση barcode')}</a></div>
        <div class="list-art" aria-hidden="true">${['milk', 'bread', 'tomato'].map(k => grocery(k, 144))}</div>
      </section>${usualRows()}${shelf()}${old()}`);
      fillFlags(box, signal); return;
    }
    const g = v.g, zones = [['good', s('Every day', 'Κάθε μέρα'), seen.filter(i => i.kind === 'fresh' || i.grade === 'A' || i.grade === 'B')], ['ok', s('Now and then', 'Πού και πού'), seen.filter(i => i.grade === 'C')], ['care', s('A little', 'Λίγο'), seen.filter(i => i.grade === 'D' || i.grade === 'E')]];
    const zone = () => html`<div class="n-zones">${zones.filter(z => z[2].length).map(([k, w, l]) => html`<div class="n-zone is-${k}" data-css="flex-grow:${Math.max(1, l.length)}"><span>${l.slice(0, 5).map(pic)}${l.length > 5 ? html`<em>+${l.length - 5}</em>` : ''}</span><b>${l.length}</b><small>${w}</small></div>`)}</div>`;
    const at = box.contains(document.activeElement) ? document.activeElement.dataset : null;
    const progress = u('{a} of {n} in the basket', '{a} από {n} στο καλάθι', { a: done.length, n: items.length });
    paint(box, html`<div class="list-progress"><div><b role="status">${progress}</b><a href="#/scan">${icon('scan', 19)}${s('Scan', 'Σάρωση')}</a></div><progress value="${done.length}" max="${items.length}" aria-label="${progress}"></progress></div>
      ${anyMust() ? html`<p class="n-tip" data-must>${icon('shield', 20)}<span>${avoided().length ? s('To avoid: {w}. Read every pack.', 'Προσοχή: {w}. Διάβαζε κάθε συσκευασία.', { w: listWords(avoided()) }) : s('Read every pack: recipes change.', 'Διάβαζε κάθε συσκευασία: οι συνταγές αλλάζουν.')}</span></p>` : ''}${card ? basketCard(items, { zones: anyMust() ? '' : zone(), against: items.filter(i => st.must[i.ref]?.stop).length }) : !anyMust() && v.known && v.n > 1 ? html`<section class="n-trolley" aria-labelledby="tr"><h2 id="tr">${v.good === v.n ? s('All {n} are good for every day', 'Και τα {n} είναι για κάθε μέρα', { n: v.n }) : s('{a} of {n} are good for every day', '{a} από τα {n} είναι για κάθε μέρα', { a: v.good, n: v.n })}</h2>
        ${zone()}${g.none ? html`<p class="n-mute">${many(g.none, ['{n} without a grade', '{n} χωρίς βαθμό'], ['{n} without a grade', '{n} χωρίς βαθμό'])}</p>` : ''}</section>` : ''}
      ${better.view(items)}
      <ul class="n-rows n-buy">${left.map(row)}</ul>${items.some(i => i.kind === 'pack') ? credit() : ''}
      ${done.length ? html`<details class="n-inline" ${left.length ? '' : 'open'}><summary>${s('In the trolley: {n}', 'Στο καρότσι: {n}', { n: done.length })}</summary><ul class="n-rows n-buy">${done.map(row)}</ul><button type="button" class="n-btn n-btn--soft" data-act="l:clear">${s('Clear these', 'Βγάλ’ τα από τη λίστα')}</button></details>` : ''}
      <div data-cost>${cost(left)}</div>${usualRows({ skipListed: true })}${shelf()}`);
    if (at?.act) box.querySelector(`[data-act="${at.act}"]${at.arg ? `[data-arg="${CSS.escape(at.arg)}"]` : ''}`)?.focus({ preventScroll: true });   // the button that had the focus keeps it when the list is drawn again
    price(left); fillIn(); warn(items); fillFlags(box, signal);
  }
  const row = i => html`<li class="n-row ${i.done ? 'is-done' : ''}"><button type="button" class="n-tick" role="checkbox" aria-checked="${String(i.done)}" data-act="l:tick" data-arg="${i.id}" aria-label="${s('Got it: {name}', 'Το πήρα: {name}', { name: label(i) })}">${icon('check', 20)}</button>${link(i) ? html`<a class="n-row__go" href="${link(i)}">${pic(i)}<span class="n-row__t"><b>${label(i)}</b><small>${[i.brand, st.price[i.ref] ? `${money(st.price[i.ref].price, st.price[i.ref].currency)} ${st.price[i.ref].shop}` : ''].filter(Boolean).join(' · ')}</small>${i.was ? html`<small class="n-row__s">${s('instead of {name}', 'αντί για {name}', { name: i.was })}</small>` : ''}</span>${i.kind === 'pack' ? badge(i.grade) : ''}${st.must[i.ref] ? html`<span class="d-line"><small class="d-flag ${st.must[i.ref].stop ? 'is-stop' : ''}">${icon('alert', 16)}<span>${st.must[i.ref].h}</span></small></span>` : ''}</a>` : html`<span class="n-row__go"><span class="n-row__t"><b>${label(i)}</b></span></span>`}<button type="button" class="n-ic" data-act="l:edit" data-arg="${i.id}" aria-label="${s('Amount or remove: {name}', 'Ποσότητα ή αφαίρεση: {name}', { name: label(i) })}">${i.qty > 1 ? html`<b>×${i.qty}</b>` : icon('sliders', 20)}</button></li>`;
  const shelf = () => { const have = new Set(shop().map(i => i.id)), l = quickFor(profile(), me()).map(f => f.id).filter(f => !have.has('fresh:' + f)).slice(0, 8); if (!l.length) return ''; return html`<section class="n-fshelf"><h2>${u('Quick add', 'Γρήγορη προσθήκη')}</h2><div class="n-tiles">${l.map(f => html`<button type="button" class="n-tile" data-act="l:fresh" data-arg="${f}">${grocery(f, 62)}${icon('plus', 15)}<span>${freshShort(foodOf(f))}</span></button>`)}</div></section>`; };
  const old = () => { const l = saved(); return l.length ? html`<p class="n-tip">${icon('bookmark', 18)}<span>${many(l.length, ['You have {n} saved food.', 'Έχεις {n} αποθηκευμένο τρόφιμο.'], ['You have {n} saved foods.', 'Έχεις {n} αποθηκευμένα τρόφιμα.'])} <button type="button" class="n-lnk" data-act="l:all">${s('Put them on the list', 'Βάλ’ τα στη λίστα')}</button></span></p>` : ''; };
  const cost = left => { const l = left.filter(i => i.kind === 'pack'), h = l.filter(i => st.price[i.ref]); if (!l.length || !priceMarket()) return ''; const cur = h.length ? st.price[h[0].ref].currency : 'EUR', sum = h.reduce((a, i) => a + st.price[i.ref].price * i.qty, 0); return html`<section class="n-cost"><div>${h.length ? html`<b>${money(sum, cur)}</b><span>${s('lowest recorded prices, for {a} of {n} packages', 'χαμηλότερες καταγεγραμμένες τιμές, για {a} από τα {n} συσκευασμένα', { a: h.length, n: l.length })}</span>` : html`<span>${s('No recorded price for these yet.', 'Δεν υπάρχει καταγεγραμμένη τιμή γι’ αυτά ακόμα.')}</span>`}</div><button type="button" class="n-btn n-btn--soft" data-act="l:prices">${s('Compare shops', 'Σύγκρινε μαγαζιά')}</button></section>`; };
  async function price(left) { const l = left.filter(i => i.kind === 'pack').map(i => i.ref), key = l.join(); if (!l.length || st.asked === key || !navigator.onLine) return; st.asked = key; const got = await peek(l, signal).catch(() => ({})); if (signal?.aborted) return; if (Object.keys(got).some(k => !st.price[k])) { st.price = { ...st.price, ...got }; list(); } }

  /* When somebody at home must not eat something, each package says so in the list too; answered on the device from the kept catalogue where possible. */
  async function warn(items) { if (!anyMust()) return; let got = false; for (const i of items.filter(x => x.kind === 'pack' && !(x.ref in st.must)).slice(0, 60)) { st.must[i.ref] = null; try { const p = known(i.ref) || (await first(i.ref))?.product; if (openFor(p).some(x => !x.person && x.label.state === 'hit')) st.not.add(i.ref); st.must[i.ref] = p ? (silent(p) ? shortWarn(p) : null) : { h: s('Not known. Read the pack.', 'Άγνωστο. Διάβασε τη συσκευασία.') }; got ||= !!st.must[i.ref]; } catch {} if (signal?.aborted) return; } if (got && st.tab === 'buy') list(); }

  /* Items from the older basket carry only a name: read their grade and numbers once, quietly. */
  async function fillIn() { if (st.filled || !navigator.onLine) return; st.filled = true; let got = 0; for (const i of shop().filter(x => x.kind === 'pack' && !x.grade && Object.values(x.n).every(v => v === null)).slice(0, 8)) { try { const p = known(i.ref) || know((await lookup(i.ref, { signal })).product), now = packItem(p); setShop(shop().map(x => x.id === i.id ? cleanItem({ ...x, ...now, qty: x.qty, done: x.done, at: x.at, was: x.was }) : x)); got++; } catch {} if (signal?.aborted) return; } if (got && st.tab === 'buy') list(); }


  function mine() {
    const sv = saved(), hi = history().filter(h => !sv.some(x => x.barcode === h.barcode)); [...sv, ...hi].forEach(h => know(h.product));
    if (!sv.length && !hi.length) { paint(body, empty(html`<span class="n-empty__i">${icon('clock', 34)}</span>`, s('Foods you open appear here', 'Εδώ μπαίνουν όσα ανοίγεις'), s('They also open without internet.', 'Ανοίγουν και χωρίς ίντερνετ.'), html`<a class="n-btn n-btn--main" href="#/scan">${icon('scan', 20)}${s('Scan a product', 'Σκάναρε ένα προϊόν')}</a>`)); return; }
    paint(body, html`${sv.length ? html`<section><h2>${s('Saved', 'Αποθηκευμένα')}</h2><ul class="n-rows">${sv.map(h => packRow(h.product, { flag: rowLine(h.product), end: html`${addBtn('pack', h.barcode, title(h.product))}<button type="button" class="n-ic" data-act="l:unsave" data-arg="${h.barcode}" aria-label="${s('Remove from saved: {name}', 'Βγάλ’ το από τα αποθηκευμένα: {name}', { name: title(h.product) })}">${icon('trash', 20)}</button>` }))}</ul></section>` : ''}${hi.length ? html`<section><h2>${s('You looked at', 'Τα τελευταία που είδες')}</h2><ul class="n-rows">${hi.map(h => packRow(h.product, { flag: rowLine(h.product), end: addBtn('pack', h.barcode, title(h.product)) }))}</ul></section>` : ''}${credit()}`);
  }
  wireUsual(() => list());
  const draw = () => { markTab(el, 'l', st.tab); st.tab === 'mine' ? mine() : buy(); };
  function suggest(v) {
    const box = q('[data-sug]'); if (!box) return; const w = v.trim(); if (w.length < 2) { paint(box, ''); return; } const f = findFoods(w, 4, freshName), k = fold(w), h = [...saved(), ...history()].filter((x, i, l) => fold(x.product.name + ' ' + x.product.brand).includes(k) && l.findIndex(y => y.barcode === x.barcode) === i).slice(0, 3); h.forEach(x => know(x.product));
    paint(box, html`<ul class="n-sug">${f.map(x => html`<li><button type="button" data-act="l:fresh" data-arg="${x.id}">${grocery(x.id, 32)}<b>${freshName(x)}</b>${icon('plus', 20)}</button></li>`)}${h.map(x => html`<li><button type="button" data-act="l:pack" data-arg="${x.barcode}">${photo(x.product)}<b>${title(x.product)}</b>${icon('plus', 20)}</button></li>`)}<li><button type="button" data-act="l:note">${icon('check', 22)}<b>«${w}»</b><small>${s('just as words', 'σκέτη λέξη')}</small>${icon('plus', 20)}</button></li><li><a href="#/s/${encodeURIComponent(w)}">${icon('search', 22)}<b>${s('Find packages: “{q}”', 'Βρες συσκευασίες: «{q}»', { q: w })}</b>${icon('right', 20)}</a></li></ul>`);
  }
  const added = () => { const i = q('#add'); if (i) { i.value = ''; suggest(''); } list(); };
  const failedSave = () => toast(s('Could not save on this device. Storage may be full.', 'Δεν αποθηκεύτηκε στη συσκευή. Ίσως γέμισε ο χώρος.'), { tone: 'bad' });
  on('l:tab', b => { st.tab = b.dataset.arg; draw(); }); on('l:fresh', b => { if (putShop(freshItem(foodOf(b.dataset.arg)))) { added(); toast(s('On your list', 'Μπήκε στη λίστα')); } else failedSave(); });
  on('l:pack', b => { if (putShop(packItem(known(b.dataset.arg)))) added(); else failedSave(); }); on('l:note', () => note()); const note = () => { const v = q('#add').value.trim(); if (v) { if (putShop({ kind: 'note', ref: fold(v).slice(0, 60) || 'x', name: v })) added(); else failedSave(); } };
  on('l:tick', b => { const id = b.dataset.arg, it = shop().find(i => i.id === id); if (!setShop(shop().map(i => i.id === id ? { ...i, done: !i.done } : i))) { failedSave(); return; } if (it?.kind === 'pack') it.done ? undoBuy(it.ref) : buyNow({ code: it.ref, name: it.name, brand: it.brand, image: it.image, grade: it.grade, family: known(it.ref) ? familyOf(known(it.ref)) : '', basis: it.basis, n: it.n }); list(); el.querySelector(`[data-act="l:tick"][data-arg="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); });
  on('l:edit', b => { const i = shop().find(x => x.id === b.dataset.arg); if (!i) return; const draw2 = n => sheet(label(i), html`<div class="n-step"><button type="button" class="n-ic" data-act="l:qty" data-arg="-1" aria-label="${s('One less', 'Ένα λιγότερο')}">${icon('minus', 24)}</button><output aria-live="polite">${n}</output><button type="button" class="n-ic" data-act="l:qty" data-arg="1" aria-label="${s('One more', 'Ένα παραπάνω')}">${icon('plus', 24)}</button></div><div class="n-acts"><button type="button" class="n-btn n-btn--main" data-act="n:close2">${s('Done', 'Έτοιμο')}</button><button type="button" class="n-btn n-btn--soft" data-act="l:drop">${icon('trash', 20)}${s('Take it off', 'Βγάλ’ το')}</button></div>`);
    draw2(i.qty); on('l:qty', x => { const o = document.querySelector('.n-step output'), n = Math.max(1, Math.min(99, Number(o.textContent) + Number(x.dataset.arg))); if (setShop(shop().map(y => y.id === i.id ? { ...y, qty: n } : y))) { o.textContent = n; list(); } else failedSave(); }); on('n:close2', closeSheet); on('l:drop', () => { const before = shop(); if (!setShop(before.filter(y => y.id !== i.id))) { failedSave(); return; } closeSheet(); list(); toast(s('Taken off the list', 'Βγήκε από τη λίστα'), { action: { label: s('Undo', 'Αναίρεση'), run: () => { if (setShop(before)) list(); else failedSave(); } } }); }); });
  on('l:clear', () => { const before = shop(); if (!setShop(before.filter(i => !i.done))) { failedSave(); return; } list(); toast(s('Cleared', 'Καθάρισε'), { action: { label: s('Undo', 'Αναίρεση'), run: () => { if (setShop(before)) list(); else failedSave(); } } }); });
  on('l:all', () => { for (const h of saved().slice().reverse()) putShop(packItem(know(h.product))); list(); }); on('l:unsave', b => { unsave(b.dataset.arg); mine(); });
  on('l:prices', () => { let old = []; try { old = JSON.parse(localStorage.getItem(BASKET) || '[]'); } catch {} if (!Array.isArray(old)) old = []; for (const i of shop().filter(x => x.kind === 'pack' && !x.done)) if (!old.some(o => o.barcode === i.ref) && old.length < 20) old.push({ barcode: i.ref, name: i.name, quantity: i.qty }); try { localStorage.setItem(BASKET, JSON.stringify(old)); } catch {} location.href = '/prices/?tab=basket'; });
  on('l:share', async () => { const items = shop().filter(i => !i.done); if (!items.length) { toast(s('The list is empty', 'Η λίστα είναι άδεια')); return; } const packs = items.filter(i => i.kind === 'pack').map(i => i.ref), fr = items.filter(i => i.kind === 'fresh').map(i => i.ref), url = `${location.origin}/#/choices?${[packs.length ? 'codes=' + packs.slice(0, 20).join(',') : '', fr.length ? 'fresh=' + fr.join(',') : ''].filter(Boolean).join('&')}`, text = `${s('Shopping list', 'Λίστα για ψώνια')}:\n${items.map(i => `• ${label(i)}${i.qty > 1 ? ' ×' + i.qty : ''}`).join('\n')}`; const l = shareLink({ path: '/choices', via: 'basket' }); try { if (navigator.share) { await navigator.share({ title: s('Shopping list', 'Λίστα για ψώνια'), text, url }); shareDone(l, 'native'); } else { await navigator.clipboard.writeText(`${text}\n${url}`); shareDone(l, 'copy'); toast(s('Copied. Paste it in a message.', 'Αντιγράφηκε. Κόλλησέ τη σε μήνυμα.')); } } catch {} });
  el.oninput = e => { if (e.target.id === 'add') suggest(e.target.value); }; el.onsubmit = e => { if (!e.target.matches('[data-add]')) return; e.preventDefault(); const f = findFoods(q('#add').value, 1, freshName)[0], v = fold(q('#add').value); if (f && fold(freshName(f)).split(' ')[0].startsWith(v.slice(0, Math.max(3, v.length - 1)))) { putShop(freshItem(f)); added(); } else note(); };
  draw();

  /* a list somebody sent */
  const inCodes = [...new Set(String(codes).split(',').map(c => c.trim()).filter(c => /^\d{8,14}$/.test(c)))].slice(0, 20), inFresh = String(fresh).split(',').map(foodOf).filter(Boolean);
  if (inCodes.length || inFresh.length) { history_clean(); const n = inCodes.length + inFresh.length; sheet(s('Someone sent you a list', 'Σου έστειλαν μια λίστα'), html`<p>${many(n, ['It has {n} food.', 'Έχει {n} τρόφιμο.'], ['It has {n} foods.', 'Έχει {n} τρόφιμα.'])} ${s('What you already have stays.', 'Ό,τι έχεις ήδη μένει.')}</p><p class="n-mute" data-got role="status"></p><div class="n-acts"><button type="button" class="n-btn n-btn--main" data-act="l:take">${s('Add to my list', 'Βάλ’ τα στη λίστα μου')}</button><button type="button" class="n-btn n-btn--soft" data-act="n:close3">${s('No, thanks', 'Όχι, ευχαριστώ')}</button></div>`); on('n:close3', closeSheet);
    on('l:take', async b => { b.disabled = true; let bad = 0; const p = document.querySelector('[data-got]'); inFresh.forEach(f => putShop(freshItem(f))); for (const [i, c] of inCodes.entries()) { p.textContent = `${i + 1} / ${inCodes.length}`; try { putShop(packItem(know((await lookup(c, { signal })).product))); } catch { bad++; } } closeSheet(); list(); toast(bad ? s('Added. {n} could not be read now.', 'Μπήκαν. {n} δεν διαβάστηκαν τώρα.', { n: bad }) : s('Added to your list', 'Μπήκαν στη λίστα σου'), { tone: 'good' }); }); }
  if (share === '1') requestAnimationFrame(() => el.querySelector('[data-act="l:share"]')?.focus());
  // setShop dispatches synchronously. Coalesce batches and skip a second paint after a local action.
  const heard = e => {
    if (e.detail !== 'shop' || st.tab !== 'buy' || queued) return;
    queued = true;
    queueMicrotask(() => { if (queued && !signal?.aborted) list(); });
  };
  addEventListener('fs:next', heard);
  return () => { queued = false; better.stop(); removeEventListener('fs:next', heard); el.oninput = el.onsubmit = null; };
}
const history_clean = () => { try { globalThis.history.replaceState(globalThis.history.state, '', location.pathname + '#/choices'); } catch {} };
