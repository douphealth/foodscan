/* #/best and #/best/<kind>: the best foods of a kind in one country. The order is the one of the shelf and of the first screen (fs-best-rules -> rankShelf), the person is the same "Me", and the
 * foods come from the dated file of that country and kind (assets/choices-r…), one small file at a time.
 * With something to avoid at home: no first place, no shelf, and under every food on the screen what its FULL record says. The files do not know allergens; a record that cannot be read says so. */
import { html, raw, s, u, num, NAME, badge, icon, on, paint, photo, packRow, addBtn, know, known, title, empty, skeleton, sheet, dateWord, listWords, lang } from './fs-ui-v119.js';
import { me, setMe, profile, people } from './fs-store-v119.mjs';
import { anyMust, avoided } from './fs-must-v119.mjs';
import { rowLine, flagLine } from './fs-answer-v119.js';
import { WHO } from './fs-first-v119.js';
import { allergyGrid } from './fs-me-parts-v119.js';
import { askAge } from './fs-home-v119.js';
import { credit } from './fs-links-v119.mjs';
import { k as marketOf, l as countryName } from './chunk-TTXUOT36-v119.js';
import { loader, pathOf, MARKETS } from './choices-v119.mjs';
import { openKind, orderKind, speaks } from './fs-best-rules-v119.mjs';
import { AISLES, KINDS, LOOSE, FORMS, kindBy, kindName, findKinds } from './fs-best-kinds-v119.mjs';
import { kindArt } from './fs-best-art-v119.mjs';
import { tile } from './fs-best-teaser-v119.js';

const load = loader(), PAGE = 20, FEW = 3, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const AISLE = k => ({ basics: u('The basics', 'Τα βασικά'), fridge: u('In the fridge', 'Στο ψυγείο'), bakery: u('Breakfast and bakery', 'Πρωινό και φούρνος'), snacks: u('Snacks and sweets', 'Σνακ και γλυκά'), cupboard: u('In the cupboard', 'Στο ντουλάπι'), frozen: u('Frozen and ready', 'Κατεψυγμένα και έτοιμα'), drinks: u('Other drinks', 'Άλλα ποτά') })[k];
const MORE = { sugar: () => u('more sugar', 'περισσότερη ζάχαρη'), salt: () => u('more salt', 'περισσότερο αλάτι'), sat: () => u('more saturated fat', 'περισσότερα κορεσμένα') };
const amount = (k, v) => (k === 'kcal' ? `${num(v, 0)} kcal` : `${num(v, v < 1 ? 2 : v < 10 ? 1 : 0)} g`), unit = x => (x.product.basis === 'ml' ? 'ml' : 'g');

/** One honest line for a food at the top: the number, and what the middle food of the same list has. Plain text. */
export const why = (x, o, m) => reason(x, o, m).replace(/(\d) (?=(g|ml|kcal)\b)/g, '$1\u00A0');
function reason(x, o, m) {
  const n = x.product.nutrition, b = unit(x), letter = `Nutri-Score ${x.grade}. `;
  if (o.keys.length > 1) return letter + u('In 100 {b}: {x}.', 'Στα 100 {b}: {x}.', { b, x: o.keys.map(k => `${lang() === 'de' ? NAME(k) : NAME(k).toLowerCase()} ${amount(k, n[k])}`).join(', ') });
  const t = speaks(x, o, m); if (!t) return letter + points(x); const v = `${NAME(t.k)}: ${amount(t.k, t.v)}`;
  return letter + (t.mid === null ? u('{x} in 100 {b}.', '{x} στα 100 {b}.', { x: v, b }) : t.k === 'protein' ? u('{x} in 100 {b}. Half of the foods here have {m} or less.', '{x} στα 100 {b}. Τα μισά τρόφιμα εδώ έχουν {m} ή λιγότερα.', { x: v, b, m: amount(t.k, t.mid) }) : u('{x} in 100 {b}. Half of the foods here have {m} or more.', '{x} στα 100 {b}. Τα μισά τρόφιμα εδώ έχουν {m} ή περισσότερα.', { x: v, b, m: amount(t.k, t.mid) }));
}
const points = x => (Number.isFinite(x.score) ? u('Its points: {n}.', 'Οι πόντοι του: {n}.', { n: num(x.score, 0).replace('-', '−') }) : '');
/** The number that decided the place, for a row and under a pack. '' when only the letter did. */
const decided = (x, o, m) => { const k = o.keys.length ? o.keys : m.needs.includes('weight') ? ['kcal'] : []; return k.map(k => [k, x.product.nutrition[k]]).filter(([, v]) => Number.isFinite(v)); };
const line = (x, o, m) => { const d = decided(x, o, m); return d.length ? d.map(([k, v]) => `${NAME(k)} ${amount(k, v)}`).join(' · ') : Number.isFinite(x.score) ? u('Points: {n}', 'Πόντοι: {n}', { n: num(x.score, 0).replace('-', '−') }) : ''; };
/** How the order is made, in one sentence. */
export const rule = (o, m) => (o.keys.length > 1 ? u('First the foods that do best in what you chose, then the letter.', 'Πρώτα όσα τα πάνε καλύτερα σε αυτά που διάλεξες, μετά το γράμμα.') : o.keys[0] === 'sugars' ? u('First the foods low in sugar, then the letter.', 'Πρώτα όσα είναι χαμηλά σε ζάχαρη, μετά το γράμμα.') : o.keys[0] === 'salt' ? u('First the foods low in salt, then the letter.', 'Πρώτα όσα είναι χαμηλά σε αλάτι, μετά το γράμμα.') : o.keys[0] === 'saturatedFat' ? u('First the foods low in saturated fat, then the letter.', 'Πρώτα όσα είναι χαμηλά σε κορεσμένα λιπαρά, μετά το γράμμα.') : o.keys[0] === 'protein' ? u('First the foods high in protein, then the letter.', 'Πρώτα όσα είναι πλούσια σε πρωτεΐνη, μετά το γράμμα.') : m.needs.includes('weight') ? u('The letter decides. The calories stand beside it.', 'Αποφασίζει το γράμμα. Οι θερμίδες γράφονται δίπλα.') : u('First the letter, then its points: fewer are better.', 'Πρώτα το γράμμα, μετά οι πόντοι του: οι λιγότεροι είναι καλύτεροι.'));

export function renderBest(el, { kind = '', c = '' } = {}, { signal } = {}) {
  const own = marketOf(profile()), market = MARKETS.includes(c) ? c : own, here = MARKETS.includes(market) && c !== 'pick', q = market === own ? '' : '?c=' + market, k = kindBy(kind);
  const nation = () => html`<a class="b-where" href="#/best${kind ? '/' + kind : ''}?c=pick">${u('Country: {c}', 'Χώρα: {c}', { c: countryName(market) })}${icon('right', 16)}</a>`;
  if (!here) return places(el, { kind, own, q: c === 'pick' }); if (kind && !k) { paint(el, html`<div class="n-page">${empty(html`<span class="n-empty__i">${icon('search', 34)}</span>`, u('We do not have this kind', 'Δεν έχουμε αυτό το είδος'), '', html`<a class="n-btn n-btn--main" href="#/best${q}">${u('All kinds', 'Όλα τα είδη')}</a>`)}</div>`); return; }
  return k ? one(el, { k, market, q, nation, signal }) : all(el, { market, q, nation, signal });
}

/* another country: which ones there are, and a choice. Nothing is shown as if it were from the visitor's own shops. */
function places(el, { kind, own }) {
  const out = own && !MARKETS.includes(own);
  paint(el, html`<div class="n-page b-page"><header class="b-head"><h1>${u('Best of its kind', 'Το καλύτερο στο είδος του')}</h1><p class="n-lead">${out ? u('We do not have the foods of your country yet ({c}). We have {n} countries.', 'Δεν έχουμε ακόμα τα τρόφιμα της χώρας σου ({c}). Έχουμε {n} χώρες.', { c: countryName(own), n: MARKETS.length }) : u('We have the foods of {n} countries.', 'Έχουμε τα τρόφιμα από {n} χώρες.', { n: MARKETS.length })}</p></header>
    <section><h2>${u('Which one do you want to see?', 'Ποια θέλεις να δεις;')}</h2><ul class="b-lands">${[...MARKETS].sort((a, b) => countryName(a).localeCompare(countryName(b), lang())).map(m => html`<li><a class="n-btn n-btn--soft" href="#/best${kind ? '/' + kind : ''}${m === own ? '' : '?c=' + m}">${countryName(m)}</a></li>`)}</ul></section>
    <p class="n-note">${icon('info', 20)}<span>${u('You see what is sold there. The same food can have another recipe in your shop.', 'Βλέπεις τι πουλάνε εκεί. Το ίδιο τρόφιμο μπορεί να έχει άλλη συνταγή στο δικό σου μαγαζί.')}</span></p></div>`);
}

/* every kind, as tiles */
function all(el, { market, q, nation, signal }) {
  let have = null; const l = lang();
  paint(el, html`<div class="n-page b-page"><header class="b-head"><h1>${u('Best of its kind', 'Το καλύτερο στο είδος του')}</h1><p class="n-lead">${u('Choose a kind. We put its foods in order.', 'Διάλεξε είδος. Βάζουμε τα τρόφιμά του στη σειρά.')}</p>${nation()}</header>
    <form class="n-find" role="search" data-bf><label class="sr" for="bq">${u('Find a kind of food', 'Βρες ένα είδος')}</label>${icon('search', 22)}<input id="bq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${u('Find a kind: rice, juice…', 'Βρες είδος: ρύζι, χυμός…')}"></form><div class="b-aisles" data-out></div></div>`);
  const out = el.querySelector('[data-out]'), input = el.querySelector('#bq'), ok = x => !have || have[x.key] >= FEW, small = x => (have ? u('{n} foods', '{n} τρόφιμα', { n: num(have[x.key], 0) }) : ''), tiles = list => html`<ul class="b-kinds">${list.map(x => tile(x.key, kindArt(x.key), raw(kindName(x.key, l, true)), { small: small(x), q }))}</ul>`;
  const show = () => { const v = input.value.trim(), list = findKinds(v, l).filter(ok);
    paint(out, v ? (list.length ? tiles(list) : html`<p class="b-none" role="status">${u('No kind has this name.', 'Κανένα είδος δεν λέγεται έτσι.')}</p><a class="n-line" href="#/s/${encodeURIComponent(v)}">${icon('search', 20)}<span>${u('Search all foods for “{q}”', 'Ψάξε σε όλα τα τρόφιμα: «{q}»', { q: v })}</span>${icon('right', 18)}</a>`) : AISLES.map(([a]) => [a, KINDS.filter(x => x.aisle === a && ok(x))]).filter(x => x[1].length).map(([a, list]) => html`<section><h2>${AISLE(a)}</h2>${tiles(list)}</section>`)); };
  show(); el.oninput = e => { if (e.target === input) show(); }; el.onsubmit = e => { if (!e.target.matches('[data-bf]')) return; e.preventDefault(); const f = findKinds(input.value.trim(), l).filter(ok); if (input.value.trim() && f.length === 1) location.hash = `#/best/${f[0].key}${q}`; else input.blur(); };
  load(pathOf(market, 'index'), signal).then(j => { if (j?.groups && !signal?.aborted) { have = j.groups; const y = document.activeElement === input; show(); if (y) input.focus(); } }).catch(() => {});
  return () => { el.oninput = el.onsubmit = null; };
}

/* one kind */
function one(el, { k, market, q, nation, signal }) {
  let data = null, bad = '', form = '', shown = PAGE, o = null, m = me(), must = anyMust(), eye = null; const name = kindName(k.key, lang()), queue = []; let busy = 0;
  document.title = `${name} · FoodScan`;
  paint(el, html`<div class="n-page b-page"><header class="b-head"><h1>${name}</h1>${nation()}</header>
    <section class="b-ask"><h2 id="b-for">${s('Who is it for?', 'Για ποιον είναι;')}</h2><div class="f-chips" role="group" aria-labelledby="b-for" data-who></div><p class="b-age" data-age></p></section><div class="b-out" data-out></div></div>`);
  const out = el.querySelector('[data-out]'), who = el.querySelector('[data-who]'), age = el.querySelector('[data-age]');
  const chips = () => { const p = profile(), n = p.avoids.length, set = n > 0 || p.diet !== 'none', had = document.activeElement?.closest?.('[data-who] .f-who')?.dataset.arg;
    paint(who, WHO().map(([id, w]) => { const is = id === 'all' ? !m.needs.length && !set : id === 'allergy' ? n > 0 : m.needs.includes(id); return html`<button type="button" class="f-who ${is ? 'is-on' : ''}" data-act="${id === 'allergy' ? 'b:allergy' : 'b:who'}" data-arg="${id}" ${id === 'allergy' ? '' : raw(`aria-pressed="${is}"`)}>${w}${id === 'allergy' && n ? html` <b>${n}</b>` : ''}</button>`; }));
    if (had) who.querySelector(`[data-arg="${had}"]`)?.focus({ preventScroll: true });
    paint(age, m.needs.includes('child') ? html`${u('For a child of', 'Για παιδί')} <button type="button" class="f-age" data-act="b:age">${m.age === '11+' ? u('11 and over', '11 και πάνω') : u('{a} years', '{a} χρονών', { a: m.age.replace('-', '–') })}${icon('right', 16)}</button>` : ''); };

  /* the first three as packs on a shelf; the rows under it say the same in words, so a screen reader hears it once */
  const shelf = top => html`<ol class="b-shelf ${o.best ? '' : 'is-open'}" data-shelf aria-hidden="true">${top.map(x => { const d = decided(x, o, m)[0]; return html`<li class="b-pack ${x === o.best ? 'is-best' : ''} ${o.tie && x.place === 1 ? 'is-even' : ''}" data-code="${x.product.barcode}"><a href="#/p/${x.product.barcode}" tabindex="-1"><span class="b-pic">${x.product.image ? photo(x.product, '', { large: true, eager: true }) : html`<span class="n-ph b-draw">${raw(kindArt(k.key, 84))}</span>`}</span><span class="b-tag">${badge(x.grade)}${d ? html`<b>${amount(d[0], d[1])}</b>` : ''}</span></a></li>`; })}</ol>`;
  const row = (x, i) => { const p = x.product, code = p.barcode, top = !must && i < 3, full = known(code), more = x.more ? u('Other packs with the same numbers: {n}', 'Άλλες συσκευασίες με τους ίδιους αριθμούς: {n}', { n: num(x.more, 0) }) : '', but = x === o.best && o.against && o.rows[1] ? u('But {d} than {n}.', 'Όμως {d} από το {n}.', { d: MORE[o.against](), n: title(o.rows[1].product) }) : '';
    return packRow(know({ ...p, quantity: full && !full.partial ? full.quantity : '' }), { grade: x.grade, sub: top ? '' : line(x, o, m), flag: top ? html`<span class="d-slot b-why"><small>${why(x, o, m)}${but ? ' ' + but : ''}</small>${more ? html`<small>${more}</small>` : ''}</span>` : must ? html`<span class="d-slot" data-ask="${code}">${full && !full.partial ? rowLine(full) : wait()}</span>` : more ? html`<span class="d-slot b-same"><small>${more}</small></span>` : '', end: html`${must ? '' : html`<span class="b-no" aria-hidden="true">${u('#{n}', '{n}ο', { n: x.place })}</span>`}${addBtn('pack', code, title(p))}` }); };
  const wait = () => html`<small><span class="d-open">${s('Read the pack', 'Διάβασε τη συσκευασία')}</span></small>`;
  const say = () => { const a = avoided(), home = people().some(p => p.avoids.length || p.diet !== 'none'); return html`<div class="b-must" role="note">${icon('shield', 26)}<div><b>${u('First, the ingredients', 'Πρώτα τα συστατικά')}</b><p>${a.length ? (home ? u('At home you avoid {x}.', 'Στο σπίτι αποφεύγετε {x}.', { x: listWords(a) }) : u('You avoid {x}.', 'Αποφεύγεις {x}.', { x: listWords(a) })) : u('Your diet comes first.', 'Η διατροφή σου μπαίνει πρώτη.')} ${u('So no food gets the first place here: the order sees only the numbers.', 'Γι’ αυτό κανένα δεν παίρνει την πρώτη θέση εδώ: η σειρά βλέπει μόνο τους αριθμούς.')}</p><p>${u('Under each food is what its record says. Always read the pack too.', 'Κάτω από κάθε τρόφιμο γράφουμε τι λένε τα στοιχεία του. Διάβαζε πάντα και τη συσκευασία.')}</p></div></div>`; };
  const head = () => (must ? say() : html`<div class="b-say" role="status">${o.best ? html`<b class="f-name">${icon('check', 24)}<span>${title(o.best.product)}</span></b>` : o.tie ? html`<b class="f-name"><span>${u('Too close to choose by the numbers', 'Πολύ κοντά για να ξεχωρίσει ένα')}</span></b><p>${u('They share the first place: {n}.', 'Μοιράζονται την πρώτη θέση: {n}.', { n: num(o.rows.filter(x => x.place === 1).length, 0) })}</p>` : ''}${o.low ? html`<p>${u('The best of these, still not for every day', 'Το καλύτερο από αυτά, όχι όμως για κάθε μέρα')}.</p>` : ''}</div>`);
  const pick = () => (data.forms ? html`<div class="n-seg b-form" role="group" aria-label="${u('In which form?', 'Σε ποια μορφή;')}">${[['wet', FORMS[k.key][1] === 'cook' ? u('Cooked or ready', 'Βρασμένα ή έτοιμα') : u('Ready', 'Έτοιμα')], ['dry', FORMS[k.key][1] === 'cook' ? u('Dry, uncooked', 'Άβραστα') : u('Powder', 'Σε σκόνη')]].map(([f, w]) => html`<button type="button" data-act="b:form" data-arg="${f}" aria-checked="${String(o.form === f)}" role="radio">${w}</button>`)}</div>` : '');
  const foot = () => html`<footer class="b-foot"><p>${u('We compared {n} foods with a letter from A to D. Records of {d}.', 'Συγκρίναμε {n} τρόφιμα με γράμμα από A έως D. Στοιχεία της {d}.', { n: num(o.compared, 0), d: dateWord(data.date, { day: 'numeric', month: 'long', year: 'numeric' }) })} ${u('These are the ones we know, not all that is on sale.', 'Είναι όσα ξέρουμε, όχι όλα όσα πουλιούνται.')}${o.left ? ' ' + u('Left out because the numbers or the kind do not fit: {n}.', 'Εκτός σειράς, γιατί δεν ταιριάζουν οι αριθμοί ή το είδος: {n}.', { n: num(o.left, 0) }) : ''}</p>${credit()}<a class="n-line" href="#/best${q}">${icon('columns', 20)}<span>${u('All kinds', 'Όλα τα είδη')}</span>${icon('right', 18)}</a></footer>`;

  const spots = () => new Map([...out.querySelectorAll('[data-shelf] [data-code], [data-rows] li')].map(n => [(n.dataset.code ? 's' : 'r') + (n.dataset.code || n.querySelector('.n-add')?.dataset.ref), n]));
  /** The rows walk to their new place: 0.42 s, only what is near the screen, nothing for people who asked for less movement. */
  function move(before) {
    if (!before || calm()) return; const h = innerHeight; for (const [id, n] of spots()) { const b = n.getBoundingClientRect(), a = before.get(id); if (b.top > h * 1.4 || b.bottom < -h * 0.4) continue; const far = a && (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1); if (a && !far) continue;
      n.animate?.(a ? [{ transform: `translate(${a.left - b.left}px,${Math.max(-h, Math.min(h, a.top - b.top))}px)` }, { transform: 'none' }] : [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.32,.9,.24,1)' }); }
  }
  function draw({ walk = false } = {}) {
    const before = walk ? new Map([...spots()].map(([id, n]) => [id, n.getBoundingClientRect()])) : null; m = me(); must = anyMust(); chips(); eye?.disconnect(); queue.length = 0;
    if (bad || !data) return paint(out, bad === 'none' ? empty(html`<span class="n-empty__i">${raw(kindArt(k.key, 64))}</span>`, u('Too few foods of this kind here', 'Πολύ λίγα τέτοια τρόφιμα εδώ'), u('With so few we cannot say which one is best.', 'Με τόσο λίγα δεν μπορούμε να πούμε ποιο είναι το καλύτερο.'), html`<a class="n-btn n-btn--main" href="#/best${q}">${u('All kinds', 'Όλα τα είδη')}</a>`) : bad ? empty(html`<span class="n-empty__i">${icon('alert', 34)}</span>`, navigator.onLine ? u('We could not check now.', 'Δεν μπορέσαμε να ελέγξουμε τώρα.') : s('You are offline', 'Δεν έχεις σύνδεση'), '', html`<button type="button" class="n-btn n-btn--main" data-act="b:again">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>`) : skeleton(6));
    o = orderKind(data, m, { form, must }); if (o.compared < FEW) { bad = 'none'; return draw(); }
    const top = o.rows.slice(0, 3), rest = o.rows.slice(3, shown), list = must ? o.rows.slice(0, shown) : top;
    paint(out, html`${pick()}${head()}${must ? '' : shelf(top)}<p class="b-rule">${rule(o, m)}${LOOSE.has(k.key) ? ' ' + u('Very different foods stand here together. Compare the ones you would use the same way.', 'Εδώ είναι μαζί πολύ διαφορετικά τρόφιμα. Σύγκρινε όσα θα χρησιμοποιούσες με τον ίδιο τρόπο.') : ''}</p>
      <ol class="n-rows b-rows ${must ? 'is-must' : 'b-top'}" data-rows>${list.map(row)}</ol>${!must && rest.length ? html`<h2 class="b-next">${u('The next ones', 'Τα επόμενα')}</h2><ol class="n-rows b-rows" start="4" data-rows>${rest.map((x, i) => row(x, i + 3))}</ol>` : ''}
      ${o.rows.length > shown ? html`<button type="button" class="n-btn n-btn--soft n-btn--wide" data-act="b:more">${u('Show more', 'Δείξε κι άλλα')}</button>` : ''}${foot()}`);
    move(before); if (must) watch();
  }
  /* what a food's own record says: only for the rows somebody looks at, three at a time (the food database is shared). A record that cannot be read is said, never passed over. */
  function watch() {
    const slots = [...out.querySelectorAll('[data-ask]')].filter(n => !known(n.dataset.ask) || known(n.dataset.ask).partial), want = n => { if (!queue.includes(n)) { queue.push(n); next(); } };
    if (typeof IntersectionObserver === 'undefined') return slots.forEach(want); eye = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { eye.unobserve(e.target); want(e.target); } }, { rootMargin: '160px 0px' }); slots.forEach(n => eye.observe(n));
  }
  async function next() {
    if (busy >= 3 || signal?.aborted) return; const n = queue.shift(); if (!n) return; if (!n.isConnected) return next(); busy++; const code = n.dataset.ask; let p = null;
    try { const F = await import('./fs-fast-v119.mjs'), kept = await F.first(code, { country: market }).catch(() => null); p = kept?.product || null; /* an old copy that names it still warns when the new one does not come */ if (!p || kept.old) p = (await F.newest(code, { signal }))?.product || p; } catch {} busy--; if (signal?.aborted) return;
    if (p && !p.partial) know(p); if (n.isConnected) paint(n, p && !p.partial ? rowLine(p) : flagLine({ h: s('Not known. Read the pack.', 'Άγνωστο. Διάβασε τη συσκευασία.') })); next();
  }
  const get = async () => { bad = ''; data = null; draw(); try { const file = await load(pathOf(market, k.key), signal); if (signal?.aborted) return; if (!file) bad = 'none'; else data = openKind(file, { market, key: k.key }); } catch { if (signal?.aborted) return; bad = 'net'; } draw(); };

  on('b:who', b => { const id = b.dataset.arg, now = me(); setMe({ needs: id === 'all' ? [] : now.needs.includes(id) ? now.needs.filter(x => x !== id) : [...now.needs, id] }); });
  on('b:age', () => askAge()); on('b:allergy', () => sheet(u('What do you avoid?', 'Τι αποφεύγεις;'), allergyGrid())); on('b:again', get);
  on('b:form', b => { form = b.dataset.arg; shown = PAGE; draw({ walk: true }); out.querySelector(`[data-act="b:form"][data-arg="${form}"]`)?.focus({ preventScroll: true }); });
  on('b:more', () => { const n = shown; shown += PAGE; draw(); out.querySelectorAll('.b-rows .n-row__go')[n]?.focus({ preventScroll: true }); });
  const heard = e => { if (['me', 'profile', 'family'].includes(e.detail)) { if (bad === 'none' && data) bad = ''; draw({ walk: true }); } }; addEventListener('fs:next', heard); get();
  return () => { removeEventListener('fs:next', heard); eye?.disconnect(); queue.length = 0; };
}
