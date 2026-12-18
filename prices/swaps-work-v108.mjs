/* FoodScan 108.7: the "Healthier swaps" index (12,601 rows) prepared and searched in a worker.
 * prices/swaps-ui-v88.js used to fetch, prepare and search it on the page's own thread: about 1.3 s of blocked page on a mid-range phone, and it could
 * only start once the page was idle. Here the same module (prices/swaps-v88.mjs) does the same work off the page's thread, so the answer is identical.
 * Messages in: { id, url } (prepare only) or { id, url, target } (prepare once, then search). Out: { id, ok, res, n } or { id, ok: false }. */
import { prepare, findSwaps } from './swaps-v88.mjs';

let prepP = null;
const index = url => prepP || (prepP = fetch(url).then(r => (r.ok ? r.json() : null)).then(j => (j ? prepare(j) : null)).catch(() => null));

self.onmessage = async e => {
  const { id, url, target } = e.data || {};
  if (typeof url !== 'string' || !url.startsWith('/assets/')) return self.postMessage({ id, ok: false });
  const prep = await index(url);
  if (!target) return; // a warm-up: nothing to answer
  if (!prep) return self.postMessage({ id, ok: false });
  try { self.postMessage({ id, ok: true, res: findSwaps(target, prep), n: prep.rows.length }); }
  catch { self.postMessage({ id, ok: false, error: true }); }
};
