/* FoodScan service worker. Offline shell + fast repeat visits. Product data is never cached here: the app keeps
 * its own validated saved copies, and the server caches API answers.
 *
 * Updates (75/116): a new version installs in the background and activates (skipWaiting + clients.claim) ONLY after
 * every critical shell and bundle file ('/' + core.js, CSS, screens, chunks, primary language) has cached cleanly.
 * If any critical file fails, install aborts, rolls back any partial new cache, and leaves the old version working
 * offline. Auxiliary pages (/how/, /demo/, /challenge/, /prices/) and images are best-effort and never block updates.
 * (78: superseded price-file generations were removed; a page left open on an old release reloads into 78 on its next visit.)
 *
 * (82, 3 Nov: price-row layout fix in prices/native-v80.css; this comment changes the file so phones with this worker installed re-fetch the shell)
 * (93.0, 11 Nov: web-shop prices found ahead of any scan (assets/gr-web-v93/, worker); this line renames the cache.)
 * (95.0, 13 Nov: auto-initialized scan_daily D1 schema, un-truncated outcome totals, fast local list peeks, webPending & label-grade outcome guard; this line renames the cache.)
 * (97.1, 19 Nov: Nutri-Score 2023 tables — plain waters A, sweetened "waters" never A, poultry not red meat; this line renames the cache.)
 * (94.0, 13 Nov: undated web prices dropped, scan-outcome counts, Athens date fix; this line renames the cache.)
 * (92.0, 11 Nov: worker only (webclaw web price search); this line renames the cache.)
 * (91.0, 11 Nov: shared shopper confirmations: prices/native-v83.js, price-client-v83.mjs, price-core-v83.mjs, native-v83.css changed.)
 * (90.0, 8 Nov: prices/list-prices-v90.js is new (prices in lists and swap rows, from /api/prices/peek); swaps-v88.css changed.)
 * (89.0, 6 Nov: prices/fill-v89.js is new (estimates in lists, Open Food Facts photos); grade-ui-v85.mjs, similar-v86.mjs, reader-v85.css changed (borrowed values with range).)
 * (88.0, 5 Nov: the Prices page in the app's design system (prices/prices-app-v88.css, dock), healthier swaps on the product page (prices/swaps-ui-v88.js, swaps-v88.mjs, swaps-v88.css).)
 * (87.2, 5 Nov: prices/similar-v86.mjs, grade-ui-v85.mjs and reader-v85.js changed: maker code, product family and Greek/Greeklish spellings find similar products.)
 * (87.1, 5 Nov: prices/reader-v85.js and prices/grade-ui-v85.mjs changed: one missing number is borrowed from similar products.)
 * (87.0, 5 Nov: Open Prices daily snapshot + live delta in the worker; no shell file changed, this line renames the cache.)
 * (86.0, 5 Nov: grades estimated from similar products (prices/similar-v86.mjs, assets/peers-off-csv-2026-12-08.json) and the "not rated" card for salt, spices, alcohol, supplements and baby food.)
 * (85.0, 5 Nov: "Read the label": prices/reader-v85.js, label-reader-v85.mjs, label-ocr-v85.mjs and assets/domain-v119.mjs are new.)
 * (84.0, 5 Nov: Nutri-Score 2023 protein rule corrected (assets/*-v8400.*); web price search; the price modules changed in place, which this release name picks up.)
 * (83.2, 4 Nov: one market on every page; "Check live prices online" is the plain barcode search.)
 * (83.1, 4 Nov: product records that the saved catalogue cannot grade are read live first (assets/*-v8400.js).)
 * (83, 4 Nov: worldwide prices. The price modules are now prices/*-v83.*; a phone on 82 reloads into 83 on its next visit.)
 *
 * Pages are fetched with a per-minute query added (?_fs=…). A CDN rule that caches HTML for hours (the live zone had one,
 * serving week-old pages) cannot then hold a controlled phone on an old release: the page comes from the origin. */
/* (109.0, 23 Dec: new screens (assets/fs-*-v114), older report kept at ?full=1; this line renames the cache.) (101.0, 25 Nov: FoodScan 101 (accuracy, signed data, international sources, fr/de/es/it); this line renames the cache.) (100.1, 24 Nov: the Home hub is one centred column, and its last-7-days card appears only from two days with an amount; this line renames the cache.) (99.0, 23 Nov: the daily check-in logs an amount and shows the day against the WHO limits; this line renames the cache.) (98.1, 23 Nov: the daily check-in (daily-v98.js, daily-v98-core.mjs, daily-v98.css) renders only when something changed; the 7-food shelf uses the current grade engine; this line renames the cache.) */
// 111.1: the new first screen is there for people who came back too; this line renames the cache.
// 108.8: one release name for the pages, this cache, the worker and prices/native-v83.js (BUILD must equal CACHE).
const CACHE = 'foodscan-116.0.0';
const PRECACHE = ['/', '/market-hint-v71.js', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/assets/market-v1/mark.svg', '/assets/commissioner-v1/commissioner-latin.woff2', '/assets/commissioner-v1/commissioner-greek.woff2', '/assets/b-726ba70f9e/c-ISRVAJZF.js', '/assets/b-726ba70f9e/c-LYCCVYCW.js', '/assets/b-726ba70f9e/c-NPS6FHBL.js', '/assets/b-726ba70f9e/c-R7ACXYUT.js', '/assets/b-726ba70f9e/c-SDLQRDKO.js', '/assets/b-726ba70f9e/c-UOTMCRKP.js', '/assets/b-726ba70f9e/core.js', '/assets/b-726ba70f9e/fs-day.js', '/assets/b-726ba70f9e/fs-list.js', '/assets/b-726ba70f9e/fs-me.js', '/assets/b-726ba70f9e/fs-product.js', '/assets/b-726ba70f9e/fs-scan.js', '/assets/b-726ba70f9e/fs-search.js', '/assets/b-726ba70f9e/fs-v119.css'];
// 111: the sentences of one language are a file of their own (l-: the screens, r-: the older pages). Kept for offline: Greek and the phone's own languages;
// another language is kept as soon as somebody chooses it (every /assets/ file is, on first use). tools/bundle.mjs writes the folder name.
const WORDS_AT = '/assets/b-726ba70f9e/';
const BUILD_TAG = (WORDS_AT.match(/\/(b-[0-9a-f]+)\//) || [])[1] || '';
// 116.1: distinct cache ID per bundle build so installing a new build never mutates the previous working offline cache in place.
const CACHE_KEY = BUILD_TAG ? `${CACHE}-${BUILD_TAG}` : CACHE;
// Precache only the browser's own UI language bundle (if non-English); older-page r-*.js and other languages cache on demand.
const words = () => { const own = (self.navigator?.languages || []).map(l => String(l).slice(0, 2).toLowerCase()).filter(l => ['el', 'fr', 'de', 'es', 'it'].includes(l)); return WORDS_AT ? [...new Set(own)].map(l => `${WORDS_AT}l-${l}.js`) : []; };
const DOCS = ['/', '/demo/', '/how/', '/challenge/', '/prices/'];
const fresh = url => { const u = new URL(url, location.origin); u.searchParams.set('_fs', String(Math.floor(Date.now() / 60000))); return u.href; };

// 108.4: 'reload' skipped the HTTP cache, so a first visit downloaded every file twice (the page's copy, then the worker's: about 800 KiB more
// on a phone). /assets/ files are immutable (_headers: a year, never changed under the same name), so the copy the page just loaded is
// reused; other files are revalidated (a 304 when unchanged), so the worker still stores exactly the current version.
const IMMUTABLE = /^\/assets\//;
// 116.1: atomic offline install. Only startup + offline-reading files ('/' + /market-hint-v71.js + active core bundle screens/chunks/user language)
// are required before activation; icons, fonts and auxiliary pages (/how/, /demo/, /challenge/, /prices/) are best-effort and never block an update.
const isCriticalAsset = path => path === '/market-hint-v71.js' || (Boolean(WORDS_AT) && path.startsWith(WORDS_AT) && !path.startsWith(WORDS_AT + 'r-'));
self.addEventListener('install', event => {
  // Three downloads at a time, each retried once: critical bundle assets first, then '/', then optional files.
  // If any critical file fails, install aborts without skipWaiting() and rolls back a newly created cache so the previous offline release stays intact.
  event.waitUntil((async () => {
    const existed = (await caches.keys()).includes(CACHE_KEY);
    const cache = await caches.open(CACHE_KEY), ALL = [...PRECACHE, ...words()];
    const critAssets = ALL.filter(isCriticalAsset);
    // Prioritize core.js and main stylesheet first so a broken network fails fast.
    critAssets.sort((a, b) => Number(b.endsWith('/core.js') || b.endsWith('.css')) - Number(a.endsWith('/core.js') || a.endsWith('.css')));
    const optional = ALL.filter(p => p !== '/' && !isCriticalAsset(p));
    const fetchOne = async path => {
      const doc = DOCS.includes(path);
      const get = () => fetch(doc ? fresh(path) : path, { cache: doc ? 'no-store' : IMMUTABLE.test(path) ? 'default' : 'no-cache', priority: 'low' });
      let res;
      try { res = await get(); if (!res.ok) throw new Error(String(res.status)); } catch { res = await get(); }
      if (!res.ok) throw new Error(String(res.status));
      await cache.put(path, res);
    };
    const runPool = async (items, required) => {
      let next = 0, failed = null;
      const worker = async () => {
        while (next < items.length && !(required && failed)) {
          const path = items[next++];
          try { await fetchOne(path); } catch (e) { if (required && !failed) failed = path + ': ' + (e?.message || 'fetch_failed'); }
        }
      };
      // 108.6: three at a time and low priority, so a first visit's own price and better-choice data are not slowed by the offline copy.
      await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
      if (failed) throw new Error('critical precache failed: ' + failed);
    };
    try {
      // Phase 1: all critical startup & offline-reading assets (core.js, CSS, screens, chunks, user language, market-hint)
      await runPool(critAssets, true);
      // Phase 2: main app entry document '/' only after every critical asset succeeded
      if (ALL.includes('/')) await runPool(['/'], true);
    } catch (err) {
      if (!existed) await caches.delete(CACHE_KEY).catch(() => {});
      throw err;
    }
    // Phase 3: icons, fonts and any auxiliary pages (best-effort; never blocks activation)
    await runPool(optional, false);
    await self.skipWaiting();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'GET_BUILD') event.ports?.[0]?.postMessage({ build: CACHE, cacheKey: CACHE_KEY });
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Defense-in-depth: never wipe older working offline caches unless this build's cache actually holds '/' and core.js.
    const c = await caches.open(CACHE_KEY);
    const hasCore = typeof c?.match === 'function' ? Boolean((await c.match('/')) && (!WORDS_AT || await c.match(`${WORDS_AT}core.js`))) : true;
    if (hasCore) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('foodscan-') && !k.startsWith('foodscan-greece-') /* the catalogue the visitor chose to keep */ && k !== CACHE_KEY).map(k => caches.delete(k)));
    }
    await self.clients.claim();
  })());
});
/** Where an offline navigation lands: the same page if it was opened before, else its section, else the app. */
const offlinePage = async url => (await caches.match(url.pathname)) || (await caches.match(url.pathname.startsWith('/demo') ? '/demo/' : url.pathname.startsWith('/how') ? '/how/' : url.pathname.startsWith('/challenge') ? '/challenge/' : url.pathname.startsWith('/prices') ? '/prices/' : '/'));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/prices/service/') || url.pathname.startsWith('/products/') || url.pathname.startsWith('/scorecards/') || url.pathname.startsWith('/battles/') || url.pathname.startsWith('/battle-cards/') || url.pathname.startsWith('/sitemap-catalog') || request.headers.has('Range')) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // 111: a page this phone already keeps is shown after 1.5 s of waiting (3.5 s before), any other after 3.5 s as before. An answer that comes later still
        // renews the kept page. The kept page and the kept files belong to one release; a new release arrives through sw.js, not through this page.
        const mine = caches.match(url.pathname), net = fetch(fresh(request.url), { cache: 'no-store', credentials: 'same-origin', redirect: 'manual' });
        const timeout = new Promise((_, reject) => { setTimeout(async () => { if (await mine) reject(new Error('slow')); }, 1500); setTimeout(() => reject(new Error('slow')), 3500); });
        let answered = false; event.waitUntil(net.then(r => { if (!answered && r.ok) return caches.open(CACHE_KEY).then(c => c.put(url.pathname, r)); }).catch(() => {}));
        let res = await Promise.race([net, timeout]); answered = true;
        // A redirect (/demo -> /demo/) is left to the browser, with the address it asked for, not the cache-busting one.
        if (res.type === 'opaqueredirect') res = await Promise.race([fetch(request), timeout]);
        // Each page is kept under its own path: /how/ never stands in for the app (31.0 stored every page as "/").
        else if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE_KEY).then(c => c.put(url.pathname, copy)).catch(() => {})); }
        return res;
      } catch {
        return (await offlinePage(url)) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    // Content-hashed and immutable: cache first, populate on demand.
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(res => { if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE_KEY).then(c => c.put(request, copy)).catch(() => {})); } return res; })));
    return;
  }
  event.respondWith(caches.match(request).then(hit => { const refresh = fetch(request).then(res => { if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE_KEY).then(c => c.put(request, copy)).catch(() => {})); } return res; }).catch(() => hit); return hit || refresh; }));
});
