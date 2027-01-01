/* The list seen as one basket: its letters, one true sentence about it, and "Make it better": old -> new pairs that can be changed one by one or all at once, and taken back.
 * Every number comes from the foods on the list, for 100 g or ml. A food without a letter is counted as that, never as a bad one. The person is never judged.
 * The better choice comes only from choice() in fs-better (its rules for allergies, diets and everybody at home stay there); nothing is looked up before somebody asks for it. */
import { d as lookup } from './chunk-BIWX2LG4-v119.js';
import { html, s, u, num, HALF, many, badge, photo, icon, on, paint, toast, title, brandOf, money, know, known, packItem, assess, lang } from './fs-ui-v119.js';
import { me, shop, setShop, profile, people } from './fs-store-v119.mjs';
import { RANK, CUBE, half, bandOf, finite, cleanItem, swapOrder } from './fs-core-v119.mjs';
import { whyBest } from './fs-shelf-v119.mjs';
import { anyMust, hasMust, silent, fitsAll, openFor } from './fs-must-v119.mjs';
import { choice, choiceWord, whyNone, notThis, peek, GF } from './fs-better-v119.js';

/* ---- the basket: plain functions ---- */
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
/** How many packaged foods carry each letter. */
export function letters(items) {
  const packs = items.filter(i => i.kind === 'pack'), n = Object.fromEntries(LETTERS.map(g => [g, packs.filter(i => i.grade === g).length])), known = LETTERS.reduce((a, g) => a + n[g], 0);
  return { n: packs.length, by: n, known, none: packs.length - known, good: n.A + n.B };
}
const watched = p => [...(p?.needs?.includes('sugar') || p?.needs?.includes('child') ? ['sugars'] : []), ...(p?.needs?.includes('salt') || p?.needs?.includes('child') ? ['salt'] : []), ...(p?.needs?.includes('heart') ? ['saturatedFat'] : [])];
/** What stands out in the packaged foods for 100 g or ml: { key, most, foods }. most: these one or two together have more than half of it, and every food's number is known.
 *  { key: '' }: nothing is high, and every number is known. null: the numbers do not say enough. What the person watches comes first. */
export function standsOut(items, person = null) {
  const packs = items.filter(i => i.kind === 'pack'), mine = watched(person), keys = ['sugars', 'salt', 'saturatedFat'], val = (i, k) => i.n?.[k], full = k => packs.every(i => finite(val(i, k)));
  const high = Object.fromEntries(keys.map(k => [k, packs.filter(i => bandOf({ basis: i.basis, nutrition: i.n }, k) === 'high' && finite(val(i, k))).sort((a, b) => val(b, k) - val(a, k))]));
  const key = [...mine, ...keys.filter(k => !mine.includes(k)).sort((a, b) => high[b].length - high[a].length)].find(k => high[k].length); if (!key) return packs.length && keys.every(full) ? { key: '', most: false, foods: [] } : null;
  const l = high[key], sum = packs.reduce((a, i) => a + (val(i, key) || 0), 0); let n = 0, held = 0; while (n < l.length && held <= sum / 2) held += val(l[n++], key);
  const most = full(key) && packs.length >= 3 && held > sum / 2 && n <= 2 && n <= packs.length / 2; return { key, most, foods: most ? l.slice(0, n) : l };
}
const short = t => { const w = String(t || '').trim(); if (w.length <= 32) return w; const c = w.slice(0, 31), i = c.lastIndexOf(' '); return (i > 14 ? c.slice(0, i) : c).replace(/[\s,.–-]+$/, '') + '…'; };
const per = l => { const ml = l.some(i => i.basis === 'ml'), g = l.some(i => i.basis !== 'ml'); return ml && g ? u('100 g or ml', '100 g ή ml') : ml ? '100\u00a0ml' : '100\u00a0g'; };   // a number and its unit stay on one line
/** The first sentence: letters only. With something to avoid it says "A or B", not "good": a letter knows nothing about allergies. */
export function letterWords(c, must = false) {
  const v = { a: num(c.good), n: num(c.n) }, none = c.none ? ' ' + many(c.none, ['{n} has no letter.', '{n} δεν έχει γράμμα.'], ['{n} have no letter.', '{n} δεν έχουν γράμμα.']) : '';
  return (!c.good ? u('None of the {n} packaged foods has A or B.', 'Κανένα από τα {n} συσκευασμένα δεν έχει A ή B.', v)
    : c.good === c.n ? must ? u('All {n} packaged foods have A or B.', 'Και τα {n} συσκευασμένα έχουν A ή B.', v) : u('All {n} packaged foods have a good letter.', 'Και τα {n} συσκευασμένα έχουν καλό γράμμα.', v)
      : c.good === 1 ? must ? u('1 of {n} packaged foods has A or B.', '1 από τα {n} συσκευασμένα έχει A ή B.', v) : u('1 of {n} packaged foods has a good letter.', '1 από τα {n} συσκευασμένα έχει καλό γράμμα.', v)
        : must ? u('{a} of {n} packaged foods have A or B.', '{a} από τα {n} συσκευασμένα έχουν A ή B.', v) : u('{a} of {n} packaged foods have a good letter.', '{a} από τα {n} συσκευασμένα έχουν καλό γράμμα.', v)) + none;
}
/** The second sentence: where the sugar, the salt or the saturated fat is. '' when the numbers do not say. */
export function outWords(x, packs = []) {
  if (!x) return ''; if (!x.key) return u('None of them is high in sugar, salt or saturated fat.', 'Κανένα δεν έχει πολλή ζάχαρη, πολύ αλάτι ή πολλά κορεσμένα.');
  const v = { u: per(packs), n: num(x.foods.length), a: x.foods.slice(0, x.most ? 2 : 1).map(i => short(i.name)).join(` ${s('and', 'και')} `) }, one = x.foods.length === 1;
  if (x.most) return x.key === 'sugars' ? one ? u('In {u}, one food has most of the sugar: {a}.', 'Στα {u}, ένα τρόφιμο έχει την περισσότερη ζάχαρη: {a}.', v) : u('In {u}, two foods have most of the sugar: {a}.', 'Στα {u}, δύο τρόφιμα έχουν την περισσότερη ζάχαρη: {a}.', v)
    : x.key === 'salt' ? one ? u('In {u}, one food has most of the salt: {a}.', 'Στα {u}, ένα τρόφιμο έχει το περισσότερο αλάτι: {a}.', v) : u('In {u}, two foods have most of the salt: {a}.', 'Στα {u}, δύο τρόφιμα έχουν το περισσότερο αλάτι: {a}.', v)
      : one ? u('In {u}, one food has most of the saturated fat: {a}.', 'Στα {u}, ένα τρόφιμο έχει τα περισσότερα κορεσμένα: {a}.', v) : u('In {u}, two foods have most of the saturated fat: {a}.', 'Στα {u}, δύο τρόφιμα έχουν τα περισσότερα κορεσμένα: {a}.', v);
  return x.key === 'sugars' ? one ? u('One food is high in sugar: {a}.', 'Ένα τρόφιμο έχει πολλή ζάχαρη: {a}.', v) : u('{n} foods are high in sugar, first {a}.', '{n} τρόφιμα έχουν πολλή ζάχαρη, πρώτο: {a}.', v)
    : x.key === 'salt' ? one ? u('One food is high in salt: {a}.', 'Ένα τρόφιμο έχει πολύ αλάτι: {a}.', v) : u('{n} foods are high in salt, first {a}.', '{n} τρόφιμα έχουν πολύ αλάτι, πρώτο: {a}.', v)
      : one ? u('One food is high in saturated fat: {a}.', 'Ένα τρόφιμο έχει πολλά κορεσμένα: {a}.', v) : u('{n} foods are high in saturated fat, first {a}.', '{n} τρόφιμα έχουν πολλά κορεσμένα, πρώτο: {a}.', v);
}
/** Everything the card says, as text. */
export function basketWords(items, { person = null, must = false, mine = true } = {}) {
  const c = letters(items), packs = items.filter(i => i.kind === 'pack');
  return letterWords(c, must) + ' ' + (must ? mine ? u('The letters say nothing about what you avoid.', 'Τα γράμματα δεν λένε τίποτα για όσα αποφεύγεις.') : u('The letters say nothing about what you avoid at home.', 'Τα γράμματα δεν λένε τίποτα για όσα αποφεύγετε στο σπίτι.') : outWords(standsOut(items, person), packs));
}
/** From two foods with a letter on. */
export const hasBasket = items => letters(items).known >= 2;
/** against: how many foods on the list have something that somebody at home must not eat (0 while that is not known). */
export function basketCard(items, { zones = '', against = 0 } = {}) {
  const c = letters(items), must = anyMust(), seg = (g, n) => html`<li class="k-seg ${g ? 'n-g-' + g : 'k-seg--no'}" data-css="flex-grow:${n}"><b aria-hidden="true">${g || '?'}</b><span aria-hidden="true">${n}</span><span class="sr">${g ? u('{n} with the letter {g}', '{n} με γράμμα {g}', { n, g }) : many(n, ['{n} has no letter.', '{n} δεν έχει γράμμα.'], ['{n} have no letter.', '{n} δεν έχουν γράμμα.'])}</span></li>`;
  return html`<section class="n-trolley k-basket" aria-labelledby="k-b"><h2 id="k-b">${u('Your basket', 'Το καλάθι σου')}</h2>
    ${must && against ? html`<p class="k-against">${icon('alert', 20)}<span>${many(against, ['{n} food goes against what you have set. See its line.', '{n} τρόφιμο δεν ταιριάζει με όσα έχεις ορίσει. Δες τη γραμμή του.'], ['{n} foods go against what you have set. See their lines.', '{n} τρόφιμα δεν ταιριάζουν με όσα έχεις ορίσει. Δες τις γραμμές τους.'])}</span></p>` : ''}
    <p class="k-say">${basketWords(items, { person: me(), must, mine: hasMust(profile()) })}</p>
    <ul class="k-bar">${LETTERS.filter(g => c.by[g]).map(g => seg(g, c.by[g]))}${c.none ? seg('', c.none) : ''}</ul>${zones}</section>`;
}

/* ---- changing the list, and back ---- */
/** The new food in the old one's place, with its amount. When the new one is on the list already, they become one line. -> { list, undo } or null */
export function swapIn(list, id, item, now = Date.now()) {
  const at = list.findIndex(i => i.id === id), old = list[at], put = old && cleanItem({ ...item, qty: old.qty, done: false, at: now, was: old.name }); if (!put || put.id === id) return null;
  const twin = list.find(i => i.id === put.id) || null, one = twin && !twin.done ? { ...put, qty: Math.min(99, twin.qty + old.qty), was: [twin.was, old.name].filter(Boolean).join(', ').slice(0, 140) } : put;
  return { list: list.flatMap(i => (i.id === id ? [one] : i.id === put.id ? [] : [i])), undo: { id: put.id, at, old, twin } };
}
/** Takes one change back in the list as it is now. shared: another change still stands on the same new food. */
export function swapBack(list, { id, at, old, twin }, shared = false) {
  const rest = list.filter(i => i.id !== old.id), k = rest.findIndex(i => i.id === id); if (k < 0) return [...rest.slice(0, at), old, ...rest.slice(at)];
  const now = rest[k], was = now.was === old.name ? '' : now.was.replace(', ' + old.name, '').replace(old.name + ', ', '');
  return [...rest.slice(0, k), old, ...(twin?.done ? [twin] : (twin || shared) && now.qty > old.qty ? [{ ...now, qty: now.qty - old.qty, was }] : []), ...rest.slice(k + 1)];
}
/** Which foods to look for: first what this person must not eat, then D, E and what is high in what the person watches, the furthest first. */
export function toImprove(items, person, hit = () => false) {
  const open = items.filter(i => i.kind === 'pack' && !i.done), out = open.filter(hit); let rest = open.filter(i => !out.includes(i));
  for (let l = swapOrder(rest, person); l.length; l = swapOrder(rest, person)) { const now = l; out.push(...now); rest = rest.filter(i => !now.includes(i)); }
  return out;
}
/** The difference for 100 g or ml in plain words: at most two that speak for the new food and one against it. */
export function changeWords(from, to, person = null) {
  const w = from.basis === 'ml' ? '100\u00a0ml' : '100\u00a0g';
  return whyBest({ product: to }, { product: from }, person).map(d => { const n = Math.abs(d.d), less = d.d < 0, v = { u: w, g: num(n, n < 1 ? 2 : n < 10 ? 1 : 0), n: HALF(n / CUBE) }, one = half(n / CUBE) <= 1;
    return { better: d.better, t: d.key === 'sugar' ? less ? one ? u('{n} sugar cube less in {u}', '{n} κύβος ζάχαρη λιγότερος στα {u}', v) : s('{n} sugar cubes less in {u}', '{n} κύβοι ζάχαρη λιγότεροι στα {u}', v) : one ? u('{n} sugar cube more in {u}', '{n} κύβος ζάχαρη παραπάνω στα {u}', v) : u('{n} sugar cubes more in {u}', '{n} κύβοι ζάχαρη παραπάνω στα {u}', v)
      : d.key === 'salt' ? less ? s('{g} g less salt in {u}', '{g} g λιγότερο αλάτι στα {u}', v) : u('{g} g more salt in {u}', '{g} g περισσότερο αλάτι στα {u}', v)
        : d.key === 'sat' ? less ? s('{g} g less saturated fat in {u}', '{g} g λιγότερα κορεσμένα στα {u}', v) : u('{g} g more saturated fat in {u}', '{g} g περισσότερα κορεσμένα στα {u}', v)
          : d.key === 'fiber' ? less ? u('{g} g less fibre in {u}', '{g} g λιγότερες φυτικές ίνες στα {u}', v) : u('{g} g more fibre in {u}', '{g} g περισσότερες φυτικές ίνες στα {u}', v)
            : less ? u('{g} g less protein in {u}', '{g} g λιγότερη πρωτεΐνη στα {u}', v) : u('{g} g more protein in {u}', '{g} g περισσότερη πρωτεΐνη στα {u}', v) }; });
}

/* ---- "Make it better" ---- */
const PER_GO = 12, AT_ONCE = 2;   // the food database is shared: a dozen foods for one press, two at the same time
const kept = { sig: '', res: new Map() };   // what was found stays while the app is open, for the same person, home and language only
const sig = () => JSON.stringify([me(), profile(), people(), lang()]);
/** Contains what the visitor avoids: the same case in which the product screen looks for one "without it". */
const against = p => !!p && openFor(p).some(x => !x.person && x.label.state === 'hit');
export function makeBetter({ el, signal, redraw, hit }) {
  let run = null; const q = x => el.querySelector(x), stop = () => { run?.ac.abort(); run = null; };
  const res = () => { const now = sig(); if (kept.sig !== now) { stop(); kept.sig = now; kept.res = new Map(); } return kept.res; };
  /* what was just put in for another food is not looked for again */ const order = items => { const put = new Set([...res().values()].filter(x => x.k === 'done').map(x => x.undo.id)); return toImprove(items, me(), hit).filter(i => !put.has(i.id)); }, alone = r => `[data-arg="${CSS.escape(r)}"]`;
  /** What was found, for the foods that are on the list now. */
  function rows(items) {
    const r = res(), on_ = new Map(items.map(i => [i.id, i])), out = { offer: [], done: [], none: [], late: [] };
    for (const [id, x] of [...r]) { const here = on_.get(id); if (x.k === 'done') { if (here) r.delete(id); else { const n = on_.get(x.undo.id); if (n && !n.done) out.done.push([id, x]); } } else if (here && !here.done) out[x.k].push([id, x]); }
    return out;
  }
  const said = r => (run ? u('Looking: {a} of {n}', 'Ψάχνουμε: {a} από {n}', { a: num(run.done), n: num(run.of) }) : r.offer.length ? changes(r.offer.length) : r.none.length ? many(r.none.length, ['Nothing better found for {n} food.', 'Δεν βρέθηκε καλύτερο για {n} τρόφιμο.'], ['Nothing better found for {n} foods.', 'Δεν βρέθηκε καλύτερο για {n} τρόφιμα.']) : '');
  const changes = n => many(n, ['{n} change you can make', '{n} αλλαγή που μπορείς να κάνεις'], ['{n} changes you can make', '{n} αλλαγές που μπορείς να κάνεις']);
  const changed = n => (n > 1 ? u('{n} foods changed on your list', '{n} τρόφιμα άλλαξαν στη λίστα σου', { n: num(n) }) : s('Changed on your list', 'Άλλαξε στη λίστα σου'));
  const side = (p, g, cls, code) => html`<a class="k-side ${cls}" href="#/p/${code}"><span class="k-pic">${photo(p)}${badge(g)}</span><b>${title(p)}</b><small>${brandOf(p)}</small></a>`;
  const pack = () => html`<p class="k-must">${icon('shield', 18)}<span>${s('Its record does not name it. Read the package before you buy.', 'Τα στοιχεία του δεν το αναφέρουν. Διάβασε τη συσκευασία πριν το πάρεις.')}</span></p>`;
  const pair = ([id, x]) => { const w = silent(x.base) ? [] : changeWords(x.base, x.to, me()); return html`<li class="k-pair"><div class="k-two">${side(x.from, x.from.grade, 'k-old', x.from.ref)}${icon('arrow', 24)}${side(x.to, x.grade, 'k-new', x.to.barcode)}</div>
    <div class="k-why"><p class="k-kind ${x.step === 'small' || x.similar ? 'k-small' : ''}">${x.out ? s('Without it', 'Χωρίς αυτό') : choiceWord(x)}${x.price ? html`<span>${money(x.price.price, x.price.currency)} ${x.price.shop}</span>` : ''}</p>${w.length ? html`<ul>${w.map(d => html`<li class="${d.better ? 'k-good' : 'k-more'}">${icon(d.better ? 'check' : 'info', 18)}<span>${d.t}</span></li>`)}</ul>` : ''}${anyMust() ? pack() : ''}</div>
    <div class="k-acts"><button type="button" class="n-btn n-btn--soft" data-act="k:swap" data-arg="${id}" aria-label="${s('Change {a} to {b}', 'Άλλαξε {a} με {b}', { a: x.from.name, b: title(x.to) })}">${icon('swap', 20)}${s('Change', 'Άλλαξε')}</button><button type="button" class="n-lnk k-no" data-act="k:not" data-arg="${id}" aria-label="${u('Not a good match: {name}', 'Δεν ταιριάζει: {name}', { name: title(x.to) })}">${u('Not a good match', 'Δεν ταιριάζει')}</button></div></li>`; };
  const line = (p, g, a, b, end) => html`<li class="k-line"><span class="k-pic">${photo(p)}${badge(g)}</span><p><b>${a}</b><small>${b}</small></p>${end}</li>`;
  function inside(items) {
    const r = rows(items), left = order(items).filter(i => !res().has(i.id)).length;
    if (!run && !r.offer.length && !r.done.length && !r.none.length && !r.late.length) return left ? html`<button type="button" class="n-btn n-btn--main n-btn--wide" data-act="k:find">${icon('swap', 22)}${u('Make it better', 'Κάν’ το καλύτερο')}</button><p class="n-mute k-hint">${many(left, ['We look for a better choice for {n} food.', 'Ψάχνουμε κάτι καλύτερο για {n} τρόφιμο.'], ['We look for a better choice for {n} foods.', 'Ψάχνουμε κάτι καλύτερο για {n} τρόφιμα.'])}</p>` : '';
    let all = items; if (r.offer.length > 1) for (const [id, x] of r.offer) all = swapIn(all, id, { ...packItem(x.to), grade: x.grade })?.list || all; const was = letters(items), then = letters(all);
    return html`<h2 class="k-h" tabindex="-1">${r.offer.length ? changes(r.offer.length) : r.done.length ? changed(r.done.length) : u('Make it better', 'Κάν’ το καλύτερο')}</h2>
      ${run ? html`<div class="k-run"><p aria-hidden="true">${said(r)}</p><progress max="${run.of}" value="${run.done}" aria-hidden="true"></progress><button type="button" class="n-btn n-btn--soft" data-act="k:stop">${u('Stop', 'Σταμάτα')}</button></div>`
        : r.offer.length > 1 ? html`<div class="k-all">${then.good > was.good && then.good > 1 ? html`<p>${u('With all of them, {a} of {n} packaged foods have A or B.', 'Με όλες, {a} από τα {n} συσκευασμένα έχουν A ή B.', { a: num(then.good), n: num(then.n) })}</p>` : ''}<button type="button" class="n-btn n-btn--main n-btn--wide" data-act="k:all">${icon('swap', 22)}${u('Change all {n}', 'Άλλαξε και τα {n}', { n: num(r.offer.length) })}</button></div>` : ''}
      ${r.offer.length ? html`<ul class="k-pairs">${r.offer.map(pair)}</ul>` : ''}
      ${r.done.length || r.none.length || r.late.length ? html`<ul class="k-lines">${r.done.map(([id, x]) => line(x.to, x.grade, title(x.to), s('instead of {name}', 'αντί για {name}', { name: x.from.name }), html`<button type="button" class="n-btn n-btn--soft" data-act="k:undo" data-arg="${id}" aria-label="${u('Undo: {name}', 'Αναίρεση: {name}', { name: title(x.to) })}">${s('Undo', 'Αναίρεση')}</button>`))}
        ${r.none.map(([, x]) => line(x.from, x.from.grade, x.from.name, x.gf ? html`${x.why} <a href="#/s/${encodeURIComponent(x.gf)}">${s('Search: {q}', 'Ψάξε: {q}', { q: x.gf })}</a>` : x.why, ''))}${r.late.map(([, x]) => line(x.from, x.from.grade, x.from.name, whyNone({ state: 'unavailable' }), ''))}</ul>` : ''}
      ${!run && r.late.length ? html`<button type="button" class="n-btn n-btn--soft" data-act="k:find">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>` : !run && left ? html`<button type="button" class="n-btn n-btn--soft" data-act="k:find">${icon('swap', 20)}${many(left, ['Look for {n} more', 'Ψάξε για άλλο {n}'], ['Look for {n} more', 'Ψάξε για άλλα {n}'])}</button>` : ''}`;
  }
  /** '' when there is nothing to change and nothing to say. */
  const view = items => { const v = inside(items); return v ? html`<section class="n-swaps k-better" data-swaps><p class="sr" role="status" data-said>${said(rows(items))}</p><div data-k>${v}</div></section>` : ''; };
  const focus = (...l) => { const e = l.map(q).find(Boolean); e?.focus({ preventScroll: true }); };
  /* only this part is drawn again while it works; the button that had the focus keeps it */
  function show() {
    const b = q('[data-k]'), items = shop(); if (!b) return redraw(); const a = b.contains(document.activeElement) ? document.activeElement : null, sel = a?.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.arg ? alone(a.dataset.arg) : ''}` : '';
    paint(b, inside(items) || ''); const t = q('[data-said]'), w = said(rows(items)); if (t && t.textContent !== w) t.textContent = w; if (a) focus(...(sel ? [sel] : []), '[data-act="k:stop"]', '.k-h');
  }
  async function ask(from, base, sg) {
    const r = await choice(base, { signal: sg, max: 1 }), out = against(base), o = r.offers[0], f = { ...from, grade: assess(base).grade || from.grade };
    if (o) return { k: 'offer', from: f, base, to: know(o.product), grade: o.grade, step: o.step, similar: o.similar, out };
    // "already good" is about the letter: never said of a food that somebody here must not eat
    return r.state === 'unavailable' ? { k: 'late', from: f } : { k: 'none', from: f, why: whyNone(r.state === 'already-good' && silent(base) ? { state: 'nothing', looked: 0 } : r), gf: out ? GF(base) : '' };
  }
  async function look(i, sg) { try { const k = known(i.ref), base = k && !k.partial ? k : know((await lookup(i.ref, { signal: sg })).product); return await ask(i, base, sg); } catch (e) { if (sg.aborted) throw e; return { k: 'late', from: i }; } }
  async function prices(l, sg) { const need = l.filter(x => x.k === 'offer' && x.price === undefined); if (!need.length) return; const got = await peek(need.map(x => String(x.to.barcode)), sg).catch(() => ({})); for (const x of need) x.price = got[x.to.barcode] || null; }

  on('k:find', async () => {
    if (run) return; const r = res(), todo = order(shop()).filter(i => (r.get(i.id)?.k || 'late') === 'late').slice(0, PER_GO); if (!todo.length) return;
    const ac = new AbortController(), mine = run = { ac, done: 0, of: todo.length }, gone = () => ac.abort(); signal?.addEventListener('abort', gone, { once: true }); show();
    const work = async () => { while (todo.length && !ac.signal.aborted) { const i = todo.shift(); let x; try { x = await look(i, ac.signal); } catch { return; } if (ac.signal.aborted) return; r.set(i.id, x); mine.done++; show(); } };
    await Promise.all(Array.from({ length: AT_ONCE }, work)); if (!ac.signal.aborted) await prices([...r.values()], ac.signal);
    signal?.removeEventListener('abort', gone); if (signal?.aborted || run !== mine) return; run = null; show();
  });
  on('k:stop', () => { stop(); show(); focus('[data-act="k:all"]', '[data-act="k:swap"]', '[data-act="k:find"]'); });
  on('k:not', async b => {
    const r = res(), id = b.dataset.arg, x = r.get(id); if (x?.k !== 'offer') return; notThis(x.base, x.to); let y; try { y = await ask(x.from, x.base, signal); } catch { y = { k: 'late', from: x.from }; } if (signal?.aborted) return;
    if (y.k === 'none') y.why = whyNone({ state: 'nothing', looked: 0 }); await prices([y], signal); if (signal?.aborted || r !== kept.res) return; r.set(id, y); show(); focus(`[data-act="k:swap"]${alone(id)}`, '[data-act="k:swap"]', '.k-h');
  });
  /** One or many changes in one step, with one "Undo" for all of them. */
  function change(ids) {
    const r = res(), before = shop(), done = []; let l = before;
    for (const id of ids) { const x = r.get(id); if (x?.k !== 'offer') continue; if (!fitsAll(x.to)) { r.delete(id); continue; } const n = swapIn(l, id, { ...packItem(x.to), grade: x.grade }); if (n) { l = n.list; done.push([id, { ...x, k: 'done', undo: n.undo }]); } }
    if (!done.length) return show(); for (const [id, x] of done) r.set(id, x); setShop(l); redraw(); const after = JSON.stringify(shop()); focus(`[data-act="k:undo"]${alone(done[0][0])}`);
    toast(changed(done.length) + (anyMust() ? '. ' + s('Read every pack: recipes change.', 'Διάβαζε κάθε συσκευασία: οι συνταγές αλλάζουν.') : ''), { tone: 'good', action: { label: s('Undo', 'Αναίρεση'), run: () => back(done, JSON.stringify(shop()) === after ? before : null, r) } });
  }
  /** exact: nothing else happened on the list since, so it becomes what it was, in the same order. */
  function back(done, exact = null, from = res()) {
    const r = res(); let l = shop(); for (const [id, x] of [...done].reverse()) { l = swapBack(l, x.undo, [...r].some(([k, y]) => k !== id && y.k === 'done' && y.undo.id === x.undo.id)); const { undo, ...y } = x; if (r === from) r.set(id, { ...y, k: 'offer' }); }   // another person or another rule since: the offer is not shown again
    setShop(exact || l); redraw(); focus(`[data-act="k:swap"]${alone(done[0][0])}`);
  }
  on('k:swap', b => change([b.dataset.arg])); on('k:all', () => change(rows(shop()).offer.map(([id]) => id)));
  on('k:undo', b => { const x = res().get(b.dataset.arg); if (x?.k === 'done') back([[b.dataset.arg, x]]); });
  return { view, stop };
}
