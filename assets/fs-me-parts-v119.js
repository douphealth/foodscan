/* The allergy picker, shared by Start and Me. */
import { g as options, a as wishes } from './chunk-TTXUOT36-v119.js';
import { html, s, on, icon, closeSheet, ALLERGEN } from './fs-ui-v119.js';
import { profile, setProfile, setMe } from './fs-store-v119.mjs';
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const NICE = k => ({ nuts: s('Nuts', 'Ξηροί καρποί'), crustaceans: s('Shellfish', 'Γαρίδες, καβούρια'), molluscs: s('Molluscs', 'Καλαμάρι, μύδια') })[k] || cap(ALLERGEN(k));
export const tick = (key, isOn) => html`<button type="button" class="n-chip ${isOn ? 'is-on' : ''}" aria-pressed="${String(isOn)}" data-act="n:avoid" data-arg="${key}">${isOn ? icon('check', 18) : ''}${NICE(key)}</button>`;
export function allergyGrid({ done = true } = {}) {
  const p = profile();
  return html`<p class="n-mute">${s('We warn you when a food’s record names it. A record can be wrong or old: always read the package.', 'Σε προειδοποιούμε όταν τα στοιχεία ενός τροφίμου το αναφέρουν. Μπορεί να είναι λάθος ή παλιά: διάβαζε πάντα τη συσκευασία.')}</p>
    <div class="n-chips" data-avoids>${options.filter(o => !wishes.has(o.key)).map(o => tick(o.key, p.avoids.includes(o.key)))}</div>
    <details class="n-inline"><summary>${s('Things you simply prefer to avoid', 'Πράγματα που απλώς δεν θέλεις')}</summary><div class="n-chips">${options.filter(o => wishes.has(o.key)).map(o => tick(o.key, p.avoids.includes(o.key)))}</div></details>
    ${done ? html`<div class="n-acts"><button type="button" class="n-btn n-btn--main" data-act="n:close">${s('Done', 'Έτοιμο')}</button></div>` : ''}`;
}
on('n:close', closeSheet);
on('n:avoid', b => { const k = b.dataset.arg, p = profile(), has = p.avoids.includes(k); setProfile({ ...p, avoids: has ? p.avoids.filter(x => x !== k) : [...p.avoids, k] }); const t = document.createElement('div'); t.innerHTML = tick(k, !has).__raw; const n = t.firstElementChild; b.replaceWith(n); n.focus(); dispatchEvent(new CustomEvent('fs:next', { detail: 'profile' })); });
on('n:age', b => { setMe({ age: b.dataset.arg }); closeSheet(); });
