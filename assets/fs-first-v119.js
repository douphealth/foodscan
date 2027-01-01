/* The first screen for somebody new: three real cereals from their own shops, and "who is it for?". A touch on a need puts the best one first, with the number that decided.
 * It is the same ranking as the camera shelf (fs-shelf), and the choice is kept on the device: the first tap here already sets up the whole app. */
import { html, raw, u, num, badge, on, icon, paint, lang, sheet, listWords, NAME } from './fs-ui-v119.js';
import { me, setMe, profile } from './fs-store-v119.mjs';
import { codeOf } from './chunk-TTXUOT36-v119.js';
import { rankShelf, watched } from './fs-shelf-v119.mjs';
import { differences } from './fs-core-v119.mjs';
import { allergyGrid } from './fs-me-parts-v119.js';
import { localShelf } from './fs-local-v119.mjs';

export const WHO = () => [['all', u('Anyone', 'Όλους')], ['salt', u('Blood pressure', 'Πίεση')], ['sugar', u('Sugar', 'Ζάχαρη')], ['heart', u('Cholesterol', 'Χοληστερίνη')], ['muscle', u('Muscle', 'Μυς')], ['child', u('Child', 'Παιδί')], ['weight', u('Weight', 'Βάρος')], ['allergy', u('Allergy', 'Αλλεργία')]];
/* 112.0.1: the country chosen under Me comes first; "automatic" and "anywhere" leave it to the connection. The same three cereals at once, after a reload and on the next visit. */
export const country = () => codeOf(profile().country) || document.querySelector('meta[name="fs-country"]')?.content || '';
const g1 = v => `${num(v, v < 1 ? 2 : v < 10 ? 1 : 0)} g`, LEAST = { sugars: () => [u('Least sugar of the three', 'Η λιγότερη ζάχαρη από τα τρία'), u('Sugar is close here, so the letter decides', 'Η ζάχαρη είναι κοντά, οπότε αποφασίζει το γράμμα')], salt: () => [u('Least salt of the three', 'Το λιγότερο αλάτι από τα τρία'), u('Salt is close here, so the letter decides', 'Το αλάτι είναι κοντά, οπότε αποφασίζει το γράμμα')], saturatedFat: () => [u('Least saturated fat of the three', 'Τα λιγότερα κορεσμένα από τα τρία'), u('Saturated fat is close here, so the letter decides', 'Τα κορεσμένα είναι κοντά, οπότε αποφασίζει το γράμμα')], protein: () => [u('Most protein of the three', 'Η περισσότερη πρωτεΐνη από τα τρία'), u('Protein is close here, so the letter decides', 'Η πρωτεΐνη είναι κοντά, οπότε αποφασίζει το γράμμα')] };
const LESS = { sugar: () => u('less sugar', 'λιγότερη ζάχαρη'), salt: () => u('less salt', 'λιγότερο αλάτι'), sat: () => u('less saturated fat', 'λιγότερα κορεσμένα'), fiber: () => u('more fibre', 'περισσότερες ίνες'), protein: () => u('more protein', 'περισσότερη πρωτεΐνη') }, MORE = { sugar: () => u('more sugar', 'περισσότερη ζάχαρη'), salt: () => u('more salt', 'περισσότερο αλάτι'), sat: () => u('more saturated fat', 'περισσότερα κορεσμένα'), fiber: () => u('less fibre', 'λιγότερες ίνες'), protein: () => u('less protein', 'λιγότερη πρωτεΐνη') };

/** What the shelf shows for these needs: the order, the number under each pack and one sentence. Plain data, so the tests can read it. */
export function firstAnswer(items, m, stop = false) {
  const keys = watched(m), key = keys[0] || (m.needs.includes('weight') ? 'kcal' : ''), sorted = rankShelf(items.map(x => ({ ...x })), m)[0], order = sorted.items, best = stop ? null : sorted.best, n = x => x.product.nutrition;
  if (!best) return { order: stop ? items : order, best: null, key, keys };
  const rest = order.filter(x => x !== best), second = rest[0], v = key ? n(best)[key] : null, top = key && rest.every(x => key === 'protein' ? v >= n(x)[key] : v <= n(x)[key]), d = differences(second.product, best.product, 100), same = second.grade === best.grade;
  const against = d.find(x => !x.better && ({ sugar: 1, salt: 1, sat: 1 })[x.key]);
  return { order, best, key, keys, second, value: v, top, same, all: [best, ...rest].map(x => n(x)[key]), gain: d.find(x => x.better)?.key || '', against: against?.key || '', letters: rest.map(x => x.grade) };
}
const amount = (k, v) => k === 'kcal' ? `${num(v, 0)} kcal` : g1(v);
function words(a, m) {
  const p = a.best.product, two = a.second.product.name;
  let why = a.key === 'kcal' ? (Math.max(...a.all) <= Math.min(...a.all) * 1.2 ? u('The best letter. Calories are close in all three, so the size of the bowl counts more', 'Το καλύτερο γράμμα. Οι θερμίδες είναι κοντά και στα τρία, οπότε μετράει πιο πολύ το μέγεθος του μπολ') : u('The best letter: {v} in 100 g. The others: {x} and {y}', 'Το καλύτερο γράμμα: {v} στα 100 g. Τα άλλα: {x} και {y}', { v: amount('kcal', a.value), x: amount('kcal', a.all[1]), y: amount('kcal', a.all[2]) })) : a.key ? (a.top ? `${LEAST[a.key]()[0]}: ${u('{v} in 100 g', '{v} στα 100 g', { v: g1(a.value) })}` : LEAST[a.key]()[1]) : a.same && a.gain ? u('Nutri-Score {g}, like {n}, but {d}', 'Nutri-Score {g}, όπως το {n}, αλλά {d}', { g: a.best.grade, n: two, d: LESS[a.gain]() }) : u('Nutri-Score {g}. The others: {x} and {y}', 'Nutri-Score {g}. Τα άλλα: {x} και {y}', { g: a.best.grade, x: a.letters[0], y: a.letters[1] });
  const both = a.keys.length > 1 ? a.keys.map(k => `${NAME(k).toLowerCase()} ${g1(p.nutrition[k])}`).join(', ') : '';
  if (both) why = m.needs.includes('child') ? u('Salt and sugar first: {x} in 100 g', 'Πρώτα αλάτι και ζάχαρη: {x} στα 100 g', { x: a.keys.map(k => g1(p.nutrition[k])).join(` ${u('and', 'και')} `) }) : u('Best for all you chose. In 100 g: {x}', 'Το καλύτερο για όσα διάλεξες. Στα 100 g: {x}', { x: both });
  const but = a.key && a.key !== 'kcal' && a.against ? u('But {d} than {n}.', 'Όμως {d} από το {n}.', { d: MORE[a.against](), n: two }) : '';
  return { name: p.name, why: why + '.', but };
}
export function firstShelf(el, { askAge } = {}) {
  let at = country(), items = localShelf(at, lang()); const slots = new Map(), packs = () => html`${items.map(x => html`<a class="f-pack" href="#/p/${x.product.barcode}" data-code="${x.product.barcode}"><span class="f-pic"><img src="${x.image}" alt="" width="${x.size[0]}" height="${x.size[1]}" fetchpriority="high" decoding="async"></span><span class="f-tag">${badge(x.grade)}<b data-v></b></span><span class="sr" data-say></span></a>`)}<i class="f-edge" aria-hidden="true"></i>`;
  const blocked = () => { const p = profile(); return p.avoids.length > 0 || p.diet !== 'none'; };
  const chips = () => { const m = me(), n = profile().avoids.length; return html`${WHO().map(([k, w]) => { const is = k === 'all' ? !m.needs.length && !blocked() : k === 'allergy' ? n > 0 : m.needs.includes(k); return html`<button type="button" class="f-who ${is ? 'is-on' : ''}" data-act="${k === 'allergy' ? 'f:allergy' : 'f:who'}" data-arg="${k}" ${k === 'allergy' ? '' : raw(`aria-pressed="${is}"`)}>${w}${k === 'allergy' && n ? html` <b>${n}</b>` : ''}</button>`; })}`; };
  const line = () => { const m = me(); return m.needs.includes('child') && askAge ? html`${u('For a child of', 'Για παιδί')} <button type="button" class="f-age" data-act="f:age">${m.age === '11+' ? u('11 and over', '11 και πάνω') : u('{a} years', '{a} χρονών', { a: m.age.replace('-', '–') })}${icon('right', 16)}</button>` : u('It depends who it is for.', 'Εξαρτάται για ποιον είναι.'); };
  paint(el, html`<section class="f-first"><div class="f-ask"><h1>${u('Which one should I take?', 'Ποιο να πάρω;')}</h1><p class="f-for" id="f-for" data-for>${line()}</p><div class="f-chips" role="group" aria-labelledby="f-for" data-who>${chips()}</div></div>
    <div class="f-shelf" data-shelf>${packs()}</div>
    <div class="f-ans" data-ans aria-live="polite"></div>
    <a class="n-btn n-btn--main f-go" href="#/scan">${icon('scan', 24)}${u('Scan yours', 'Σκάναρε το δικό σου')}</a></section>`);
  const shelf = el.querySelector('[data-shelf]'), ans = el.querySelector('[data-ans]');
  const show = () => {
    const m = me(), stop = blocked(), a = firstAnswer(items, m, stop), unit = a.key && !stop;
    a.order.forEach((x, i) => { const c = x.product.barcode, n = shelf.querySelector(`[data-code="${c}"]`); n.style.setProperty('--at', i); slots.set(c, i); n.classList.toggle('is-best', x === a.best); n.querySelector('[data-v]').textContent = unit ? amount(a.key, x.product.nutrition[a.key]) : ''; n.querySelector('[data-say]').textContent = `${x.product.name}, ${x.product.brand}, Nutri-Score ${x.grade}${unit ? `, ${NAME(a.key)} ${amount(a.key, x.product.nutrition[a.key])}` : ''}`; });
    shelf.classList.toggle('is-open', !a.best);
    if (!a.best) return paint(ans, html`<b class="f-name">${u('First, the ingredients', 'Πρώτα τα συστατικά')}</b><p>${profile().avoids.length ? u('You avoid {x}. Scan a pack: that comes before every letter.', 'Αποφεύγεις {x}. Σκάναρε μια συσκευασία: αυτό μπαίνει πριν από κάθε γράμμα.', { x: listWords(profile().avoids) }) : u('Your diet comes before every letter. Scan a pack.', 'Η διατροφή σου μπαίνει πριν από κάθε γράμμα. Σκάναρε μια συσκευασία.')}</p>`);
    const w = words(a, m); paint(ans, html`<b class="f-name">${icon('check', 24)}${w.name}</b><p>${w.why}${w.but ? html` <span>${w.but}</span>` : ''}</p>`);
  };
  const redo = () => { if (country() !== at) { at = country(); items = localShelf(at, lang()); paint(shelf, packs()); } const row = el.querySelector('[data-who]'), had = document.activeElement?.closest?.('.f-who')?.dataset.arg; paint(row, chips()); paint(el.querySelector('[data-for]'), html`${line()}`); if (had) row.querySelector(`[data-arg="${had}"]`)?.focus({ preventScroll: true }); show(); };
  on('f:who', b => { const k = b.dataset.arg, m = me(); setMe({ needs: k === 'all' ? [] : m.needs.includes(k) ? m.needs.filter(x => x !== k) : [...m.needs, k] }); });
  on('f:age', () => askAge?.());
  on('f:allergy', () => sheet(u('What do you avoid?', 'Τι αποφεύγεις;'), allergyGrid()));
  show(); requestAnimationFrame(() => requestAnimationFrame(() => shelf.classList.add('is-live')));
  return redo;
}
