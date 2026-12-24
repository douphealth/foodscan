/* Things a person must not eat: an allergy, coeliac disease, a diet, anything on an "avoid" list, for the visitor and for everyone they added at home.
 * One rule, asked by every screen: when a food has it, may have it, or its record does not answer, nobody is told how often or how much of that food to eat.
 * "Open" means: contains, traces, or not known. A record that names nothing is still only a record: the pack decides. */
import { o as check } from './chunk-TTXUOT36-v118.js';
import { profile, people } from './fs-store-v118.mjs';
import { labelOf, isOpen } from './fs-core-v118.mjs';
export const hasMust = r => !!(r?.avoids?.length || (r?.diet && r.diet !== 'none'));
export const rulesOf = p => (p ? { avoids: p.avoids || [], diet: p.diet || 'none', country: profile().country } : profile());
/** Everyone with such a setting and what the record says for them; person null is the visitor. */
export const atHome = p => (p ? [null, ...people()].filter(x => hasMust(rulesOf(x))).map(x => ({ person: x, label: labelOf(check(p, rulesOf(x))) })) : []);
export const openFor = p => atHome(p).filter(x => isOpen(x.label));
/** True: no word about how often or how much, on any screen. */
export const silent = p => openFor(p).length > 0;
export const anyMust = () => [null, ...people()].some(x => hasMust(rulesOf(x)));
/** Everything that anyone at home avoids, once. */
export const avoided = () => [...new Set([null, ...people()].flatMap(x => rulesOf(x).avoids))];
/** One rule for everybody at home, for a search that takes a single rule. */
export const homeRules = () => { const d = [null, ...people()].map(x => rulesOf(x).diet); return { ...profile(), avoids: avoided(), diet: d.includes('vegan') ? 'vegan' : d.includes('vegetarian') ? 'vegetarian' : 'none' }; };
/** May this food be offered as the better choice in this home? Only when its record answers for everyone. */
export const fitsAll = p => !openFor(p).length;
