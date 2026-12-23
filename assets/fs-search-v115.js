/* Search: fresh foods and packages together, each with a one-tap way onto the list. */
import { e as find, b as problem } from './chunk-BIWX2LG4-v115.js';
import { h as rules } from './chunk-JOUXBJOG-v115.js';
import { n as hasRules, o as check } from './chunk-TTXUOT36-v115.js';
import { b as since, d as track } from './chunk-TM35ZLZG-v115.js';
import { html, s, on, icon, paint, packRow, freshRow, freshName, addBtn, know, title, empty, skeleton, assess } from './fs-ui-v115.js';
import { findFoods, SHELF, foodOf } from './fs-foods-v115.mjs';
import { searchWords } from './fs-core-v115.mjs'; import { credit } from './fs-links-v115.mjs';
export function renderSearch(el, { q = '' } = {}, { signal } = {}) {
  let timer = 0, job = null, last = null, page = 1, all = [], best = false, lastMore = false;
  paint(el, html`<div class="n-page n-search"><h1 class="sr">${s('Search', 'Ψάξε')}</h1><form class="n-find" role="search" data-sf><label class="sr" for="sq">${s('Search a food', 'Ψάξε ένα τρόφιμο')}</label>${icon('search', 22)}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" value="${q.trim()}" placeholder="${s('Yogurt, apple, a barcode…', 'Γιαούρτι, μήλο, ένας κωδικός…')}"><button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 22)}</button></form><div data-out aria-live="polite"></div></div>`);
  const input = el.querySelector('#sq'), out = el.querySelector('[data-out]'), fresh = l => l.length ? html`<section><h2>${s('Fresh', 'Φρέσκα και απλά')}</h2><ul class="n-rows">${l.map(f => freshRow(f, { end: addBtn('fresh', f.id, freshName(f)) }))}</ul></section>` : '';
  const start = () => paint(out, html`${fresh(SHELF.slice(0, 6).map(foodOf))}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2><div class="n-chips">${[s('Yogurt', 'Γιαούρτι'), s('Wholemeal bread', 'Ψωμί ολικής'), s('Breakfast cereal', 'Δημητριακά'), s('Orange juice', 'Χυμός πορτοκάλι'), s('Biscuits', 'Μπισκότα'), s('Feta', 'Φέτα')].map(w => html`<a class="n-chip" href="#/s/${encodeURIComponent(w)}">${w}</a>`)}</div></section>`);
  const rowsOf = l => { const r = rules(), has = hasRules(r); return l.map(p => { know(p); const c = has ? check(p, r) : null; return packRow(p, { sub: c?.status === 'conflict' ? html`<span class="n-bad">${icon('alert', 15)}${s('Not for you', 'Όχι για σένα')}</span>` : '', end: addBtn('pack', p.barcode, title(p)) }); }); };
  async function go(v, more = false) {
    v = v.trim(); if (!more && v === last) return; job?.abort(); last = v; const d = v.replace(/\s/g, ''); if (/^(\d{8}|\d{12,14})$/.test(d)) { location.hash = '#/p/' + d; return; }
    if (v.length < 2) { start(); return; } const c = job = new AbortController(); signal?.addEventListener('abort', () => c.abort(), { once: true }); const f = findFoods(v, 4);
    if (!more) { page = 1; all = []; document.title = `${v} · FoodScan`; try { history.replaceState(null, '', '#/s/' + encodeURIComponent(v)); } catch {} paint(out, html`${fresh(f)}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2>${skeleton(4)}</section>`); }
    const t0 = performance.now();
    try {
      const r = await find(searchWords(v), { signal: c.signal, full: hasRules(rules()), page: more ? page + 1 : 1 }); if (c.signal.aborted) return; if (more) page++;
      const got = r.products.filter(p => p.name && !/^Product \d+$/.test(p.name) && !all.some(x => x.barcode === p.barcode)); all = [...all, ...got];
      if (!more) track('search', { outcome: all.length ? 'results' : 'empty', via: r.cache === 'DIRECT' ? 'direct' : 'server', durationMs: since(t0) });
      lastMore = r.hasMore && got.length > 0; show(f, v);
    } catch (e) { if (c.signal.aborted) return; track('search', { outcome: 'error', durationMs: since(t0) }); last = null; const w = problem(e); paint(out, html`${fresh(f)}${empty(html`<span class="n-empty__i">${icon('alert', 34)}</span>`, navigator.onLine ? w.title : s('You are offline', 'Δεν έχεις σύνδεση'), navigator.onLine ? w.body : s('Fresh foods and foods you opened before still work.', 'Τα φρέσκα και όσα έχεις ανοίξει πριν λειτουργούν.'), html`<button type="button" class="n-btn n-btn--main" data-act="s:again">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>`)}`); }
  }
  function show(f, v) {
    const g = p => 'ABCDE'.indexOf(assess(p).grade || 'x') + 1 || 9, list = best ? [...all].sort((a, b) => g(a) - g(b)) : all;
    paint(out, html`${fresh(f)}${all.length ? html`<section><div class="n-head"><h2>${s('In packages', 'Σε συσκευασία')}</h2>${all.length > 2 ? html`<button type="button" class="n-chip ${best ? 'is-on' : ''}" aria-pressed="${String(best)}" data-act="s:best">${best ? icon('check', 18) : ''}${s('Best grade first', 'Πρώτα ο καλύτερος βαθμός')}</button>` : ''}</div>${credit()}<ul class="n-rows">${rowsOf(list)}</ul>${lastMore ? html`<button type="button" class="n-btn n-btn--soft n-btn--wide" data-act="s:next">${s('More', 'Κι άλλα')}</button>` : ''}</section>` : f.length ? '' : empty(html`<span class="n-empty__i">${icon('search', 34)}</span>`, s('Nothing for “{q}”', 'Τίποτα για «{q}»', { q: v }), s('Try one word, or scan the barcode.', 'Δοκίμασε με μία λέξη, ή σκάναρε τον κωδικό.'), html`<a class="n-btn n-btn--main" href="#/scan">${icon('scan', 20)}${s('Scan a product', 'Σκάναρε ένα προϊόν')}</a>`)}`);
  }
  on('s:best', () => { best = !best; show(findFoods(last || '', 4), last || ''); el.querySelector('[data-act="s:best"]')?.focus(); }); on('s:next', () => go(last, true)); on('s:again', () => go(input.value)); el.oninput = e => { if (e.target === input) { clearTimeout(timer); timer = setTimeout(() => { if (!/^\d+$/.test(input.value.trim())) go(input.value); }, 350); } }; el.onsubmit = e => { if (e.target.matches('[data-sf]')) { e.preventDefault(); clearTimeout(timer); last = null; go(input.value); input.blur(); } };
  if (q.trim()) go(q); else { start(); if (matchMedia('(pointer:fine)').matches) input.focus(); } return () => { clearTimeout(timer); job?.abort(); el.oninput = el.onsubmit = null; };
}
