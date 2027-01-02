/* Search: fresh foods and packages together, each with a one-tap way onto the list. In the six countries with a search file of their own the foods sold there come first, from that file,
 * with their letters and without a question to the server (fs-find, in a worker). The live search answers when the file has nothing. When somebody at home must avoid something it is the other
 * way round: the live records name allergens, the file does not. Greece searches its own catalogue, as before.
 * 112.0.3: nothing for the words as written: the closest words that find something are shown instead (fs-spell, loaded only then, no question to the server when a list on the phone has the
 * answer). The page says which words it used and offers the ones that were typed. A word that finds a fresh food is written well and stays. */
import { e as find, b as problem } from './chunk-BIWX2LG4-v119.js';
import { anyMust } from './fs-must-v119.mjs'; import { rowLine } from './fs-answer-v119.js';
import { b as since, d as track } from './chunk-TM35ZLZG-v119.js';
import { html, s, lang, on, icon, paint, packRow, freshRow, freshName, addBtn, know, title, empty, skeleton, letterOf } from './fs-ui-v119.js';
import { k as marketOf } from './chunk-TTXUOT36-v119.js'; import { profile } from './fs-store-v119.mjs'; import { ask, warmSearch, COUNTRIES } from './fs-find-v119.mjs';
import { findFoods, SHELF, foodOf, FOODS } from './fs-foods-v119.mjs';
import { typed, long, wrongDigits } from './fs-digits-v119.mjs';
import { searchWords } from './fs-core-v119.mjs'; import { credit } from './fs-links-v119.mjs';
/* 112.0.2: the last answer stays in memory for ten minutes. Back from a food shows it again at once, with the pages already asked for, and asks the source nothing. */
let kept = null; const KEEP = 6e5;
const spell = () => import('./fs-spell-v119.mjs').catch(() => null), foods = v => findFoods(v, 4, freshName), none = { products: [], hasMore: false };
export function renderSearch(el, { q = '' } = {}, { signal } = {}) {
  let stamp = 0, timer = 0, job = null, last = null, page = 1, all = [], best = false, lastMore = false, own = false, used = '', maybe = '', exact = false, part = 0;   // part: so many rows are on the screen while the rest is on its way (112.0.4). used: the words the rows are for, when not the ones typed; maybe: other words worth a try; exact: only what was typed
  const country = marketOf(profile()), here = COUNTRIES.has(country);   // own: the rows on the screen come from the country's file
  const short = p => (p.partial && !p.letter ? { ...p, letter: /^[A-E]$/.test(p.grade || p.nutriScore || '') ? p.grade || p.nutriScore : null } : p);
  const local = async (v, offset, signal, fix = false) => { const r = await ask('search', { country, q: searchWords(v), offset, limit: 24, best, exact: !fix }, { signal, ms: 30000 }); return { used: r.used, maybe: r.maybe, products: r.products.map(p => ({ ...p, letter: p.grade, basis: 'g', nutrition: {}, categories: [], allergens: [], traces: [], labels: [], analysis: [], ingredients: '' })), hasMore: r.total > offset + 24, own: true }; };
  /* the Greek catalogue asks for other words itself; first the letters just typed are drawn */
  const mend = (v, signal) => async (...a) => { const S = await spell(); await new Promise(ok => setTimeout(ok)); if (signal.aborted) throw new DOMException('Aborted', 'AbortError'); return S?.mender(v)(...a); };
  const live = async (v, next, signal, fix = false, seen) => { const w = searchWords(v), r = await find(w, { signal, full: anyMust(), page: next, ...(seen && !here && { seen }), ...(fix && country === 'greece' && { mend: mend(w, signal), instead: () => simple(v) }) }); if (r.mended || r.maybe) Object.assign(r, (await spell()).told(w, r)); if (r.recordMode === 'dated-catalogue-record-v1' || !country) return r; try { const { rankRecords } = await import('./search-rank-v119.mjs'); return { ...r, products: rankRecords(v, r.products, { country }) }; } catch { return r; } };
  /** a fresh food with nearly this name */
  const simple = async v => { const t = v.length > 4 && (await spell())?.mendText(searchWords(v), { names: FOODS.flatMap(f => [f.el, f.en, freshName(f)]), count: t => foods(t).length, most: 1.4 }); return t ? { ...none, used: t, cache: 'DEVICE' } : null; };
  /** first one source, then the other; a refusal of the first is only shown when the second has nothing either */
  async function get(v, more, signal, seen) {
    if (more) return own ? local(used || v, all.length, signal) : live(used || v, page + 1, signal); const fix = !exact && !foods(v).length;
    const online = () => live(v, 1, signal, fix, seen), mine = () => local(v, 0, signal, fix), plain = () => (fix ? simple(v) : null);
    /* the live records name allergens: with the right words they are asked once more, the file's rows are the way out */
    /* a country without a list on the phone: next to nothing found, then another word we know is named, without a question */
    const hint = async () => { const r = await online(); if (fix && r.products.length && r.products.length < 4 && !r.used) r.maybe = (await spell())?.mendText(searchWords(v), { most: 1.3 }) || ''; return r; };
    const both = async () => { const r = await mine(); if (!r.used || bad) return r; try { const l = await live(r.used, 1, signal); if (l.products.length) return { ...l, used: r.used }; } catch (e) { if (signal.aborted) throw e; } return r; };
    /* no list of foods on the phone for this country: a second question only after a first one without any answer, and only for a word we know */
    const again = async () => { const t = fix && !bad ? (await spell())?.mendText(searchWords(v)) : ''; return t ? { ...(await live(t, 1, signal)), used: t } : null; };
    let empty = null, bad = null; for (const f of here ? (anyMust() ? [online, both, plain] : [mine, plain, online]) : [hint, plain, again]) { try { const r = await f(); if (r?.products.length || (r?.used && foods(r.used).length)) return r; empty ||= r; } catch (e) { if (signal.aborted) throw e; bad ||= e; } }
    if (bad) throw bad?.code ? bad : Object.assign(new Error('network'), { code: 'network' }); return empty || none;
  }
  if (!q.trim() || here) warmSearch(country);
  paint(el, html`<div class="n-page n-search"><h1 class="sr">${s('Search', 'Ψάξε')}</h1><form class="n-find" role="search" data-sf><label class="sr" for="sq">${s('Search a food', 'Ψάξε ένα τρόφιμο')}</label>${icon('search', 22)}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" value="${q.trim()}" placeholder="${s('Yogurt, apple, a barcode…', 'Γιαούρτι, μήλο, ένας κωδικός…')}"><button class="n-find__b" aria-label="${s('Search', 'Ψάξε')}">${icon('arrow', 22)}</button></form><div data-out aria-live="polite"></div></div>`);
  const input = el.querySelector('#sq'), out = el.querySelector('[data-out]'), fresh = l => l.length ? html`<section><h2>${s('Fresh', 'Φρέσκα και απλά')}</h2><ul class="n-rows">${l.map(f => freshRow(f, { end: addBtn('fresh', f.id, freshName(f)) }))}</ul></section>` : '';
  const start = () => paint(out, html`${fresh(SHELF.slice(0, 6).map(foodOf))}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2><div class="n-chips">${[s('Yogurt', 'Γιαούρτι'), s('Wholemeal bread', 'Ψωμί ολικής'), s('Breakfast cereal', 'Δημητριακά'), s('Orange juice', 'Χυμός πορτοκάλι'), s('Biscuits', 'Μπισκότα'), s('Feta', 'Φέτα')].map(w => html`<a class="n-chip" href="#/s/${encodeURIComponent(w)}">${w}</a>`)}</div></section>`);
  const rowsOf = l => l.map(p => packRow(know(p), { flag: rowLine(p), end: addBtn('pack', p.barcode, title(p)) }));
  async function go(v, more = false, as = false) {
    v = v.trim(); if (!more && v === last) return; job?.abort(); part = 0; if (!more) { maybe = as ? used : ''; used = ''; exact = as; } last = v; const d = typed(v); if (long(d)) { if (v === q.trim()) location.replace('#/p/' + d); else location.hash = '#/p/' + d; return; }
    if (d.length > 5) { paint(out, html`<div data-digit-err>${empty(html`<span class="n-empty__i">${icon('barcode', 34)}</span>`, s('Check the numbers', 'Κοίτα ξανά τους αριθμούς'), wrongDigits(d))}</div>`); return; }   // a barcode with digits missing: no question to the source
    if (v.length < 2) { start(); return; } const c = job = new AbortController(), real = p => p.name && !/^Product \d+$/.test(p.name); signal?.addEventListener('abort', () => c.abort(), { once: true }); const f = foods(v);
    if (!more) { page = 1; all = []; document.title = `${v} · FoodScan`; try { history.replaceState(history.state, '', '#/s/' + encodeURIComponent(v)); } catch {} paint(out, html`${fresh(f)}<section><h2>${s('In packages', 'Σε συσκευασία')}</h2>${skeleton(4)}</section>`); }
    const t0 = performance.now();
    try {
      /* the first foods stand there as soon as their file has come; the others are put below them, nothing above moves */
      const first = more ? null : l => { all = l.filter(real).map(short); if (all.length > 2 && !c.signal.aborted) { part = all.length; show(v); } };
      const r = await get(v, more, c.signal, first); if (c.signal.aborted) return; const had = part; part = 0; if (more) page++; else { own = !!r.own; used = r.used || ''; maybe ||= r.maybe || ''; all = []; }
      const got = r.products.filter(p => real(p) && !all.some(x => x.barcode === p.barcode)).map(short); all = [...all, ...got];
      if (!more) track('search', { outcome: all.length ? 'results' : 'empty', via: r.own ? 'local' : r.cache === 'DIRECT' ? 'direct' : 'server', durationMs: since(t0) });
      lastMore = r.hasMore && got.length > 0; stamp = Date.now(); show(v, had);
    } catch (e) { if (c.signal.aborted) return; part = 0; track('search', { outcome: 'error', durationMs: since(t0) }); last = null; const w = problem(e); paint(out, html`${fresh(f)}${empty(html`<span class="n-empty__i">${icon('alert', 34)}</span>`, navigator.onLine ? w.title : s('You are offline', 'Δεν έχεις σύνδεση'), navigator.onLine ? w.body : s('Fresh foods and foods you opened before still work.', 'Τα φρέσκα και όσα έχεις ανοίξει πριν λειτουργούν.'), html`<button type="button" class="n-btn n-btn--main" data-act="s:again">${icon('refresh', 20)}${s('Try again', 'Δοκίμασε ξανά')}</button>`)}`); }
  }
  const who = () => [country, anyMust(), lang()].join();
  /** true when the last answer was for these words, this country and this household */
  function again(v) { const k = kept; if (!k || k.q !== v || k.who !== who() || Date.now() - k.stamp > KEEP) return false; ({ page, all, best, own, lastMore, stamp, used, maybe, exact } = k); last = v; job = new AbortController(); document.title = `${v} · FoodScan`; show(v); return true; }
  /* which words the rows are for, and the way back to the ones typed; or other words that find far more */
  const note = v => used ? html`<div class="n-fix"><p>${s('Showing results for “{q}”.', 'Αποτελέσματα για «{q}».', { q: used })}</p><button type="button" class="n-chip" data-act="s:exact">${s('Search for “{q}” exactly', 'Ψάξε ακριβώς «{q}»', { q: v })}</button></div>` : maybe ? html`<div class="n-fix"><a class="n-chip" href="#/s/${encodeURIComponent(maybe)}">${s('Did you mean “{q}”?', 'Μήπως εννοείς «{q}»;', { q: maybe })}</a></div>` : '';
  const next = () => lastMore ? html`<button type="button" class="n-btn n-btn--soft n-btn--wide" data-act="s:next">${s('More', 'Κι άλλα')}</button>` : '';
  function show(v, had = 0) {
    const f = foods(used || v); if (!all.length && !f.length) used = ''; kept = all.length && !part ? { q: v, who: who(), page, all, best, own, lastMore, stamp, used, maybe, exact } : null;
    const g = p => 'ABCDE'.indexOf(letterOf(p) || 'x') + 1 || 9, list = best && !own ? [...all].sort((a, b) => g(a) - g(b)) : all;
    const rest = had && !best && !used && !maybe && out.querySelector('[data-rest]'); if (rest) { const l = document.createElement('ul'); paint(l, html`${rowsOf(all.slice(had))}`); out.querySelector('[data-rows]').append(...l.children); paint(rest, html`${next()}`); return; }
    paint(out, html`${note(v)}${fresh(f)}${all.length ? html`<section><div class="n-head"><h2>${s('In packages', 'Σε συσκευασία')}</h2>${all.length > 2 ? html`<button type="button" class="n-chip ${best ? 'is-on' : ''}" aria-pressed="${String(best)}" data-act="s:best">${best ? icon('check', 18) : ''}${s('Best grade first', 'Πρώτα ο καλύτερος βαθμός')}</button>` : ''}</div>${credit()}<ul class="n-rows" data-rows>${rowsOf(list)}</ul>${part ? html`<div data-rest>${skeleton(2)}</div>` : next()}</section>` : f.length ? '' : empty(html`<span class="n-empty__i">${icon('search', 34)}</span>`, s('Nothing for “{q}”', 'Τίποτα για «{q}»', { q: v }), s('Try one word, or scan the barcode.', 'Δοκίμασε με μία λέξη, ή σκάναρε τον κωδικό.'), html`<a class="n-btn n-btn--main" href="#/scan">${icon('scan', 20)}${s('Scan a product', 'Σκάναρε ένα προϊόν')}</a>`)}`);
  }
  on('s:best', async () => { best = !best; const v = last || ''; if (own) { try { const r = await local(used || v, 0, job.signal); all = r.products.map(short); lastMore = r.hasMore; } catch { return; } } show(v); el.querySelector('[data-act="s:best"]')?.focus(); }); on('s:next', () => go(last, true)); on('s:again', () => go(input.value)); on('s:exact', () => { const v = last; last = null; clearTimeout(timer); go(v, false, true); out.tabIndex = -1; out.focus({ preventScroll: true }); }); el.oninput = e => { if (e.target === input) { clearTimeout(timer); if (out.querySelector('[data-digit-err]')) { last = null; paint(out, ''); } timer = setTimeout(() => { if (!typed(input.value)) go(input.value); }, 350); } }; el.onsubmit = e => { if (e.target.matches('[data-sf]')) { e.preventDefault(); clearTimeout(timer); last = null; go(input.value); input.blur(); } };
  if (q.trim()) { if (!again(q.trim())) go(q); } else { start(); if (matchMedia('(pointer:fine)').matches) input.focus(); } return () => { clearTimeout(timer); job?.abort(); el.oninput = el.onsubmit = null; };
}
