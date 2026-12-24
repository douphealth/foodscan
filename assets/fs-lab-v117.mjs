/* The comparison lab of 108.8 (swap-impact-ui-v1.mjs), on the older report and the compare page. Fetched only there. */
import { mountImpact } from '../swap-impact-ui-v1.mjs';
import { d as paint } from './chunk-4O7IN74N-v117.js';
import { credit } from './fs-links-v117.mjs';
const el = () => document.documentElement.lang.startsWith('el'), same = (a, b) => a.replace(/^0+/, '') === b.replace(/^0+/, '');
let css = null, sheet = null, live = null;
const styles = () => css ||= new Promise(r => { const l = sheet = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/daily-v98.css'; l.onload = l.onerror = r; setTimeout(r, 4000); const mine = document.querySelector('link[href*="fs-v117"]'); mine ? mine.before(l) : document.head.append(l); });
/** `codes` = [this, that] on the compare page, [this] in the report: there the other one is the first better choice the report itself shows. */
export function lab(view, codes, signal) {
  const sign = () => { if (view.querySelector('.n-credit')) return; const a = view.querySelector(codes.length === 2 ? '.vs2__line' : '.report__main .hero:not(.hero--skel)'); if (!a) return; const d = document.createElement('div'); d.className = 'n-lab-credit'; paint(d, credit(codes.length === 2 ? '' : codes[0])); a.before(d); };
  const seen = new MutationObserver(sign); seen.observe(view, { childList: true, subtree: true }); sign(); signal?.addEventListener('abort', () => seen.disconnect(), { once: true });
  let n = 0; const stop = () => clearInterval(i); live = signal;
  const i = setInterval(async () => {
    if (signal?.aborted || ++n > 150) return stop();
    const two = codes.length === 2, anchor = view.querySelector(two ? '.vs2__line' : '.report:not([aria-busy="true"]) .report__main .hero:not(.hero--skel)'); if (!anchor) return;
    let other = codes[1];
    if (!two) { const a = view.querySelector('#alt .card--swap a.swap__link[href^="#/p/"], #alt .card--swap .nutrition-option a[href^="#/p/"]'); other = a?.hash.split('/')[2]?.split('?')[0]; if (!other || same(other, codes[0])) return; }
    stop(); await styles(); if (signal?.aborted || live !== signal) return; sheet.disabled = false; if (!anchor.isConnected || view.querySelector('.n-lab')) return;
    const slot = document.createElement('section'), panel = document.createElement('div'); slot.className = 'fsi-slot n-lab' + (two ? ' fsi-direct' : ' fsi-product-switch'); panel.className = 'fsi-panel'; panel.setAttribute('role', 'group'); slot.append(panel);
    two ? anchor.after(slot) : view.querySelector('#alt').after(slot);   // below the better choices, so the shop link stays where people know it
    mountImpact(panel, { baseCode: codes[0], swapCode: other, local: () => null, localPeers: () => [], placement: two ? 'compare' : 'product', language: el() ? 'el' : 'en' }).catch(() => slot.remove());
  }, 200);
  signal?.addEventListener('abort', () => { stop(); if (sheet && live === signal) sheet.disabled = true; }, { once: true });   // its rules never reach the new screens
}
