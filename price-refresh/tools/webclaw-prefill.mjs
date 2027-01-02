#!/usr/bin/env node
/** FoodScan 93, rewritten in 113.1: web-shop prices for the Greek catalogue, found before anyone scans (webclaw, prices read by code, no AI).
 * Same rules as the live search (src/worker/webprices.js, loaded from the file itself): only a page of a Greek shop that prints THIS barcode counts.
 *
 * Credits go where they help, not over the whole catalogue every week:
 *  - A product found before is read again on ITS OWN PAGE (1 credit). The web is searched again (2 to 4) only when no known page answers any more, or
 *    after 45 days, to find new shops.
 *  - How soon depends on the price: an offer after 2 days, a price that has moved after 4 (when people open the product) or 7, a steady one after 14.
 *    For a supermarket chain its usual day of new prices is taken (measured on 275,651 observatory prices, Oct - Nov 2026).
 *  - New products: first what people open without finding a fresh price (GET /api/prices/demand), then what Greek supermarkets are known to sell (found
 *    in 14 of 20 tries), then other Greek barcodes (5 of 26). Foreign barcodes only when people open them (0 of 15). Nothing found: again after 45, then 90 days.
 *  - A ceiling of credits a month (WEBCLAW_MONTHLY_CREDITS, default 4000), opened day by day and counted in the published manifest, so two runs on one
 *    day share one day's credits. WEBCLAW_DAILY_LOOKUPS stays as a second limit per run; 0 stops all paid work.
 *
 *   node tools/webclaw-prefill.mjs --catalogue ../assets/greece-r20261208 --seeds out/seeds --prev prev/web --out out/web [--max 400] [--parallel 3] [--demand <url>]
 * Needs WEBCLAW_API_KEY; without it the previous shards are copied unchanged. Stops on 401/402/403/429 and keeps a reserve of 2,000 credits.
 * Writes <out>/NN.json (100 shards by the last two digits of the 14-digit barcode, like the seeds) and <out>/manifest.json. One product:
 * {t: last look, s: last full search, o: offers, h: [[day, lowest price], ...], m: looks in a row with nothing}. The site reads t, s and o. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const DAY = 864e5, SEARCH_AGAIN = 45 * DAY, RESERVE = 2000;
export const key14 = c => String(c).replace(/\D/g, '').padStart(14, '0');
export const shardOf = k => k.slice(-2);

/** The worker's own web-price functions, from the worker source file (one source of truth for the rules). */
export function loadRules(file = path.join(here, '../../src/worker/webprices.js')) {
  // Since 108.6 webprices.js reads answers with limitedText, which lives in core.js. Without it every lookup failed AFTER its paid search.
  const helper = /^async function limitedText\([\s\S]*?^}/m.exec(fs.readFileSync(path.join(path.dirname(file), 'core.js'), 'utf8'))?.[0];
  if (!helper) throw new Error('limitedText not found in core.js');
  return new Function('const MAX_BODY = 8e6;\n' + helper + '\n' + fs.readFileSync(file, 'utf8') + '\nreturn { fsWebclawSearch, fsWebclawSearchSmart, fsWebclawKnown, fsWebDirectKnown, fsWebFromPage, fsWebFromHtml, fsWebVerifyOffers };')();
}
/** Barcodes that already have a CURRENT price in FoodScan's own Greek sources (observatory links, Bazaar, Lidl; e-katanalotis is only history). */
export function pricedFrom(seedsDir, now = Date.now(), known = new Set()) {
  // Only a price of the last 7 days counts (the app's own limit for "current"): before, a frozen source kept its products out of this search for good.
  // `known` collects every barcode the sources list at all: products sold in Greek supermarkets, by far the likeliest to be found.
  const priced = new Set(), fresh = d => now - Date.parse(d) <= 7 * DAY;
  for (const src of ['pk', 'bz', 'li']) {
    const d = path.join(seedsDir, src); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter(f => /^\d{2}\.json$/.test(f))) { const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); for (const [k, v] of Object.entries(j.products || {})) { known.add(key14(k)); if (src === 'pk' ? v.p?.length && fresh(j.source?.snapshot) : v.p > 0 && fresh(v.f || v.d)) priced.add(key14(k)); } }
  }
  return priced;
}
export function readShards(dir) {
  const m = new Map(); if (!dir || !fs.existsSync(dir)) return m;
  for (const f of fs.readdirSync(dir).filter(f => /^\d{2}\.json$/.test(f))) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (j?.schema === 1) for (const [k, v] of Object.entries(j.products || {})) m.set(k, v); }
  return m;
}
export function writeShards(out, state, meta) {
  fs.mkdirSync(out, { recursive: true });
  const shards = new Map();
  for (const [k, v] of state) { const s = shardOf(k); (shards.get(s) || shards.set(s, {}).get(s))[k] = v; }
  const put = (f, text) => { const tmp = path.join(out, f + '.tmp'); fs.writeFileSync(tmp, text); fs.renameSync(tmp, path.join(out, f)); }; // never a half-written shard
  for (let i = 0; i < 100; i++) { const s = String(i).padStart(2, '0'); put(s + '.json', JSON.stringify({ schema: 1, built: meta.built, products: shards.get(s) || {} })); }
  put('manifest.json', JSON.stringify({ schema: 1, ...meta }, null, 1));
}
/* The weekday (UTC, 0 = Sunday) after which most of a chain's new prices are there. */
const CHAIN_DAY = [[/sklavenitis/, 5], [/(?:^|\.)ab\.gr|vassilopoulos/, 4], [/masoutis/, 4], [/mymarket/, 4], [/xalkiadakis|chalkiadakis/, 4], [/market-?in/, 4], [/galaxias/, 3], [/bazaar/, 3], [/synka/, 0], [/kritikos/, 1]];
/** When a product is due again, in ms. `demand`: 2 often opened, 1 opened, 0 not known. */
export function nextLook(e, demand = 0) {
  const t = Date.parse(e?.t || ''); if (!Number.isFinite(t)) return 0;
  if (!e.o?.length) return t + (Number(e.m) >= 2 ? 90 : 45) * DAY;
  const moved = new Set((e.h || []).slice(-3).map(x => x[1])).size > 1, seen = (e.h || []).length;
  const days = e.o.some(o => o.d) ? (demand ? 2 : 4) : demand === 2 ? (moved ? 4 : 7) : moved ? 7 : seen >= 2 ? 14 : 7;
  let due = t + days * DAY;
  if (days >= 7) { // a chain: the nearest of its days, at most three away
    const host = (() => { try { return new URL(e.o[0].u).hostname; } catch { return ''; } })(), day = CHAIN_DAY.find(c => c[0].test(host))?.[1];
    if (day !== undefined) { const off = (day - new Date(due).getUTCDay() + 7) % 7; due += (off > 3 ? off - 7 : off) * DAY; }
  }
  return due;
}
/** What to look at today, the most useful first. kind 'page': the known pages (about 1 credit); 'search': the web (2 to 4). */
export function plan(catalogue, priced, state, now = Date.now(), { known = new Set(), demand = new Map() } = {}) {
  const due = [];
  for (const p of catalogue) {
    const k = key14(p.code); if (priced.has(k)) continue;
    const e = state.get(k), want = demand.get(k) || 0, sold = known.has(k), greek = k.startsWith('0520');
    if (e?.f && now - Date.parse(e.t) <= 7 * DAY) continue; // a shop's own price file answers for it
    if (e && nextLook(e, want) > now) continue;
    const again = Boolean(e?.o?.length), kind = again && now - Date.parse(e.s || e.t) < SEARCH_AGAIN ? 'page' : 'search';
    if (!again && !want && !sold && !greek) continue;
    const rank = want && again ? 0 : want ? 1 : again ? 2 : !e && sold ? 3 : !e ? 4 : 5;
    due.push({ p, k, kind, rank, want, again, promo: again && e.o.some(o => o.d) ? 0 : 1, branded: p.brands ? 0 : 1, at: e ? Date.parse(e.t) : 0 });
  }
  return due.sort((a, b) => a.rank - b.rank || b.want - a.want || a.promo - b.promo || a.at - b.at || a.branded - b.branded || (a.k < b.k ? -1 : 1));
}
/** How many credits this run may use: what is left of the month, spread over the days that are left, less what today already used. */
export function allowance(ledger, monthly, now = new Date()) {
  const month = now.toISOString().slice(0, 7), day = now.toISOString().slice(0, 10), l = ledger?.month === month ? ledger : { month, credits: 0, day, today: 0 };
  const today = l.day === day ? Number(l.today) || 0 : 0, days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate() - now.getUTCDate() + 1;
  const left = Math.max(0, monthly - (Number(l.credits) || 0));
  return { month, day, credits: Number(l.credits) || 0, today, room: Math.max(0, Math.min(left, Math.ceil((left + today) / days) - today)) };
}
/** One look's answer -> the stored entry. */
export function record(e, offers, { searched, now = new Date() }) {
  const t = now.toISOString(), low = offers.length ? Math.min(...offers.map(o => o.price)) : null, h = [...(e?.h || []), ...(low === null ? [] : [[t.slice(0, 10), low]])].slice(-6);
  return { t, s: searched ? t : e?.s || e?.t || t, o: offers.map(compact), ...(h.length ? { h } : {}), ...(offers.length ? {} : { m: (Number(e?.m) || 0) + 1 }) };
}
// 109: a: 'i' when the shop's page said the item is in stock (otherwise not known; sold-out items are never stored). 113.1: d: an offer
const compact = o => ({ r: o.retailer, p: o.price, u: o.url, n: o.productTitle, k: o.packSize, c: o.checkedAt, ...(o.availability === 'in_stock' ? { a: 'i' } : {}), ...(o.promo ? { d: 1 } : {}) });
const whole = (v, d) => v === undefined || v === '' ? d : /^\s*\d+\s*$/.test(String(v)) ? Number(v) : 0; // a typo stops the spending, never frees it

/** Searches one after the other at a steady pace. The Growth plan allows 20 a minute (webclaw.io/docs/cloud); the job takes 16, so that somebody who opens
 *  a product meanwhile gets an answer too. `hold(ms)`: the service said "too many", so everybody waits. */
export function pacer(perMinute, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms))) {
  const gap = 60000 / Math.max(1, perMinute); let next = 0;
  return { hold: ms => { next = Math.max(next, now() + ms); }, turn: async () => { for (;;) { const t = now(); if (t >= next) { next = t + gap; return; } await sleep(next - t); } } };
}

async function usage(key) {
  try { const r = await fetch('https://api.webclaw.io/v1/usage', { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) }); return r.ok ? await r.json() : null; } catch { return null; }
}
async function readDemand(url) {
  const m = new Map(); if (!url) return m;
  try { const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return m; const j = await r.json(); for (const [list, n] of [[j.some, 1], [j.often, 2]]) for (const c of Array.isArray(list) ? list.slice(0, 600) : []) if (/^\d{8,14}$/.test(String(c))) m.set(key14(c), n); } catch {}
  return m;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = arg('--out', 'out/web'), prevDir = arg('--prev', null), seeds = arg('--seeds', 'out/seeds'), catDir = arg('--catalogue', path.join(here, '../../assets/greece-r20261208'));
  const key = process.env.WEBCLAW_API_KEY || '', max = whole(arg('--max', process.env.WEBCLAW_DAILY_LOOKUPS), 400), monthly = whole(process.env.WEBCLAW_MONTHLY_CREDITS, 4000), parallel = Math.max(1, Math.min(8, Number(arg('--parallel', 2)))), until = Date.now() + Number(arg('--minutes', 100)) * 60e3;
  const manifest = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch { return null; } };
  const state = readShards(manifest(out) ? out : prevDir); // a complete copy in <out> is a partial run of today, or the shops' own price files were just read (tools/shop-feeds.mjs)
  const catalogue = []; for (const f of fs.readdirSync(catDir).filter(f => f.startsWith('part-')).sort()) catalogue.push(...JSON.parse(fs.readFileSync(path.join(catDir, f), 'utf8')).products);
  const known = new Set(), priced = pricedFrom(seeds, Date.now(), known), demand = key && max ? await readDemand(arg('--demand', null)) : new Map(), due = plan(catalogue, priced, state, Date.now(), { known, demand });
  const budget = allowance(manifest(out)?.spend || (prevDir && manifest(prevDir)?.spend), monthly), meter = { credits: 0 };
  const count = { ran: 0, found: 0, pages: 0, directPages: 0, searches: 0, failed: 0, busy: 0 };
  const finish = (extra = {}) => { const withPrice = [...state.values()].filter(v => v.o?.length).length; writeShards(out, state, { built: new Date().toISOString(), source: 'webclaw + FoodScan price rules (src/worker/webprices.js)', catalogue: catalogue.length, pricedElsewhere: priced.size, tracked: state.size, withPrice, due: due.length, opened: demand.size, ...count, credits: meter.credits,
    spend: { month: budget.month, credits: budget.credits + meter.credits, day: budget.day, today: budget.today + meter.credits, limit: monthly }, ...extra }); console.error(`web prefill: ${withPrice} products with a web-shop price, ${state.size} tracked, ${due.length} due, ${JSON.stringify({ ...count, credits: meter.credits, ...extra })}`); };
  const directEnabled = process.env.FS_WEB_DIRECT !== '0';
  if (!max) { finish({ reason: 'paused' }); process.exit(0); }
  const R = loadRules();
  // 116+: refresh known shop URLs directly via free HTTP structured-data reads FIRST (0 credits, works even without WEBCLAW_API_KEY or when monthly budget is spent).
  const again = due.filter(d => d.again), fresh = due.filter(d => !d.again);
  const directRetry = [];
  if (directEnabled && again.length) {
    const qAgain = again.slice();
    await Promise.all(Array.from({ length: Math.min(parallel, 4) }, async () => {
      while (qAgain.length && Date.now() < until && count.ran + count.failed < max) {
        const item = qAgain.shift(), old = state.get(item.k);
        if (item.kind !== 'page' || !old?.o?.length) { directRetry.push(item); continue; }
        const q = { code: item.k, market: 'GR', currencies: ['EUR'], name: String(item.p.product_name || ''), brand: String(item.p.brands || '').split(',')[0], quantity: String(item.p.quantity || '') };
        try {
          const d = await R.fsWebDirectKnown(q, old.o.map(o => o.u), AbortSignal.timeout(12000));
          if (d.offers.length) {
            count.directPages++; count.ran++; count.found++;
            state.set(item.k, record(old, d.offers, { searched: false }));
            continue;
          }
        } catch {}
        directRetry.push(item);
      }
    }));
  } else {
    directRetry.push(...again);
  }
  if (!key || !budget.room) { finish({ reason: !key ? 'no_key' : 'budget' }); process.exit(0); }
  const before = await usage(key), room = Math.min(budget.room, before ? Math.max(0, Number(before.credits_remaining) - RESERVE) : budget.room);
  const env = { WEBCLAW_API_KEY: key, FS_WEBCLAW_RESULTS: process.env.FS_WEBCLAW_RESULTS || '10', FS_WEBCLAW_SERIAL: '1', ...(directEnabled ? {} : { FS_WEB_DIRECT: '0' }) };
  // A quarter of the day is kept for new products, so that re-reading what is known never takes everything; what either side leaves, the other may use.
  const share = Math.floor(room / 4);
  let stop = '', held = 0, refused = 0; const pace = pacer(whole(process.env.WEBCLAW_SEARCHES_PER_MINUTE, 16) || 16); const started = Date.now(), left = () => room - meter.credits - held;
  const work = async item => {
    const old = state.get(item.k), most = item.kind === 'page' ? 6 : 4; held += most;
    const q = { code: item.k, market: 'GR', currencies: ['EUR'], name: String(item.p.product_name || ''), brand: String(item.p.brands || '').split(',')[0], quantity: String(item.p.quantity || '') };
    const read = pages => R.fsWebVerifyOffers(pages.map(p => R.fsWebFromPage(q, p)).filter(Boolean), pages, q);
    try {
      let offers = [], searched = false;
      if (item.kind === 'page') { count.pages++; offers = read(await R.fsWebclawKnown(env, q, old.o.map(o => o.u), AbortSignal.timeout(60000), meter)); }
      if (!offers.length) {
        searched = true; count.searches++; let found = null;
        for (const wait of [3000, 10000, 30000, 0]) { // webclaw answers 503/429 when busy: everybody waits (after 429 at least half a minute), then again
          await pace.turn();
          try { found = await R.fsWebclawSearchSmart(env, q, AbortSignal.timeout(90000), meter); break; } catch (e) { count.busy++; if (!/webclaw_(5\d\d|429)|aborted|timeout|fetch failed/i.test(String(e.message || e)) || !wait) throw e; pace.hold(/webclaw_429/.test(String(e.message || e)) ? Math.max(30000, wait) : wait); }
        }
        offers = found?.offers?.length ? found.offers : read(found?.pages || []);
      }
      state.set(item.k, record(old, offers, { searched })); count.ran++; refused = 0; if (offers.length) count.found++;
    } catch (e) { count.failed++; const m = String(e.message || e); if (count.failed <= 3) console.error(`web prefill: ${item.k} failed: ${m.slice(0, 160)}`); if (/webclaw_429/.test(m)) refused++; if (/webclaw_(401|402|403)/.test(m) || refused >= 3 || (!count.ran && count.failed >= 10)) stop = m; } // ten failures and no success: something is broken, stop paying
    held -= most;
    const done = count.ran + count.failed;
    if (done % 25 === 0) console.error(`web prefill: ${done} looked at, ${count.found} with a price, ${meter.credits} of ${room} credits, ${((Date.now() - started) / 1000 / done).toFixed(1)} s each`);
    if (done % 50 === 0) finish({ partial: true });
  };
  const run = async (list, keep) => { await Promise.all(Array.from({ length: parallel }, async () => { while (list.length && !stop && Date.now() < until && count.ran + count.failed < max && left() - keep >= 6) await work(list.shift()); })); };
  await run(directRetry, fresh.length ? share : 0); await run(fresh, 0); await run(directRetry, 0);
  const after = await usage(key);
  finish({ stoppedBy: stop || (Date.now() >= until ? 'time' : left() < 6 ? 'budget' : null), creditsRemaining: after?.credits_remaining ?? null });
}
