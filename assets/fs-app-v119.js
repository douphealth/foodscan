/* FoodScan 109 shell: five places (start, list, scan, day, me), one stylesheet. The long 108.8 report, compare and method pages keep their own
 * styles and scripts, fetched only when one of them is opened. */
import { a as unlockAudio } from './chunk-CMYEZZXL-v119.js';
import { a as readShare } from './chunk-6K2A3QNO-v119.js';
import { d as track, f as vitals, g as visit } from './chunk-TM35ZLZG-v119.js';
import { d as lookup } from './chunk-BIWX2LG4-v119.js';
import { c as imageFallback } from './chunk-2OB4V521-v119.js';
import { c as migrate, d as settings, e as setSettings, b as heardOld } from './chunk-JOUXBJOG-v119.js';
import { h as clicks } from './chunk-4O7IN74N-v119.js';
import { a as LANGS, c as pickLang, f as setLang, d as t } from './chunk-6K6QREZY-v119.js';
import { html, raw, s, on, icon, paint, toast, sheet, closeSheet, lang, loadWords, empty, assess } from './fs-ui-v119.js';
import { shop, applyBig, applyTheme } from './fs-store-v119.mjs';

export const BUILD = 'foodscan-115.0.0'; // equals CACHE in sw.js
const page = () => import('./fs-product-v119.js'), EXAMPLE = '3168930010906', BESIDE = '5010029000016', demo = () => import('./chunk-OR7WUKMJ-v119.js').then(m => m.loadDemo()).then(d => ({ ...d, choice: p => { const x = p.barcode === EXAMPLE ? d.product(BESIDE) : null; return x ? { state: 'better', offers: [{ product: x, grade: assess(x).grade, step: 'clear' }], looked: 0 } : { state: 'no-comparison', offers: [], looked: 0 }; } }));
const ROUTES = [
  [/^\/?$/, 'home', () => import('./fs-home-v119.js').then(m => el => m.renderHome(el))],
  [/^\/scan\/?$/, 'scan', () => import('./fs-scan-v119.js').then(m => (el, q, c) => m.renderScan(el, q, c))],
  [/^\/p\/(\d{8,14})\/?$/, 'product', async (m, q) => { if (q.get('full') === '1') { const [r] = await Promise.all([import('./fs-report-v119.js'), old(true)]); return (el, x, c) => { const end = r.renderReport(el, { code: m[1] }, c); import('./fs-lab-v119.mjs').then(l => l.lab(el, [m[1]], c?.signal)).catch(() => {}); if (q.get('card') === '1') { let n = 0; const i = setInterval(() => { const b = el.querySelector('[data-act="r:share"]'); if (b || ++n > 60 || c?.signal?.aborted) clearInterval(i); if (b && !c?.signal?.aborted) b.click(); }, 200); } return end; }; } const [r, d] = await Promise.all([page(), q.get('demo') === '1' ? demo() : null]); return (el, x, c) => r.renderProduct(el, { code: m[1], demo: d?.product(m[1]) ? d : null, fix: q.get('fix') === '1' }, c); }],
  [/^\/f\/([a-z0-9]+)\/?$/, 'fresh', m => page().then(r => (el, q, c) => r.renderFresh(el, { id: m[1] }, c))],
  [/^\/compare\/(\d{8,14})\/(\d{8,14})\/?$/, 'compare', m => Promise.all([import('./chunk-AMKGV521-v119.js'), old(true)]).then(([r]) => (el, q, c) => { const end = r.renderVersus(el, { codes: [m[1], m[2]] }, c); import('./fs-lab-v119.mjs').then(l => l.lab(el, [m[1], m[2]], c?.signal)).catch(() => {}); return end; })],
  [/^\/s(?:\/(.*))?$/, 'search', m => import('./fs-search-v119.js').then(r => (el, q, c) => { let w = m[1] || ''; try { w = decodeURIComponent(w); } catch {} return r.renderSearch(el, { q: w }, c); })],
  [/^\/day\/?$/, 'day', () => import('./fs-day-v119.js').then(r => el => r.renderDay(el))],
  [/^\/(foods|choices)\/?$/, 'list', (m, q) => q.get('t') === 'today' ? import('./fs-day-v119.js').then(r => el => r.renderDay(el)) : import('./fs-list-v119.js').then(r => (el, x, c) => r.renderList(el, { t: q.get('t') || (m[1] === 'foods' ? 'mine' : 'buy'), codes: q.get('codes') || '', fresh: q.get('fresh') || '', share: q.get('share') || '' }, c))],
  [/^\/best(?:\/([a-z-]+))?\/?$/, 'best', (m, q) => import('./fs-best-v119.js').then(r => (el, x, c) => r.renderBest(el, { kind: m[1] || '', c: q.get('c') || '' }, c))],
  [/^\/me\/?$/, 'me', () => import('./fs-me-v119.js').then(r => (el, query) => r.renderMe(el, query))],
  [/^\/demo\/?$/, 'demo', () => Promise.all([page(), demo()]).then(([r, d]) => (el, q, c) => { const n = document.createElement('div'), v = document.createElement('div'); n.className = 'n-page n-demo'; paint(n, html`<p class="n-note">${icon('play', 18)}<span>${s('An example with a real product. Tap “Better” to see the difference.', 'Ένα παράδειγμα με αληθινό προϊόν. Πάτα «Καλύτερο» για να δεις τη διαφορά.')} <a href="#/scan">${s('Scan your own', 'Σκάναρε το δικό σου')}</a></span></p>`); el.append(n, v); return r.renderProduct(v, { code: EXAMPLE, demo: d }, c); })],
  [/^\/how\/?$/, 'how', () => Promise.all([import('./chunk-FKD7WWRO-v119.js'), old(true)]).then(([r]) => (el, q, c) => { const end = r.renderHow(el, q, c), g = el.querySelector('#how-gutf-title')?.closest('section'), up = g?.previousElementSibling?.previousElementSibling; if (up?.tagName === 'SECTION') up.before(g); return end; })]
];
const TITLE = r => ({ home: s('FoodScan · Food grades you can actually trust', 'FoodScan · Βαθμοί τροφίμων που μπορείς να εμπιστευτείς'), scan: `${s('Scan', 'Σάρωση')} · FoodScan`, search: `${s('Search', 'Ψάξε')} · FoodScan`, list: `${s('My list', 'Η λίστα μου')} · FoodScan`, day: `${s('My day', 'Η μέρα μου')} · FoodScan`, me: `${s('Me', 'Εγώ')} · FoodScan`, best: `${s('Best of its kind', 'Το καλύτερο στο είδος του')} · FoodScan`, compare: `${s('Side by side', 'Δίπλα δίπλα')} · FoodScan`, how: `${s('How FoodScan decides', 'Πώς αποφασίζει το FoodScan')} · FoodScan`, demo: `${s('An example', 'Ένα παράδειγμα')} · FoodScan` })[r] || 'FoodScan';
const EVENT = { 'n:list': 'save', 'n:ate': 'log', 'n:share': 'share_verdict', 'l:swap': 'swap', 'l:find': 'find_better', 'l:share': 'list_share', 'l:take': 'list_import', 'me:save': 'backup' };
const SEEN = { list: 'foods', day: 'foods', best: 'foods', fresh: 'product' };

/* the older pages' own styles and scripts */
const OLD_CSS = ['/assets/app-V52SOTA1-v119.css', '/prices/native-v83.css', '/prices/reader-v85.css', '/prices/swaps-v88.css', '/ui-v80.css'], OLD_JS = ['/prices/native-v83.js', '/prices/reader-v85.js', '/prices/swaps-ui-v88.js', '/prices/fill-v89.js', '/prices/list-prices-v90.js'];
let links = null, wanted = false;
async function old(yes) {
  wanted = yes; if (!yes) { links?.forEach(l => { l.disabled = true; }); document.documentElement.classList.remove('is-old'); return; }
  globalThis.__fsWords && await globalThis.__fsWords(); /* the older pages' own sentences */ if (!wanted) return;
  if (!links) { const mine = document.querySelector('link[href*="fs-v119"]'), ready = []; links = OLD_CSS.map(h => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; ready.push(new Promise(r => { l.onload = l.onerror = r; })); mine ? mine.before(l) : document.head.append(l); return l; }); await Promise.race([Promise.all(ready), new Promise(r => setTimeout(r, 6000))]); }
  if (!wanted) return; links.forEach(l => { l.disabled = false; }); document.documentElement.classList.add('is-old'); if (!old.js) { old.js = true; setTimeout(() => OLD_JS.forEach(h => import(h).catch(() => {})), 0); }
}

function where() {
  const h = location.hash; if (h && !h.startsWith('#/')) return null; if (h) return h.slice(1) || '/';
  const p = location.pathname, a = p.match(/^\/(demo|how)\/?$/) || p.match(/^\/(p\/\d{8,14}|compare\/\d{8,14}\/\d{8,14})\/?$/); return a ? '/' + a[1] : '/';
}
const NAV = () => [['home', '#/', 'home', s('Start', 'Αρχική')], ['list', '#/choices', 'basket', s('List', 'Λίστα')], ['scan', '#/scan', 'scan', s('Scan', 'Σάρωση')], ['day', '#/day', 'calendar', s('My day', 'Η μέρα μου')], ['me', '#/me', 'user', s('Me', 'Εγώ')]];
const globe = raw('<svg class="i" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19"/></svg>');
const top = () => html`
  <button type="button" class="n-ic n-top__back" data-act="go:back" aria-label="${s('Back', 'Πίσω')}">${icon('back', 24)}</button>
  <a class="n-brand" href="#/" aria-label="FoodScan, ${s('start', 'αρχική')}"><img src="/assets/market-v1/mark.svg" width="38" height="38" alt=""><b>Food<span>Scan</span></b></a>
  <nav aria-label="${s('Main', 'Κύρια')}">${NAV().map(([k, h, i, w]) => html`<a href="${h}" data-nav="${k}">${icon(i, 19)}${w}${k === 'list' ? html`<b class="n-count" data-count hidden></b>` : ''}</a>`)}</nav>
  <div class="n-tools">
    <a class="n-ic" href="#/s/" data-nav="search" aria-label="${s('Search', 'Ψάξε')}">${icon('search', 22)}</a>
    <button type="button" class="n-lang" data-act="h:languages" aria-haspopup="dialog" aria-label="${lang().toUpperCase()}, ${s('Language', 'Γλώσσα')}, ${LANGS.find(x => x[0] === lang())?.[1]}">${globe}${lang().toUpperCase()}${icon('down', 15)}</button>
  </div>`;
const dock = () => html`${NAV().map(([k, h, i, w]) => html`<a href="${h}" data-nav="${k}" class="${k === 'scan' ? 'n-dock__scan' : ''}"><span>${icon(i, k === 'scan' ? 28 : 23)}${k === 'list' ? html`<b class="n-count" data-count hidden></b>` : ''}</span>${w}</a>`)}`;

function run(host) {
  const early = host.querySelector('[data-boot-search]');
  const input = early?.querySelector('input');
  let draft = input && { value: input.value, focus: document.activeElement === input,
    start: input.selectionStart, end: input.selectionEnd, send: !!early.dataset.pending };
  applyTheme(); applyBig(); matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme); const share = readShare(); imageFallback(); clicks();
  paint(host, html`<a class="n-skip" href="#view" data-act="go:skip">${t('Skip to content')}</a><header class="n-top"></header><main id="view" tabindex="-1"></main><nav class="n-dock" aria-label="${s('Main', 'Κύρια')}"></nav><div id="sheet" hidden></div><div id="toast" role="status" aria-live="polite"></div>`);
  const view = host.querySelector('#view'), bar = host.querySelector('.n-top'), dk = host.querySelector('.n-dock'); let first = true, route = 'home', stop = null, clean = null, moves = 0;
  /* 112.0.2: Back returns to the line the person left. Each entry of the history carries a number (history.state.fs); the places are kept in memory only. */
  const places = new Map(); let here = 0, stay = false;
  const entry = () => { const n = history.state?.fs; if (n) return n; const k = Math.max(Date.now(), here + 1); try { history.replaceState({ ...history.state, fs: k }, ''); } catch {} return k; };
  const settle = (y, signal) => { let over = false; const end = performance.now() + 4000; for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { over = true; }, { passive: true, capture: true, signal });
    (function step() { if (over || signal.aborted) return; view.scrollTop = y; if (Math.abs(view.scrollTop - y) > 2 && performance.now() < end) setTimeout(step, 50); })(); };
  const count = () => { const n = shop().filter(i => !i.done).length; for (const c of host.querySelectorAll('[data-count]')) { c.textContent = n > 99 ? '99+' : String(n); c.hidden = !n; c.setAttribute('aria-label', s('{n} to buy', '{n} για αγορά', { n })); } };
  const mark = () => { for (const a of host.querySelectorAll('[data-nav]')) a.dataset.nav === route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); };
  const chrome = () => { paint(bar, top()); paint(dk, dock()); count(); mark(); };
  const full = () => toast(s('This device’s storage is full. Save a copy in Me.', 'Ο χώρος της συσκευής γέμισε. Κράτα αντίγραφο στο «Εγώ».'), { tone: 'bad' }); addEventListener('fs:full', full, { once: true }); heardOld(k => { if (k === 'storage-full') full(); });
  addEventListener('fs:next', count); addEventListener('storage', e => { if (e.key?.startsWith('foodscan:shop')) count(); });

  async function go({ keep = false } = {}) {
    const w = where(); if (w === null) return; const at = entry(), y = at !== here ? places.get(at) || 0 : 0; if (here) places.set(here, view.scrollTop); here = at;
    const [path, q = ''] = w.split('?'), query = new URLSearchParams(q); let hit = null, found = null;
    for (const r of ROUTES) if ((hit = path.match(r[0]))) { found = r; break; }
    stop?.abort(); try { clean?.(); } catch {} const c = new AbortController(); stop = c; clean = null; if (!keep) closeSheet(); document.querySelector('#toast [data-here]')?.remove();   // 112.0.4: "On your list" belongs to the page it was said on
    const name = found ? found[1] : 'missing', later = !first; if (first) { first = false; visit(SEEN[name] || name, { shared: share.shared }); vitals(SEEN[name] || name); } else moves++;
    route = name; mark(); document.body.dataset.route = name; document.title = TITLE(name);
    const el = document.createElement('div'); el.className = 'view'; let shown = false;
    const swap = () => { if (shown || c.signal.aborted) return; shown = true; view.replaceChildren(el); if (!keep) view.scrollTop = 0; };
    // The old screen stays until the new one's code is here (at most 160 ms), so a tap never flashes an empty page.
    const slow = setTimeout(() => {
      if (c.signal.aborted || shown) return;
      swap(); paint(el, html`<div class="n-page" aria-busy="true"><div class="route-wait" aria-hidden="true"></div></div>`);
    }, later ? 160 : 0);
    try {
      const make = found ? await found[2](hit, query) : null; if (c.signal.aborted) return; clearTimeout(slow);
      if (!['compare', 'how'].includes(name) && !(name === 'product' && query.get('full') === '1')) old(false);
      if (!make) { swap(); paint(el, html`<div class="n-page">${empty(html`<span class="n-empty__i">${icon('search', 34)}</span>`, s('This page does not exist', 'Αυτή η σελίδα δεν υπάρχει'), '', html`<a class="n-btn n-btn--main" href="#/">${s('Go to the start', 'Πήγαινε στην αρχή')}</a>`)}</div>`); return; }
      swap(); const done = await make(el, query, { signal: c.signal }); if (c.signal.aborted) { try { done?.(); } catch {} return; } clean = typeof done === 'function' ? done : null; if (y) settle(y, c.signal);
      if (!later && name === 'home' && draft && (draft.focus || draft.send || draft.value)) {
        const input = el.querySelector('#hq');
        input.value = draft.value;
        if (draft.focus) { input.focus({ preventScroll: true }); input.setSelectionRange(draft.start, draft.end); }
        if (draft.send) input.form.requestSubmit();
      }
      draft = null;
      if (later && !keep && !['scan', 'search'].includes(name)) { const h = el.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
    } catch (e) { clearTimeout(slow); if (c.signal.aborted) return; console.error(e); swap(); paint(el, html`<div class="n-page">${empty(html`<span class="n-empty__i">${icon('alert', 34)}</span>`, navigator.onLine ? s('Something went wrong', 'Κάτι πήγε στραβά') : s('You are offline', 'Δεν έχεις σύνδεση'), s('Your list and your foods are still here.', 'Η λίστα και τα τρόφιμά σου είναι εδώ.'), html`<button type="button" class="n-btn n-btn--main" data-act="reload">${s('Try again', 'Δοκίμασε ξανά')}</button>`)}</div>`); }
  }
  on('go:back', () => { if (moves > 0) history.back(); else location.hash = '#/'; }); on('go:skip', () => view.focus()); on('reload', () => location.reload()); on('cmp:open', closeSheet);
  on('h:languages', () => sheet(s('Language', 'Γλώσσα'), html`<div class="n-opts">${LANGS.map(([l, label]) => html`<button class="n-opt" type="button" data-act="h:lang" data-arg="${l}" lang="${l || lang()}" aria-pressed="${String(l === settings().language)}"><b>${l ? label : s('Automatic', 'Αυτόματα')}</b>${l === settings().language ? icon('check', 20) : ''}</button>`)}</div>`));
  on('h:lang', async b => {
    const l = b.dataset.arg;
    if (!LANGS.some(([v]) => v === l)) return;
    closeSheet(); setSettings({ language: l }); await setLang(pickLang(l)); dispatchEvent(new Event('fs:language'));
  });
  addEventListener('fs:language', async () => { await loadWords(); chrome(); dk.setAttribute('aria-label', s('Main', 'Κύρια')); host.querySelector('.n-skip').textContent = t('Skip to content'); go({ keep: true }); });
  // Start loading the requested view on touch or keyboard focus. A preload never opens the camera.
  const prepareRoute = e => {
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a || navigator.connection?.saveData) return;
    const dest = ROUTES.find(([pattern]) => pattern.test(a.hash.slice(1).split('?')[0]))?.[1];
    if (dest !== route && AHEAD[dest]) globalThis.__fsAsk?.(AHEAD[dest]);
  };
  host.addEventListener('focusin', prepareRoute);
  host.addEventListener('pointerdown', prepareRoute, { passive: true });
  addEventListener('pointerdown', e => { unlockAudio(); const c = e.target.closest?.('a[href^="#/p/"]')?.getAttribute('href').match(/^#\/p\/(\d{8,14})$/)?.[1]; if (c) { page().catch(() => {}); lookup(c).catch(() => {}); } }, { passive: true, capture: true });
  addEventListener('keydown', e => { if (e.isTrusted && ['Enter', ' '].includes(e.key)) unlockAudio(); });
  addEventListener('click', e => { const k = EVENT[e.target.closest?.('[data-act]')?.dataset.act]; if (k) track('action', { kind: k }); }, { capture: true, passive: true });
  addEventListener('hashchange', () => { const n = history.state?.fs; if (stay) { stay = false; if (n === here) return; }
    if (n < here && document.body.classList.contains('has-sheet')) { closeSheet(); stay = true; history.forward(); return; }   // Back on a phone closes the open sheet first, as in every app
    go(); }); addEventListener('offline', () => toast(s('You are offline. Your list and foods you opened still work.', 'Χωρίς σύνδεση. Η λίστα και όσα άνοιξες λειτουργούν.'))); addEventListener('online', () => toast(s('Back online', 'Υπάρχει ξανά σύνδεση')));
  chrome(); go();
}

/* a new release takes over by itself, but never in the middle of a scan or while somebody types */
function updates() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname)) || document.documentElement.dataset.dev) return;
  const sw = navigator.serviceWorker; let handled = false;
  const ask = w => new Promise(r => { if (!w) return r(null); const c = new MessageChannel(), n = setTimeout(() => r(null), 1500); c.port1.onmessage = e => { clearTimeout(n); r(e.data?.build || null); }; try { w.postMessage({ type: 'GET_BUILD' }, [c.port2]); } catch { r(null); } });
  sw.addEventListener('controllerchange', async () => { if (handled) return; const b = await ask(sw.controller); if (!b || b === BUILD) return; handled = true; const busy = /^\/(?:scan|s)(?:[/?]|$)/.test(where() || '') || document.activeElement?.matches?.('input,textarea,select') || document.body.classList.contains('has-sheet'); if (document.visibilityState === 'hidden' || !busy) return location.reload(); toast(s('A new version is ready', 'Υπάρχει νέα έκδοση'), { ms: 60000, action: { label: s('Load it', 'Φόρτωσέ την'), run: () => location.reload() } }); });
  let done = false; const go = async () => { if (done) return; done = true; try { const r = await sw.register(`/sw.js?v=79.0.0`, { updateViaCache: 'none' }); let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 6e5) { last = Date.now(); r.update().catch(() => {}); } }); } catch {} };
  if (document.readyState === 'complete') go(); else { addEventListener('load', go, { once: true }); setTimeout(go, Math.max(0, 4000 - performance.now())); }
}
/* While the language file is on its way, the code of the screen in the address and the record of its product are asked for too, not one after the other.
 * lookup() is the same shared read the product page does: it joins this one, so nothing is asked twice. */
const AHEAD = { scan: 'fs-scan.js', product: 'fs-product.js', demo: 'fs-product.js', fresh: 'fs-product.js', search: 'fs-search.js', day: 'fs-day.js', list: 'fs-list.js', best: 'fs-best.js', me: 'fs-me.js' };
function ahead() { const w = where(); if (w === null) return; const [p, q = ''] = w.split('?'), r = ROUTES.find(x => x[0].test(p)), full = new URLSearchParams(q).get('full') === '1'; if (!r || full) return; if (AHEAD[r[1]]) globalThis.__fsAsk?.(AHEAD[r[1]]); if (r[1] === 'product' && !/demo=1/.test(q)) lookup(p.match(r[0])[1]).catch(() => {}); }
if (typeof document !== 'undefined') { migrate(); try { ahead(); } catch {} setLang(pickLang(settings().language)).then(loadWords).finally(() => run(document.getElementById('app'))); updates(); }
