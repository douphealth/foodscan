/* What this household takes again and again: one tap puts it on the list. A plain count, no streaks, nobody is told off. */
import { html, u, on, icon, photo, badge, toast, s, num } from './fs-ui-v117.js';
import { bought, inShop, putShop, setShop, shop } from './fs-store-v117.mjs';
import { usual } from './fs-shelf-v117.mjs';
import { flagSlot } from './fs-answer-v117.js';
const item = b => ({ kind: 'pack', ref: b.code, name: b.name, brand: b.brand, image: b.image, grade: b.grade, basis: b.basis, n: b.n });
export function usualRows({ max = 6, skipListed = false } = {}) {
  const all = usual(bought()), l = (skipListed ? all.filter(b => !inShop('pack', b.code)) : all).slice(0, max), free = l.filter(b => !inShop('pack', b.code)); if (!l.length) return '';
  return html`<section class="d-usual-l"><h2>${u('What you usually take', 'Αυτά που παίρνεις')}</h2><ul class="n-rows">${l.map(b => html`<li class="n-row"><a class="n-row__go" href="#/p/${b.code}">${photo(b)}<span class="n-row__t"><b>${b.name}</b><small>${[b.brand, u('{n} times', '{n} φορές', { n: num(b.on.length) })].filter(Boolean).join(' · ')}</small></span>${badge(b.grade)}${flagSlot(b.code)}</a>${inShop('pack', b.code) ? html`<span class="n-ic is-on" role="img" aria-label="${s('On your list', 'Μπήκε στη λίστα')}">${icon('check', 22)}</span>` : html`<button type="button" class="n-ic" data-act="us:add" data-arg="${b.code}" aria-label="${u('Add to the list: {name}', 'Βάλ’ το στη λίστα: {name}', { name: b.name })}">${icon('plus', 22)}</button>`}</li>`)}</ul>${free.length > 1 ? html`<button type="button" class="n-btn n-btn--soft" data-act="us:all">${icon('plus', 20)}${u('All of them on the list', 'Όλα στη λίστα')}</button>` : ''}</section>`;
}
export function wireUsual(redraw) {
  const put = codes => { const before = shop(); for (const b of usual(bought())) if (codes.includes(b.code) && !inShop('pack', b.code)) putShop(item(b)); redraw(); toast(s('On your list', 'Μπήκε στη λίστα'), { tone: 'good', action: { label: s('Undo', 'Αναίρεση'), run: () => { setShop(before); redraw(); } } }); };
  on('us:add', b => put([b.dataset.arg])); on('us:all', () => put(usual(bought()).map(b => b.code)));
}
