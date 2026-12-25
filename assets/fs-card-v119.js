/* The grading card: the coloured card with the big seal, the points and the A to E scale, around the plain answer. Its colour is the letter's, unless something matters more than the letter:
 * food that somebody at home must not eat, or what this person asked to watch. Then the card takes that colour and the letter stands in the scale. */
import { html, s, u, num, grams, NAME, icon, money, dateWord, lang } from './fs-ui-v119.js';
import { bandOf, BANDS, finite } from './fs-core-v119.mjs';
import { b as rungsOf } from './chunk-IO4NLMGT-v119.js';
import { bareLetter } from './fs-answer-v119.js';

const minus = v => String(v).replace('-', '−');
/** Which colour the card wears. The letter's own only when the answer is about the letter and nobody at home has to be careful. */
export const skin = ({ v, p, a, ans, tone }) => ans.must ? ({ stop: 'stop', care: 'care' })[tone] || 'calm' : ans.pack || !a.grade || bareLetter(v, p) ? tone === 'care' ? 'care' : 'calm' : /^grade/.test(v.head) ? a.grade : tone === 'stop' ? 'stop' : tone === 'care' ? 'care' : 'calm';

export function seal(a, k, est) {
  if (k.must) return html`<span class="gc-seal gc-l-${k.skin === 'stop' ? 'x' : k.skin === 'care' ? 'D' : '0'}" aria-hidden="true"><i class="gc-ring"></i>${icon(k.skin === 'stop' ? 'x' : k.skin === 'care' ? 'alert' : 'info', 74)}</span>`;
  return html`<button type="button" class="gc-seal gc-l-${a.grade || '0'} ${est ? 'is-est' : ''}" data-act="n:why" aria-label="${a.grade ? `Nutri-Score ${a.grade}${est ? ', ' + s('worked out from its label', 'υπολογισμένος από την ετικέτα') : ''}. ${s('Why {g}?', 'Γιατί {g};', { g: a.grade })}` : s('Why no grade?', 'Γιατί δεν έχει βαθμό;')}"><i class="gc-ring" aria-hidden="true"></i><b aria-hidden="true">${a.grade || '?'}</b></button>`;
}

const reach = r => (r.min <= -15 ? `≤${minus(r.max)}` : r.max >= 40 ? `${r.min}+` : r.min === r.max ? minus(r.min) : `${minus(r.min)}–${minus(r.max)}`);
/** The five letters with the points each one covers; the food's own letter stands out. */
export function scale(p, a) {
  if (!a.grade) return '';
  const t = a.anatomy ? rungsOf(a.anatomy, p) : null, by = t ? Object.fromEntries(t.rungs.map(r => [r.grade, r])) : null;
  return html`<div class="gc-scale" aria-hidden="true">${['A', 'B', 'C', 'D', 'E'].map(g => html`<span class="${g === a.grade ? 'is-on' : ''}"><b class="n-g-${g}">${g}</b>${by ? html`<small>${by[g] ? reach(by[g]) : u('water', 'νερό')}</small>` : ''}</span>`)}</div>`;
}
/* 112.0.2: "31 against, 0 in its favour" says nothing to somebody who never heard of the Nutri-Score. One plain sentence first: what lowers the letter, or for A and B what raises it.
 * The names come from the calculation itself, the heaviest first, at most two. The points stand below in small and one tap away in full. */
const fatty = () => NAME('saturatedFat'), PART = { energy: () => u('Calories', 'Θερμίδες'), sugars: () => NAME('sugars'), saturated_fat: fatty, energy_from_saturated_fat: fatty, saturated_fat_ratio: fatty, salt: () => NAME('salt'), non_nutritive_sweeteners: () => u('Sweeteners', 'Γλυκαντικά'), proteins: () => NAME('protein'), fiber: () => NAME('fiber'), fruits_vegetables_legumes: () => u('Fruit and vegetables', 'Φρούτα και λαχανικά') };
export function plainWhy(a) {
  const x = a.anatomy, high = a.grade === 'A' || a.grade === 'B'; if (!a.grade || !x?.negative?.items) return '';
  const l = ((high ? x.positive?.items : x.negative.items) || []).filter(i => i.points > 0 && PART[i.id]).sort((p, q) => q.points - p.points), names = [...new Set(l.filter(i => i.points * 2 >= l[0].points).map(i => PART[i.id]()))].slice(0, 2).map(n => lang() === 'de' ? n : n.toLowerCase());
  if (!names.length) return high ? u('Very little pulls it down', 'Σχεδόν τίποτα δεν το ρίχνει') : '';
  const w = names.join(` ${s('and', 'και')} `); return high ? u('Lifted by: {w}', 'Το ανεβάζουν: {w}', { w }) : u('Pulled down by: {w}', 'Το ρίχνουν: {w}', { w });
}
/** Points: how many, and that fewer is better. Only what the record or the calculation really gives. */
export function pointsPod(a, est) {
  if (!a.grade) return '';
  const x = a.anatomy, r = a.scoreRange, wide = Array.isArray(r) && r[0] !== r[1], has = Number.isFinite(a.score) || wide, n = wide ? `${minus(r[0])} – ${minus(r[1])}` : has ? minus(Math.round(a.score)) : '';
  const how = est ? s('worked out from its label', 'υπολογισμένος από την ετικέτα') : '';
  if (!has) return how ? html`<p class="gc-pod gc-pts0">${icon('sliders', 18)}<span>${how}</span></p>` : '';
  const why = plainWhy(a); if (why) return html`<button type="button" class="gc-pod gc-points" data-act="n:why"><span class="gc-plain"><b>${why}</b><small>${n} ${Math.abs(a.score) === 1 && !wide ? u('point', 'πόντος') : u('points', 'πόντοι')}, ${u('fewer is better', 'καλύτερα οι λιγότεροι')}</small></span>${icon('right', 20)}${how ? html`<span class="gc-how">${icon('sliders', 16)}${how}</span>` : ''}</button>`;
  return html`<button type="button" class="gc-pod gc-points" data-act="n:why"><span class="gc-points__n"><b>${n}</b> <span>${Math.abs(a.score) === 1 && !wide ? u('point', 'πόντος') : u('points', 'πόντοι')}<small>${u('fewer is better', 'καλύτερα οι λιγότεροι')}</small></span></span><span class="gc-points__s">${x && finite(x.negative?.points) ? html`<span>${u('{n} against', '{n} εναντίον', { n: x.negative.points })}</span><span>${u('{n} in its favour', '{n} υπέρ', { n: x.positive?.points || 0 })}</span>` : ''}</span>${how ? html`<span class="gc-how">${icon('sliders', 16)}${how}</span>` : ''}</button>`;
}

const FULL = { sugars: 1.5, saturatedFat: 1.6, salt: 1.5 }, word = b => ({ low: s('little', 'λίγο'), medium: s('medium', 'μέτριο'), high: s('a lot', 'πολύ') })[b] || '';
/** The four numbers that make the letter. What the person asked to watch stands first. The word beside the bar says the same as its colour. */
export function tiles(p, points = []) {
  const n = p.nutrition || {}, ml = p.basis === 'ml', keys = ['sugars', 'saturatedFat', 'salt'], first = points.map(x => x.key).filter(k => keys.includes(k)), order = [...new Set([...first, ...keys])], mine = new Set(points.filter(x => x.focus).map(x => x.key));
  if (![...keys, 'kcal'].some(k => finite(n[k]))) return '';
  return html`<div class="gc-tiles">${[...order, 'kcal'].map(k => { const v = n[k], b = k === 'kcal' ? '' : bandOf(p, k), top = BANDS[p.basis]?.[k]?.[1] * (FULL[k] || 1), w = k === 'kcal' ? 0 : finite(v) && top ? Math.max(3, Math.min(100, 100 * v / top)) : 0;
    return html`<button type="button" class="gc-tile is-${b || 'info'} ${mine.has(k) ? 'is-mine' : ''}${k !== 'kcal' && finite(v) && (grams(v) + word(b)).length > 10 ? ' is-tight' : ''}" data-act="n:learn" data-arg="${k}"><b>${!finite(v) ? '–' : k === 'kcal' ? num(v, 0) : grams(v)}${k === 'kcal' && finite(v) ? html` <small>kcal</small>` : ''}</b><em>${k === 'kcal' ? '' : finite(v) ? word(b) : s('not stated', 'δεν αναφέρεται')}</em><span>${k === 'saturatedFat' ? s('Saturated fat', 'Κορεσμένα') : NAME(k)}</span>${w ? html`<i class="gc-bar" aria-hidden="true"><i data-css="width:${w.toFixed(0)}%"></i></i>` : ''}</button>`; })}<small class="gc-unit">${ml ? s('in 100 ml', 'στα 100 ml') : s('in 100 g', 'στα 100 g')}</small></div>`;
}

/** Where the points come from, one line each: a bar as long as its share of the most it could cost or earn. */
export function pointRows(a) {
  const x = a.anatomy; if (!x?.negative?.items?.length) return '';
  const row = (i, good) => html`<li class="${good ? 'is-good' : 'is-bad'}"><span>${i.label}${i.amount && i.id !== 'non_nutritive_sweeteners' ? html` <small>${i.amount}</small>` : ''}</span><i class="gc-bar" aria-hidden="true"><i data-css="width:${Math.round(100 * Math.min(1, i.share || 0))}%"></i></i><b>${good ? '−' : '+'}${i.points}</b></li>`;
  const bad = x.negative.items.filter(i => i.points > 0), good = (x.positive?.items || []).filter(i => i.points > 0);
  return html`<div class="gc-rows">${bad.length ? html`<h3>${u('What costs it points', 'Τι του δίνει πόντους')}</h3><ul>${bad.map(i => row(i, false))}</ul>` : ''}${good.length ? html`<h3>${u('What takes points away', 'Τι του αφαιρεί πόντους')}</h3><ul>${good.map(i => row(i, true))}</ul>` : ''}${Number.isFinite(a.score) && a.grade ? html`<p><b>${minus(Math.round(a.score))} ${Math.abs(a.score) === 1 ? u('point', 'πόντος') : u('points', 'πόντοι')}: ${a.grade}</b> · ${u('fewer is better', 'καλύτερα οι λιγότεροι')}${a.confidence === 'high' && a.status !== 'estimated' ? html`. ${u('We did the sum again and it is right.', 'Ξανακάναμε την πράξη και βγαίνει σωστή.')}` : ''}</p>` : ''}</div>`;
}

/** The recorded price, as before: shop, day, and whether it is an older one. */
export const priceWords = pr => html`<b>${money(pr.price, pr.currency)}</b> <span>${[pr.shop, pr.date ? dateWord(pr.date.slice(0, 10), { day: 'numeric', month: 'short' }) : '', pr.now ? '' : s('older price', 'παλιότερη τιμή')].filter(Boolean).join(' · ')}</span> `;
