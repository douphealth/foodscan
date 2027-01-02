/** 98.1 · which observatory snapshot the daily refresh uses.
 *
 *  The observatory archive (github.com/spyrosavl/posokanei) is published by a third party and can pause for days. Before 98.1 the refresh
 *  looked back 6 days and then failed, which also stopped the Bazaar, Lidl and Open Prices updates. Now it takes the newest snapshot of the
 *  last `maxBack` days, keeps its true date (nothing is re-dated), and reports how old it is. The app already shows a price older than
 *  7 days as "last recorded price" with its age, so a stale observatory is shown honestly, not hidden.
 *
 *  113: the archive has been silent since 18 Nov 2026, so on 3 Jan 2027 the 45 days would have run out and stopped EVERY price of the site, worldwide,
 *  with an error. `known` (the snapshot day of the previous seed) is now asked for last, however old it is; only when that is gone too is the answer
 *  null, and the refresh then carries the previous observatory data forward (refresh-prices.mjs) instead of stopping. */
export const MAX_BACK_DAYS = 45;
export const STALE_AFTER_DAYS = 3;

const DAY = 86400000, dayOf = (now, back) => new Date(now - back * DAY).toISOString().slice(0, 10);
export const ageOfDay = (day, now = Date.now()) => Math.max(0, Math.floor((now - Date.parse(day + 'T00:00:00Z')) / DAY));

/** `tryDay(day)` resolves true when it fetched that day's snapshot. Returns { day, ageDays, stale } or null when nothing is found. */
export async function newestSnapshotDay(tryDay, { now = Date.now(), maxBack = MAX_BACK_DAYS, staleAfter = STALE_AFTER_DAYS, known = '' } = {}) {
  for (let back = 0; back <= maxBack; back++) {
    const day = dayOf(now, back);
    if (await tryDay(day)) return { day, ageDays: back, stale: back > staleAfter };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(known) && known < dayOf(now, maxBack) && await tryDay(known)) return { day: known, ageDays: ageOfDay(known, now), stale: true };
  return null;
}

/** 116.1: validate an observatory snapshot BEFORE selecting it, so an HTTP 200 error page or truncated/empty file
 *  never wins over an older valid day or crashes independent shop refreshes. */
export function validatePosokaneiSnapshot(doc, { minProducts = 5000, minPriced = 1000 } = {}) {
  if (!doc || typeof doc !== 'object') return { ok: false, reason: 'not_an_object' };
  const day = String(doc.date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, reason: 'invalid_date' };
  const t = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== day) return { ok: false, reason: 'invalid_calendar_date' };
  if (!Array.isArray(doc.products) || doc.products.length < minProducts) return { ok: false, reason: `too_few_products:${doc.products?.length || 0}` };
  let priced = 0;
  for (const p of doc.products) {
    if (!p || typeof p !== 'object') continue;
    const rp = Array.isArray(p.retailer_prices) ? p.retailer_prices : [];
    const gr = p.gr && typeof p.gr === 'object' ? Object.values(p.gr) : [];
    const arr = Array.isArray(p.prices) ? p.prices : [];
    if (rp.some(x => Number(x?.price) > 0) || gr.some(x => Number(x?.price ?? x?.p ?? x) > 0) || arr.some(x => Number(x?.price ?? x?.p ?? x) > 0)) priced++;
  }
  if (priced < minPriced) return { ok: false, reason: `too_few_priced:${priced}` };
  return { ok: true, day, products: doc.products.length, priced };
}

/** 113: how many products of a seed really carry a price. A seed of 1,456 products with empty price lists passed the old gate, which counted products. */
export const pricedProducts = seed => Object.values(seed?.products || {}).filter(p => Array.isArray(p?.p) && p.p.length > 0).length;
/** The seed with the most priced products; the first of equals. */
export const fullestSeed = seeds => seeds.filter(Boolean).reduce((a, b) => (a && pricedProducts(a) >= pricedProducts(b) ? a : b), null);

/** The e-katanalotis ministry file carries one date for the whole file (its Last-Modified). It has not changed since 16 Jun 2026, so the refresh
 *  carries it forward; this says when the ministry has started publishing again so that someone imports it instead of it staying frozen unseen.
 *  `lastModified` is the HTTP header value, `snapshotDay` the date of the stored seed (YYYY-MM-DD). Returns the new day or null. */
export function feedPublishedSince(lastModified, snapshotDay) {
  const t = Date.parse(lastModified || ''); if (!Number.isFinite(t)) return null;
  const day = new Date(t).toISOString().slice(0, 10);
  return day > String(snapshotDay || '') ? day : null;
}
