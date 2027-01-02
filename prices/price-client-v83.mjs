/* FoodScan price client 83 (from 78/80): the shopper's market (country) travels with every request and with every cached answer.
 * (80, from 78): one request per barcode, shared by every view, cached on the device for 10 minutes.
 * Order: FoodScan's price service (edge-cached 10 min) -> Open Prices directly -> "temporarily unavailable".
 * {fresh:true} (a rescan or "Try again") skips the device copy AND the edge copy (?fresh=1).
 * Partial answers (a source down) are never kept, so the next look asks again.
 * Never blocks the Nutri-Score: callers render the grade first and fill prices in when this resolves. */
import { checkPayload, fromOpenPrices, validBarcode } from './price-core-v83.mjs';
import { detectMarket, marketCurrency } from './market-v83.mjs';
export const TTL = 10 * 60 * 1000; const KEY = 'foodscan:prices:v83:';
const memory = new Map(), inflight = new Map();
const PATHS = ['/prices/service/compare', '/api/prices/compare'];
const store = (() => { try { return globalThis.sessionStorage; } catch { return null; } })();
/* 82: "This is my product". A barcode with no recorded price may be confirmed, on THIS device, as one of the observatory products the
 * service suggests (same brand, unlinked). The choice is sent with every price request for that barcode (?pk=) and can be undone. */
const CONFIRM_KEY = 'foodscan:confirmed:v82';
const device = (() => { try { return globalThis.localStorage; } catch { return null; } })();
const readConfirmed = () => { try { const m = JSON.parse(device?.getItem(CONFIRM_KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } };
export function confirmedFor(code) { const v = readConfirmed()[String(code || '')]; return v && /^[0-9a-f]{32}$/.test(String(v.id || '')) ? {id:String(v.id), name:String(v.name || '').slice(0, 120)} : null; }
/* 116: "Not this one": the observatory product a shopper refused for a barcode, on this device. Sent as ?no= so neither its price nor the question comes back. */
const REFUSE_KEY = 'foodscan:notlinked:v116';
const readRefused = () => { try { const m = JSON.parse(device?.getItem(REFUSE_KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } };
export const refusedFor = code => { const v = String(readRefused()[String(code || '')] || ''); return /^[0-9a-f]{32}$/.test(v) ? v : ''; };
export function setRefused(code, id) {
  code = String(code || ''); if (!validBarcode(code)) return;
  const m = readRefused(); if (id && /^[0-9a-f]{32}$/.test(String(id))) { m[code] = String(id); const k = Object.keys(m); if (k.length > 500) for (const old of k.slice(0, k.length - 500)) if (old !== code) delete m[old]; } else delete m[code];
  try { device?.setItem(REFUSE_KEY, JSON.stringify(m)); } catch {}
  forgetPrices(code);
}
export function setConfirmed(code, choice) {
  code = String(code || ''); if (!validBarcode(code)) return;
  if (choice) setRefused(code, null);
  const m = readConfirmed();
  if (choice && /^[0-9a-f]{32}$/.test(String(choice.id || ''))) m[code] = {id:String(choice.id), name:String(choice.name || '').slice(0, 120), at:new Date().toISOString().slice(0, 10)};
  else delete m[code];
  try { device?.setItem(CONFIRM_KEY, JSON.stringify(m)); } catch {}
  forgetPrices(code);
}

function remember(code, result) {
  if (result.status === 'temporarily_unavailable' || result.status === 'incomplete' || result.status === 'market_unknown' || result.raw?.kind === 'open') return;
  const entry = {at:Date.now(), raw:result.raw};
  memory.set(code, entry);
  try { store?.setItem(KEY + code, JSON.stringify(entry)); } catch {}
}
function recall(code) {
  let e = memory.get(code);
  if (!e) { try { e = JSON.parse(store?.getItem(KEY + code) || 'null'); } catch { e = null; } }
  if (!e || Date.now() - e.at > TTL) return null;
  const r = e.raw?.kind === 'open' ? fromOpenPrices(e.raw.items, code.split(/[~@#!]/)[0], Date.now(), e.raw.quantity, e.raw.market || '', marketCurrency(e.raw.market || '')) : checkPayload(e.raw);
  return r ? {...r, raw:e.raw, cached:true} : null;
}
const timeout = (ms, outer) => { const c = new AbortController(); const id = setTimeout(() => c.abort(), ms); outer?.addEventListener?.('abort', () => c.abort()); return {signal:c.signal, done:() => clearTimeout(id)}; };

async function viaService(code, signal, near, fresh, market, deep = false, cheap = false, quick = false) {
  const pk = market && market !== 'GR' ? null : confirmedFor(code), no = pk || (market && market !== 'GR') ? '' : refusedFor(code);
  const q = (market ? `&market=${market}` : '') + (near ? `&lat=${near.lat}&lon=${near.lon}&radius_km=25` : '') + (fresh ? '&fresh=1' : '') + (pk ? `&pk=${pk.id}` : '') + (no ? `&no=${no}` : '') + (deep ? '&deep=1' : '') + (cheap ? '&web=0' : '') + (quick ? '&quick=1' : '');
  for (const path of PATHS) {
    const t = timeout(deep ? 60000 : 12000, signal);
    try {
      const res = await fetch(`${path}?barcode=${encodeURIComponent(code)}${q}`, {headers:{Accept:'application/json'}, credentials:'same-origin', signal:t.signal});
      if (res.status === 404) continue;
      if (!res.ok) return null;
      const raw = await res.json();
      const r = checkPayload(raw);
      if (r) return {...r, raw};
    } catch { if (signal?.aborted) throw new DOMException('aborted', 'AbortError'); }
    finally { t.done(); }
  }
  return null;
}
async function viaOpenPrices(code, signal, quantity, market) {
  const t = timeout(12000, signal);
  try {
    // the shopper's currency and the last 90 days first (the API's real filters: it has no country filter), the plain newest 100 if that is not understood
    const base = `https://prices.openfoodfacts.org/api/v1/prices?product_code=${encodeURIComponent(code)}&size=100&order_by=-date`;
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10), cur = marketCurrency(market);
    let res = market && cur ? await fetch(`${base}&date__gte=${since}&currency=${cur}`, {headers:{Accept:'application/json'}, signal:t.signal}).catch(() => null) : null;
    if (!res || !res.ok) res = await fetch(base, {headers:{Accept:'application/json'}, signal:t.signal});
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.items)) return null;
    const raw = {kind:'open', items:data.items, quantity};
    return {...fromOpenPrices(data.items, code, Date.now(), quantity, market, marketCurrency(market)), raw:{...raw, market}};
  } catch { return null; } finally { t.done(); }
}
/** @returns {Promise<object>} a checked result; status is observations_available, no_data, incomplete or temporarily_unavailable. */
const deepAsked = new Set(), liveAsked = new Set();
const announce = (code, market, result, cheap) => { try { window.dispatchEvent(new CustomEvent('foodscan:prices-updated', {detail:{code, market, result, cheap}})); } catch {} };
export function getPrices(code, {signal, quantity = '', fresh = false, near = null, market = detectMarket().code, cheap = false} = {}) {
  code = String(code || '').trim();
  if (!validBarcode(code)) return Promise.resolve({barcode:code, status:'invalid', offers:[], elsewhere:[], best:null, latest:null});
  const pk = market && market !== 'GR' ? null : confirmedFor(code);
  const id = code + (market ? `~${market}` : '') + (near ? `@${near.lat},${near.lon}` : '') + (pk ? `#${pk.id}` : '') + (cheap ? '!c' : '');
  if (!fresh) { const hit = recall(id); if (hit) return Promise.resolve(hit); }
  if (!fresh && inflight.has(id)) return inflight.get(id);
  const job = (async () => {
    // 105: quick=1. A shop's own page can take seconds to answer (4.9 s measured), and the whole answer used to wait for it. The service now answers as soon as
    // the fast sources are in; a shop price it is still checking comes back as "last seen" with raw.livePending, and the complete answer is asked for below.
    // A forced re-read ("Try again", a rescan) still waits for everything in one request, so it can never be answered from an older stored copy.
    let r = await viaService(code, signal, near, fresh, market, false, cheap, !fresh);
    // Nearby answers need the server's distance filter: no direct fallback for them.
    // 102: with no known country there is nothing to read directly (the direct read would fall back to Greece): the service's own answer stands
    if (!near && market && (!r || r.status === 'temporarily_unavailable')) r = (await viaOpenPrices(code, signal, quantity, market)) || r;
    if (!r) r = {barcode:code, status:'temporarily_unavailable', offers:[], elsewhere:[], best:null, latest:null, raw:null};
    // 84: the shops' web search was still running when this answer left: keep the answer it gave, and ask once more, waiting for the search to finish. The
    // finished answer is remembered and announced, so the price card, comparisons and the Prices page fill in by themselves.
    const isWebPending = x => x?.raw?.providers?.webSearch?.reason === 'pending', isLivePending = x => Array.isArray(x?.raw?.livePending) && x.raw.livePending.length > 0;
    const deepen = () => { if (near || deepAsked.has(id)) return;
      deepAsked.add(id);
      viaService(code, undefined, null, false, market, true).then(d => {
        if (d?.raw && !isWebPending(d)) { remember(id, d); announce(code, market, d, cheap); }
      }).catch(() => {}).finally(() => deepAsked.delete(id));
    };
    const webPending = isWebPending(r), livePending = isLivePending(r);
    if (r.raw && !webPending && !livePending) remember(id, r); // a snapshot (a shop still being checked) is never kept
    if (livePending && !liveAsked.has(id)) {
      // The complete answer: the same request without quick. It joins the shop checks already running on the server, or reads the finished answer.
      liveAsked.add(id); const first = r;
      viaService(code, undefined, near, false, market, false, cheap, false).then(d => {
        if (d?.raw && !isLivePending(d)) { const wp = isWebPending(d); if (!wp) remember(id, d); announce(code, market, {...d, webPending:wp, livePending:false}, cheap); if (wp) deepen(); }
        else announce(code, market, {...first, webPending:false, livePending:false, liveUnsettled:true}, cheap); // no complete answer: the price stays "last seen", without the "checking" note
      }).catch(() => announce(code, market, {...first, webPending:false, livePending:false, liveUnsettled:true}, cheap)).finally(() => liveAsked.delete(id));
    } else if (webPending) deepen();
    return {...r, webPending, livePending};
  })().finally(() => inflight.delete(id));
  inflight.set(id, job);
  return job;
}
export const peekPrices = (code, market = detectMarket().code, cheap = false) => { code = String(code || ''); const pk = market && market !== 'GR' ? null : confirmedFor(code); return recall(code + (market ? `~${market}` : '') + (pk ? `#${pk.id}` : '') + (cheap ? '!c' : '')); };
/** Forget the device copy of one barcode (used before a forced refresh). */
export const forgetPrices = code => { code = String(code || ''); for (const k of [...memory.keys()]) if (k === code || /^[0-9]+/.test(k) && k.replace(/[~@#!].*$/, '') === code) memory.delete(k);
  try { for (let i = (store?.length || 0) - 1; i >= 0; i--) { const k = store.key(i); if (k && k.startsWith(KEY) && k.slice(KEY.length).replace(/[~@#!].*$/, '') === code) store.removeItem(k); } } catch {} };

/** 91: shares a "This is it" (vote 1), its undo (vote 0) or "Not this product" (vote -1) with the server, so that once two independent
 *  shoppers confirm the same observatory product, its daily chain prices show for everyone. Resolves to the server's answer
 *  ({status:'shared'|'pending', confirmations, needed} or {error}); never throws. The choice on this device works either way. */
export async function shareConfirmation(code, pk, vote) {
  try {
    const res = await fetch('/api/prices/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ barcode: String(code), pk: String(pk), vote }) });
    const body = await res.json().catch(() => ({}));
    return res.ok ? body : { error: body?.error || 'unavailable', status: res.status };
  } catch { return { error: 'unavailable' }; }
}
