/* The allergy picker, shared by Start and Me. */
import { g as options, a as wishes } from './chunk-TTXUOT36-v119.js';
import { html, s, u, num, on, icon, sheet, closeSheet, toast, ALLERGEN } from './fs-ui-v119.js';
import { me, profile, setProfile, setMe } from './fs-store-v119.mjs';
import { OWN, limitsFor, cleanWords } from './fs-core-v119.mjs';
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const NICE = k => ({ nuts: s('Nuts', 'Ξηροί καρποί'), crustaceans: s('Shellfish', 'Γαρίδες, καβούρια'), molluscs: s('Molluscs', 'Καλαμάρι, μύδια') })[k] || cap(ALLERGEN(k));
export const tick = (key, isOn) => html`<button type="button" class="n-chip ${isOn ? 'is-on' : ''}" aria-pressed="${String(isOn)}" data-act="n:avoid" data-arg="${key}">${isOn ? icon('check', 18) : ''}${NICE(key)}</button>`;
export function allergyGrid({ done = true } = {}) {
  const p = profile();
  return html`<p class="n-mute">${s('We warn you when a food’s record names it. A record can be wrong or old: always read the package.', 'Σε προειδοποιούμε όταν τα στοιχεία ενός τροφίμου το αναφέρουν. Μπορεί να είναι λάθος ή παλιά: διάβαζε πάντα τη συσκευασία.')}</p>
    <div class="n-chips" data-avoids>${options.filter(o => !wishes.has(o.key)).map(o => tick(o.key, p.avoids.includes(o.key)))}</div>
    <details class="n-inline"><summary>${s('Things you simply prefer to avoid', 'Πράγματα που απλώς δεν θέλεις')}</summary><div class="n-chips">${options.filter(o => wishes.has(o.key)).map(o => tick(o.key, p.avoids.includes(o.key)))}</div></details>
    <details class="n-inline" ${p.words?.length ? 'open' : ''}><summary>${u('Your own words', 'Δικές σου λέξεις')}</summary><div data-own>${ownBox()}</div></details>
    ${done ? html`<div class="n-acts"><button type="button" class="n-btn n-btn--main" data-act="n:close">${s('Done', 'Έτοιμο')}</button></div>` : ''}`;
}
/* 114: anything else a person wants to be told about: coriander, E621, coconut. Found or not said: a word in another language is never taken for "it is not in there". */
const ownBox = () => html`<p class="n-mute">${u('Write it as the label writes it, for example coconut or E621. We tell you when a food names it.', 'Γράψ’ το όπως το γράφει η ετικέτα, π.χ. καρύδα ή E621. Σου το λέμε όταν ένα τρόφιμο το αναφέρει.')}</p>${(profile().words || []).length ? html`<div class="n-chips">${profile().words.map(w => html`<button type="button" class="n-chip is-on" data-act="n:word-off" data-arg="${w}" aria-label="${u('Remove: {w}', 'Βγάλε: {w}', { w })}">${w}${icon('x', 16)}</button>`)}</div>` : ''}<div class="n-word"><input type="text" maxlength="30" autocomplete="off" enterkeyhint="done" data-word aria-label="${u('A word to avoid', 'Μια λέξη που αποφεύγεις')}" placeholder="${u('Coconut, E621…', 'Καρύδα, E621…')}"><button type="button" class="n-btn n-btn--soft" data-act="n:word">${u('Add', 'Πρόσθεσε')}</button></div>`;
const again = box => { if (box) { box.innerHTML = ownBox().__raw; } };
function addWord(box) { const i = box?.querySelector('[data-word]'); if (!i) return; const p = profile(), had = p.words || [], next = cleanWords([...had, ...i.value.split(/[,;]/)]); if (next.length === had.length) { if (i.value.trim()) toast(had.length >= 12 ? u('Twelve words at most', 'Το πολύ δώδεκα λέξεις') : u('Three letters or more, once', 'Τουλάχιστον τρία γράμματα, μία φορά')); i.focus(); return; } setProfile({ ...p, words: next }); again(box); box.querySelector('[data-word]').focus(); dispatchEvent(new CustomEvent('fs:next', { detail: 'profile' })); }
on('n:word', b => addWord(b.closest('[data-own]')));
on('n:word-off', b => { const box = b.closest('[data-own]'), p = profile(); setProfile({ ...p, words: (p.words || []).filter(w => w !== b.dataset.arg) }); again(box); box?.querySelector('[data-word]').focus(); dispatchEvent(new CustomEvent('fs:next', { detail: 'profile' })); });
if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target?.matches?.('[data-word]')) { e.preventDefault(); addWord(e.target.closest('[data-own]')); } });

/* 114: the day's limits. Official until the person sets their own; a child's go by age. */
const LIMIT = () => [['salt', u('Salt, at most', 'Αλάτι, το πολύ'), 'g'], ['sugar', u('Added sugar, at most', 'Πρόσθετη ζάχαρη, το πολύ'), 'g'], ['sat', u('Saturated fat, at most', 'Κορεσμένα λιπαρά, το πολύ'), 'g'], ['fiber', u('Fibre, at least', 'Φυτικές ίνες, τουλάχιστον'), 'g'], ['plants', u('Fruit and vegetables, at least', 'Φρούτα και λαχανικά, τουλάχιστον'), ''], ['protein', u('Protein', 'Πρωτεΐνη'), 'g'], ['kcal', u('Energy', 'Ενέργεια'), 'kcal']];
const shown = (k, v, unit) => (k === 'plants' ? u('{n} portions', '{n} μερίδες', { n: num(v / 80) }) : `${num(v, 1)} ${unit}`);
export const limitLine = () => { const m = me(), own = m.needs.includes('child') ? {} : m.own, l = LIMIT().filter(([k]) => k in own).slice(0, 2).map(([k, w, x]) => `${w.split(',')[0]} ${shown(k, own[k], x)}`); return m.needs.includes('child') ? u('By the child’s age', 'Ανάλογα με την ηλικία του παιδιού') : l.length ? l.join(' · ') + (Object.keys(own).length > 2 ? '…' : '') : u('The official ones: WHO and EU', 'Τα επίσημα: ΠΟΥ και ΕΕ'); };
function limitRows() { const m = me(), l = limitsFor(m), own = m.own; return html`${LIMIT().map(([k, w, x]) => html`<li><span><b>${w}</b><small>${k in own ? u('yours', 'δικό σου') : u('official', 'επίσημο')}</small></span><span class="n-lim"><button type="button" data-act="n:limit" data-arg="${k}:-1" ${l[k] <= OWN[k][0] ? 'disabled' : ''} aria-label="${u('Less: {w}', 'Λιγότερο: {w}', { w })}">−</button><output>${shown(k, l[k], x)}</output><button type="button" data-act="n:limit" data-arg="${k}:1" ${l[k] >= OWN[k][1] ? 'disabled' : ''} aria-label="${u('More: {w}', 'Περισσότερο: {w}', { w })}">+</button></span></li>`)}`; }
export function openLimits() {
  if (me().needs.includes('child')) { sheet(u('Your day’s limits', 'Τα όρια της ημέρας σου'), html`<p>${u('With “Child” on, the limits follow the age. Turn it off to set your own.', 'Με ανοιχτό το «Παιδί», τα όρια πάνε με την ηλικία. Κλείσ’ το για να βάλεις δικά σου.')}</p>`); return; }
  sheet(u('Your day’s limits', 'Τα όρια της ημέρας σου'), html`<p class="n-mute">${u('My day and every product count with these. Has your doctor or dietitian given you a number? Put it here.', 'Με αυτά μετράνε η μέρα σου και κάθε προϊόν. Σου έχει δώσει αριθμό ο γιατρός ή ο διαιτολόγος σου; Βάλ’ τον εδώ.')}</p><ul class="n-limits" data-limits>${limitRows()}</ul><div class="n-acts"><button type="button" class="n-btn n-btn--main" data-act="n:close">${s('Done', 'Έτοιμο')}</button><button type="button" class="n-btn n-btn--soft" data-act="n:limit0">${u('Back to the official ones', 'Πίσω στα επίσημα')}</button></div>`);
}
const redraw = focus => { const b = document.querySelector('[data-limits]'); if (!b) return; b.innerHTML = limitRows().__raw; const f = focus && b.querySelector(`[data-arg="${focus}"]`); (f?.disabled ? f.parentElement.querySelector('button:not([disabled])') : f)?.focus(); };
on('n:limits', openLimits);
on('n:limit', b => { const [k, d] = b.dataset.arg.split(':'), m = me(), v = limitsFor(m)[k] + Number(d) * OWN[k][2]; setMe({ own: { ...m.own, [k]: v } }); redraw(b.dataset.arg); });
on('n:limit0', () => { setMe({ own: {} }); redraw(); toast(u('The official limits are back', 'Γύρισαν τα επίσημα όρια')); });
on('n:close', closeSheet);
on('n:avoid', b => { const k = b.dataset.arg, p = profile(), has = p.avoids.includes(k); setProfile({ ...p, avoids: has ? p.avoids.filter(x => x !== k) : [...p.avoids, k] }); const t = document.createElement('div'); t.innerHTML = tick(k, !has).__raw; const n = t.firstElementChild; b.replaceWith(n); n.focus(); dispatchEvent(new CustomEvent('fs:next', { detail: 'profile' })); });
on('n:age', b => { setMe({ age: b.dataset.arg }); closeSheet(); });
