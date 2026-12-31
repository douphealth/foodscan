#!/usr/bin/env node
/** FoodScan 113.1: prices from a shop's own price file (the XML it already makes for Skroutz, BestPrice or Google Shopping), with its permission.
 * One download answers for every product of the shop and costs no credits, so the paid search leaves those products alone (entry flag f: the shop's id).
 *
 *   node tools/shop-feeds.mjs --list shop-feeds.json --prev prev/web --out out/web
 * An entry without a written permission is refused. A price counts only with a valid barcode, a product page on the shop's own address over https, a
 * price in euro and a pack size in the title; sold-out products are left out. A file that cannot be read, or that shrank to less than half, changes
 * nothing: the earlier prices stay with their own dates. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { key14, readShards, writeShards } from './webclaw-prefill.mjs';

const MAX = 200 * 1024 * 1024, PACK = /(\d+(?:[.,]\d+)?\s*(?:x|×)\s*\d+(?:[.,]\d+)?\s*(?:kg|gr|g|ml|cl|lt|l|γρ|κιλ[άό]|λίτρ[αο])(?!\p{L})|\d+(?:[.,]\d+)?\s*(?:kg|gr|g|ml|cl|lt|l|γρ|κιλ[άό]|λίτρ[αο])(?!\p{L}))/iu;
export function validGtin(c) {
  const d = String(c || '').trim(); if (!/^(?:\d{8}|\d{12,14})$/.test(d) || /^0+$/.test(d)) return false;
  const a = [...d.padStart(14, '0')].map(Number), sum = a.slice(0, 13).reduce((t, n, i) => t + n * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === a[13];
}
const plain = s => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi, (_, d, x, n) => n ? { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(Math.min(0x10ffff, d ? Number(d) : parseInt(x, 16)))).replace(/\s+/g, ' ').trim();
const tag = (x, ...names) => { for (const n of names) { const m = new RegExp(`<(?:g:|c:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:g:|c:)?${n}>`, 'i').exec(x); if (m && plain(m[1])) return plain(m[1]); } return ''; };
/** "12,50 €", "4.98 EUR", "4,98" -> 12.5, 4.98, 4.98; another currency -> null. */
export function amount(v) {
  const s = String(v || '').trim(); if (/[$£]|\b(?!EUR\b)[A-Z]{3}\b/.test(s)) return null;
  const m = s.match(/\d[\d.,]*/)?.[0]; if (!m) return null;
  const cut = Math.max(m.lastIndexOf('.'), m.lastIndexOf(',')), cents = cut >= 0 && m.length - cut - 1 <= 2;
  const n = Number(cents ? m.slice(0, cut).replace(/[.,]/g, '') + '.' + m.slice(cut + 1) : m.replace(/[.,]/g, ''));
  return n > 0.05 && n < 1000 ? Math.round(n * 100) / 100 : null;
}
/** The products of one file. */
export function parseFeed(xml, feed, now = new Date()) {
  const out = new Map(), refused = {}, no = why => { refused[why] = (refused[why] || 0) + 1; }, t = now.toISOString();
  for (const m of String(xml).matchAll(/<(product|item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const x = m[2], code = tag(x, 'ean', 'gtin', 'barcode', 'ean13').replace(/\s/g, ''), name = tag(x, 'name', 'title'), url = tag(x, 'link', 'productURL', 'product_url', 'url') || plain(/<link[^>]*href="([^"]+)"/i.exec(x)?.[1]);
    if (!validGtin(code)) { no('barcode'); continue; }
    const usual = amount(tag(x, 'price_with_vat', 'price')), sale = amount(tag(x, 'sale_price')), price = sale && usual && sale < usual ? sale : usual;
    if (!price) { no('price'); continue; }
    let host = ''; try { const u = new URL(url); if (u.protocol === 'https:' && (u.pathname.length > 1 || u.search)) host = u.hostname.replace(/^www\./, ''); } catch {}
    if (host !== feed.host && !host.endsWith('.' + feed.host)) { no('address'); continue; }
    const stock = (tag(x, 'instock') + ' ' + tag(x, 'availability')).toLowerCase();
    if (/^n\b|out.of.stock|sold.?out|εξαντλ|μη διαθ|preorder|backorder/.test(stock.trim())) { no('sold_out'); continue; }
    const size = PACK.exec(name)?.[1]; if (!size) { no('pack'); continue; }
    const k = key14(code), old = out.get(k); if (old && old.o[0].p <= price) continue;
    out.set(k, { t, s: t, f: feed.id, o: [{ r: feed.retailer, p: price, u: url, n: name.slice(0, 140), k: size, c: t, ...(/^y\b|in.stock|άμεσ|διαθέσιμο/.test(stock.trim()) ? { a: 'i' } : {}), ...(sale && usual && sale < usual ? { d: 1 } : {}) }] });
  }
  return { products: out, refused };
}
/** Puts one shop's prices in the place of its earlier ones. */
export function merge(state, feed, products) {
  const before = [...state].filter(([, e]) => e.f === feed.id).length;
  if (!products.size || (before > 20 && products.size < before / 2)) return { kept: before, reason: products.size ? 'shrank' : 'empty' };
  for (const [k, e] of [...state]) if (e.f === feed.id) state.delete(k);
  for (const [k, e] of products) { const o = state.get(k); if (!o?.f || !o.o?.length || o.o[0].p > e.o[0].p) state.set(k, e); }
  return { now: products.size };
}
async function download(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'FoodScan price reader (+https://food-scan.gearuptofit.com)' }, signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error('http_' + r.status);
  if (Number(r.headers.get('content-length')) > MAX) throw new Error('too_large');
  const parts = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > MAX) throw new Error('too_large'); parts.push(c); }
  const b = Buffer.concat(parts), label = /encoding="([\w-]+)"/i.exec(b.subarray(0, 200).toString('latin1'))?.[1] || 'utf-8';
  return new TextDecoder(label).decode(b);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : ''; }, out = arg('--out'), prev = arg('--prev');
  const feeds = JSON.parse(fs.readFileSync(arg('--list'), 'utf8')).feeds || []; let urls = {}; try { urls = JSON.parse(process.env.SHOP_FEED_URLS || '{}'); } catch { console.error('shop feeds: SHOP_FEED_URLS is not JSON'); }
  const state = readShards(prev), report = {}, listed = new Set(feeds.map(f => f.id)), gone = [...state].filter(([, e]) => e.f && !listed.has(e.f));
  if (!feeds.length && !gone.length) { console.log('shop feeds: no shop has given its price file yet'); process.exit(0); }
  for (const [k] of gone) state.delete(k); // taken off the list (permission ended): its prices go too
  for (const feed of feeds) {
    const url = feed.url || urls[feed.id];
    if (!/^[a-z0-9-]+$/.test(feed.id || '') || !feed.retailer || !feed.host || !feed.permission || !/^https:\/\//.test(url || '')) { report[feed.id || '?'] = 'refused: id, retailer, host, permission and an https address are needed'; continue; }
    try { const { products, refused } = parseFeed(await download(url), feed); report[feed.id] = { ...merge(state, feed, products), refused }; } catch (e) { report[feed.id] = 'not read: ' + String(e.message).replace(/https?:\S+/g, '[address]').slice(0, 80); }
  }
  let spend; try { spend = JSON.parse(fs.readFileSync(path.join(prev, 'manifest.json'), 'utf8')).spend; } catch {}
  writeShards(out, state, { built: new Date().toISOString(), feeds: report, ...(spend ? { spend } : {}) });
  console.log('shop feeds: ' + JSON.stringify(report));
}
