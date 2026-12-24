/* The door to #/best for the first screen: six kinds and "All kinds". Only words and drawings that are already there; it asks for no file. */
import { html, raw, u, icon } from './fs-ui-v118.js';
import { food } from './fs-art-v118.mjs';
/* the drawing of the cheese is the only one fs-art does not have */
export const CHEESE = '<path d="M5 38L44 15c9 2 15 9 15 18v5z" fill="#F9D566"/><path d="M5 38h54v15H5z" fill="#F0BE3C"/><path d="M47 38h12v15H47z" fill="#DDA526"/><g fill="#D59C1F"><circle cx="19" cy="46" r="3.600"/><circle cx="35" cy="45" r="2.600"/><circle cx="50" cy="47" r="2.400"/><ellipse cx="42" cy="29" rx="4.600" ry="3"/><ellipse cx="28" cy="33" rx="2.600" ry="1.600"/></g>';
export const drawing = (inside, size = 56) => `<svg class="n-food" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">${inside}</svg>`;
const SIX = () => [['bread', food('bread'), u('Bread', 'Ψωμί')], ['milk', food('milk'), u('Milk', 'Γάλα')], ['yogurt', food('yogurt'), u('Yogurt', 'Γιαούρτι')], ['cereal', food('oats'), u('Cereal', 'Δημητριακά')], ['cheese', drawing(CHEESE), u('Cheese', 'Τυρί')], ['pasta', food('pasta'), u('Pasta', 'Μακαρόνια')]];
export const tile = (key, art, name, { small = '', q = '' } = {}) => html`<li><a class="b-kind" href="#/best/${key}${q}"><span class="b-kind__p">${raw(art)}</span><b>${name}</b>${small ? html`<small>${small}</small>` : ''}</a></li>`;
export const bestTeaser = () => html`<section class="b-door"><h2>${u('Best of its kind', 'Το καλύτερο στο είδος του')}</h2><ul class="b-kinds">${SIX().map(([k, a, n]) => tile(k, a, n))}</ul><a class="n-line" href="#/best">${icon('columns', 20)}<span>${u('All kinds', 'Όλα τα είδη')}</span>${icon('right', 18)}</a></section>`;
