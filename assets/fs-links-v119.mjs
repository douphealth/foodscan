/* The links that take people onward: GearUpToFit guides, the Amazon search for a better choice, live prices, a copy of their data.
 * Same addresses, same Amazon tag and same wording as the older report (chunk-LGF5RK5L, chunk-I3TRV521, market-v83); qa/next109 checks that they stay equal. */
import { b as lang, d as t } from './chunk-6K6QREZY-v119.js';
import { c as html, l as icon } from './chunk-4O7IN74N-v119.js';
import { s } from './fs-ui-v119.js';
const G = 'https://gearuptofit.com';
export const GUIDES = Object.freeze({
  scanner: [G + '/nutrition/free-food-scanner-app/', 'How to decode any food label in 3 seconds', 'Πώς διαβάζεις μια ετικέτα σε 3 δευτερόλεπτα', 'scan'],
  nutella: [G + '/nutrition/is-nutella-healthy/', 'Is Nutella actually healthy?', 'Είναι τελικά υγιεινή η Nutella;', 'alert'],
  calculators: [G + '/fitness-and-health-calculators/health-and-fitness-calculators/', 'TDEE, BMR & Macro Calculators', 'Υπολογιστές θερμίδων και πρωτεΐνης', 'sliders'],
  plan: [G + '/fitness-plan/', '8-Week Body Recomposition Plan', 'Δωρεάν πρόγραμμα γυμναστικής 8 εβδομάδων', 'bolt'],
  vegan: [G + '/nutrition/vegan-diet-for-fitness/', 'Vegan Diet for Fitness', 'Βίγκαν διατροφή και άσκηση', 'leaf'],
  halfMarathon: [G + '/nutrition/what-to-eat-before-a-half-marathon/', 'Half-marathon nutrition', 'Τι τρως πριν από ημιμαραθώνιο', 'heart'],
  keto: [G + '/nutrition/keto-diet-in-endurance-sports/', 'Keto in endurance', 'Κέτο και αντοχή', 'heart'],
  supplements: [G + '/supplement-match/', 'Supplement Match', 'Επιλογή συμπληρωμάτων', 'check']
});
export const word = k => (lang() === 'el' ? GUIDES[k][2] : t(GUIDES[k][1]));
export const guideLines = keys => html`${keys.map(k => html`<a class="n-line" href="${GUIDES[k][0]}" target="_blank" rel="noopener" data-keep="true">${icon(GUIDES[k][3], 20)}<span>${word(k)}</span>${icon('external', 16)}</a>`)}`;
export const guideLinks = keys => html`${keys.map(k => html`<a href="${GUIDES[k][0]}" target="_blank" rel="noopener" data-keep="true">${word(k)}</a>`)}`;
/** The guides that fit one food, as the older report chose them. */
export function guidesFor(p) {
  const nut = ['3017620422003', '3017624010701', '3017620425035'].includes(String(p?.barcode)) || /nutella|νουτ[εέ]λα/i.test(`${p?.name || ''} ${p?.brand || ''}`), plant = (p?.labels || []).some(x => /vegan|vegetarian/i.test(x)) || (p?.analysis || []).includes('en:vegan'), run = /en:(pastas|breakfast-cereals|rices|cereal-bars|energy-bars)/.test((p?.categories || []).join(' '));
  return [...(nut ? ['nutella'] : []), 'scanner', 'calculators', 'plan', ...(nut ? [] : ['nutella']), ...(plant ? ['vegan'] : []), ...(run ? ['halfMarathon'] : [])];
}
export const AMAZON = Object.freeze({ 'united-kingdom': ['amazon.co.uk', ''], ireland: ['amazon.co.uk', ''], germany: ['amazon.de', ''], austria: ['amazon.de', ''], switzerland: ['amazon.de', ''], greece: ['amazon.de', ''], cyprus: ['amazon.de', ''], luxembourg: ['amazon.de', ''], 'czech-republic': ['amazon.de', ''], denmark: ['amazon.de', ''], netherlands: ['amazon.nl', ''], belgium: ['amazon.com.be', ''], france: ['amazon.fr', ''], italy: ['amazon.it', ''], spain: ['amazon.es', ''], portugal: ['amazon.es', ''], sweden: ['amazon.se', ''], poland: ['amazon.pl', ''], turkey: ['amazon.com.tr', ''], 'united-arab-emirates': ['amazon.ae', ''], 'saudi-arabia': ['amazon.sa', ''], egypt: ['amazon.eg', ''], india: ['amazon.in', ''], japan: ['amazon.co.jp', ''], australia: ['amazon.com.au', ''], 'new-zealand': ['amazon.com.au', ''], singapore: ['amazon.sg', ''], canada: ['amazon.ca', ''], mexico: ['amazon.com.mx', ''], brazil: ['amazon.com.br', ''], 'united-states': ['amazon.com', 'papalex-20'] });
export const amazonURL = (p, market) => { const [host, tag] = AMAZON[market] || AMAZON['united-states'], q = encodeURIComponent(`${(p.brand || '').split(',')[0]} ${p.name || ''}`.trim()); return `https://www.${host}/s?k=${q}${tag ? `&tag=${encodeURIComponent(tag)}` : ''}`; };
export const amazonLine = (p, market) => html`<p class="n-shop"><a class="n-btn n-btn--soft n-btn--wide" href="${amazonURL(p, market)}" target="_blank" rel="noopener noreferrer sponsored" data-keep="true" aria-label="${t('Search Amazon')}: ${p.name}">${t('Search Amazon')}: ${p.name} ${icon('external', 16)}</a><small>${t('Search results, not verified stock or exact matches. Amazon.com affiliate link: I earn from qualifying purchases.')}</small></p>`;
export const liveURL = code => { const d = String(code || '').replace(/\D/g, ''), n = d.replace(/^0+/, ''); return 'https://www.google.com/search?q=' + (!n ? d : n.length <= 8 ? n.padStart(8, '0') : n.length <= 12 ? n.padStart(12, '0') : n.padStart(n.length === 14 ? 14 : 13, '0')); };
/** The backup file, from Home and from Me. */
/** Who the data belongs to, next to the data (openfoodfacts.org/data and /terms-of-use): Open Food Facts with a link, to the food's own page when there is
 * one food, the database licence, and the licence of the photos. */
export const OFF = 'https://world.openfoodfacts.org', ODBL = 'https://opendatacommons.org/licenses/odbl/1.0/', BYSA = 'https://creativecommons.org/licenses/by-sa/3.0/';
export const credit = (code = '') => html`<p class="n-credit"><span>${s('Source:', 'Πηγή:')}</span> <a href="${code ? `${OFF}/product/${code}` : OFF}" target="_blank" rel="noopener noreferrer">Open Food Facts</a> <a href="${ODBL}" target="_blank" rel="noopener noreferrer license" aria-label="ODbL, Open Database License">ODbL</a> <a href="${BYSA}" target="_blank" rel="noopener noreferrer license" aria-label="${s('photos CC BY-SA', 'φωτό CC BY-SA')} 3.0, Creative Commons">${s('photos CC BY-SA', 'φωτό CC BY-SA')}</a></p>`;
export function saveCopy(text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `foodscan-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
