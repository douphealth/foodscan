/* Search: fresh foods and packages together, each with a one-tap way onto the list. In the six countries with a search file of their own the foods sold there come first, from that file,
 * with their letters and without a question to the server (fs-find, in a worker). The live search answers when the file has nothing. When somebody at home must avoid something it is the other
 * way round: the live records name allergens, the file does not. Greece searches its own catalogue, as before. */
import { e as find, b as problem } from './chunk-BIWX2LG4-v119.js';
import { anyMust } from './fs-must-v119.mjs'; import { rowLine } from './fs-answer-v119.js';
import { b as since, d as track } from './chunk-TM35ZLZG-v119.js';
import { html, s, lang, on, icon, paint, packRow, freshRow, freshName, addBtn, know, title, empty, skeleton, letterOf } from './fs-ui-v119.js';
import { k as marketOf } from './chunk-TTXUOT36-v119.js'; import { profile } from './fs-store-v119.mjs'; import { ask, warmSearch, COUNTRIES } from './fs-find-v119.mjs';
import { findFoods, SHELF, foodOf } from './fs-foods-v119.mjs';
import { typed, long, wrongDigits } from './fs-digits-v119.mjs';
import { searchWords } from './fs-core-v119.mjs'; import { credit } from './fs-links-v119.mjs';
/* 112.0.2: the last answer stays in memory for ten minutes. Back from a food shows it again at once, with the pages already asked for, and asks the source nothing. */
let kept = null; const KEEP = 6e5;
export function renderSearch(el, { q = '' } = {}, { signal } = {}) {
  let stamp = 0, timer = 0, job = null, last = null, page = 1, all = [], best = false, lastMore = false, own = false;
  const country = marketOf(profile()), here = COUNTRIES.has(country);   // own: the rows on the screen come from the country's file
  const short = p => (p.partial && !p.letter ? { ...p, letter: /^[A-E]$/.test(p.grade || p.nutriScore || '') ? p.grade || p.nutriScore : null } : p);
  const local = async (v, offset, signal) => { const r = await ask('search', { country, q: searchWords(v), offset, limit: 24, best }, { signal, ms: 30000 }); return { products: r.products.map(p => ({ ...p, letter: p.grade, basis: 'g', nutrition: {}, categories: [], allergens: [], traces: [], labels: [], analysis: [], ingredients: '' })), hasMore: r.total > offset + 24, own: true }; };
  const live = async (v, next, signal) => { const r = await find(searchWords(v), { signal, full: anyMust(), page: next }); if (r.recordMode === 'dated-catalogue-record-v1' || !here) return r; try { const { rankRecords } = await import('./search-rank-v119.mjs'); return { ...r, products: rankRecords(v, r.products, { country }) }; } catch { return r; } };
  /** first one source, then the other; a refusal of the first is only shown when the second has nothing either */
  async function get(v, more, signal) {
    if (!here) return live(v, more ? page + 1 : 1, signal); if (more) return own ? local(v, all.length, signal) : live(v, page + 1, signal);
    const steps = anyMust() ? [() => live(v, 1, signal), () => local(v, 0, signal)] : [() => local(v, 0, signal), () => live(v, 1, signal)]; let none = null, bad = null;
    for (const f of steps) { try { const r = await f(); if (r.products.length) return r; none = r; } catch (e) { if (signal.aborted) throw e; bad = e; } }
    if (bad) throw bad?.code ? bad : Object.assign(new Error('network'), { code: 'network' }); return none;
  }
  if (here) warmSearch(country);
  paint(el, html`<div class="n-page n-search"><h1 class="sr">${s('Search', 'Ψάξε')}</h1><form class="n-find" role="search" data-sf><label class="sr" for="sq">${s('Search a food', 'Ψάξε ένα τρόφιμο')}</label>${icon('search', 22)}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" value="${q.trim()}" placeholder="${s('Yogurt, apple, a barcode…', 'Γιαούρτι, μήλο, ένας κωδικός…')}"><button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 22)}</button></form><div data-out aria-live="polite"></div></div>`);
  const input = el.querySelector('#sq'), out = el.querySelector('[data-out]'), fresh = l => l.length ? html`<section><h2>${s('Fresh', 'Φρέσκα και απλά')}</h2><ul class="n-rows">${l.map(f => freshRow(f, { end: addBtn('fresh', f.id, freshName(f)) }))}</ul></section>` : '';
  const start = () => paint(out, html`${fresh(SHELF.slice(0, 6).map(foodOf))}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2><div class="n-chips">${[s('Yogurt', 'Γιαούρτι'), s('Wholemeal bread', 'Ψωμί ολικής'), s('Breakfast cereal', 'Δημητριακά'), s('Orange juice', 'Χυμός πορτοκάλι'), s('Biscuits', 'Μπισκότα'), s('Feta', 'Φέτα')].map(w => html`<a class="n-chip" href="#/s/${encodeURIComponent(w)}">${w}</a>`)}</div></section>`);
  const rowsOf = l => l.map(p => packRow(know(p), { flag: rowLine(p), end: addBtn('pack', p.barcode, title(p)) }));
  async function go(v, more = false) {
    v = v.trim(); if (!more && v === last) return; job?.abort(); last = v; const d = typed(v); if (long(d)) { if (v === q.trim()) location.replace('#/p/' + d); else location.hash = '#/p/' + d; return; }
    if (d.length > 5) { paint(out, empty(html`<span class="n-empty__i">${icon('barcode', 34)}</span>`, s('Check the numbers', 'Κοίτα ξανά τους αριθμούς'), wrongDigits(d))); return; }   // a barcode with digits missing: no question to the source
    if (v.length < 2) { start(); return; } const c = job = new AbortController(); signal?.addEventListener('abort', () => c.abort(), { once: true }); const f = findFoods(v, 4);
    if (!more) { page = 1; all = []; document.title = `${v} · FoodScan`; try { history.replaceState(history.state, '', '#/s/' + encodeURIComponent(v)); } catch {} paint(out, html`${fresh(f)}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2>${skeleton(4)}</section>`); }
    const t0 = performance.now();
    try {
      const r = await get(v, more, c.signal); if (c.signal.aborted) return; if (more) page++; else own = !!r.own;
      const got = r.products.filter(p => p.name && !/^Product \d+$/.test(p.name) && !all.some(x => x.barcode === p.barcode)).map(short); all = [...all, ...got];
      if (!more) track('search', { outcome: all.length ? 'results' : 'empty', via: r.own ? 'local' : r.cache === 'DIRECT' ? 'direct' : 'server', durationMs: since(t0) });
      lastMore = r.hasMore && got.length > 0; stamp = Date.now(); show(f, v);
    } catch (e) { if (c.signal.aborted) return; track('search', { outcome: 'error', durationMs: since(t0) }); last = null; const w = problem(e); paint(out, html`${fresh(f)}${empty(html`<span class="n-empty__i">${icon('alert', 34)}</span>`, navigator.onLine ? w.title : s('You are offline', 'Δεν έχεις σύνδεση'), navigator.onLine ? w.body : s('Fresh foods and foods you opened before still work.', 'Τα φρέσκα και όσα έχεις ανοίξει πριν λειτουργούν.'), html`<button type="button" class="n-btn n-btn--main" data-act="s:again">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>`)}`); }
  }
  const who = () => [country, anyMust(), lang()].join();
  /** true when the last answer was for these words, this country and this household */
  function again(v) { const k = kept; if (!k || k.q !== v || k.who !== who() || Date.now() - k.stamp > KEEP) return false; ({ page, all, best, own, lastMore, stamp } = k); last = v; job = new AbortController(); document.title = `${v} · FoodScan`; show(findFoods(v, 4), v); return true; }
  function show(f, v) {
    kept = all.length ? { q: v, who: who(), page, all, best, own, lastMore, stamp } : null;
    const g = p => 'ABCDE'.indexOf(letterOf(p) || 'x') + 1 || 9, list = best && !own ? [...all].sort((a, b) => g(a) - g(b)) : all;
    paint(out, html`${fresh(f)}${all.length ? html`<section><div class="n-head"><h2>${s('In packages', 'Σε συσκευασία')}</h2>${all.length > 2 ? html`<button type="button" class="n-chip ${best ? 'is-on' : ''}" aria-pressed="${String(best)}" data-act="s:best">${best ? icon('check', 18) : ''}${s('Best grade first', 'Πρώτα ο καλύτερος βαθμός')}</button>` : ''}</div>${credit()}<ul class="n-rows">${rowsOf(list)}</ul>${lastMore ? html`<button type="button" class="n-btn n-btn--soft n-btn--wide" data-act="s:next">${s('More', 'Κι άλλα')}</button>` : ''}</section>` : f.length ? '' : empty(html`<span class="n-empty__i">${icon('search', 34)}</span>`, s('Nothing for “{q}”', 'Τίποτα για «{q}»', { q: v }), s('Try one word, or scan the barcode.', 'Δοκίμασε με μία λέξη, ή σκάναρε τον κωδικό.'), html`<a class="n-btn n-btn--main" href="#/scan">${icon('scan', 20)}${s('Scan a product', 'Σκάναρε ένα προϊόν')}</a>`)}`);
  }
  on('s:best', async () => { best = !best; const v = last || ''; if (own) { try { const r = await local(v, 0, job.signal); all = r.products.map(short); lastMore = r.hasMore; } catch { return; } } show(findFoods(v, 4), v); el.querySelector('[data-act="s:best"]')?.focus(); }); on('s:next', () => go(last, true)); on('s:again', () => go(input.value)); el.oninput = e => { if (e.target === input) { clearTimeout(timer); timer = setTimeout(() => { if (!typed(input.value)) go(input.value); }, 350); } }; el.onsubmit = e => { if (e.target.matches('[data-sf]')) { e.preventDefault(); clearTimeout(timer); last = null; go(input.value); input.blur(); } };
  if (q.trim()) { if (!again(q.trim())) go(q); } else { start(); if (matchMedia('(pointer:fine)').matches) input.focus(); } return () => { clearTimeout(timer); job?.abort(); el.oninput = el.onsubmit = null; };
}
