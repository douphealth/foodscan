/* FoodScan service worker. Offline shell + fast repeat visits. Product data is never cached here: the app keeps
 * its own validated saved copies, and the server caches API answers.
 *
 * Updates (75): a new version installs in the background and takes over at once (skipWaiting + clients.claim), so a
 * phone never stays on an old build. The page (prices/native-v83.js) reloads itself when idle, or shows a small refresh
 * bar while the shopper is scanning or typing. A file that fails to precache no longer blocks the update: it is fetched
 * from the network when first needed. (78: superseded price-file generations were removed; a page left open on an old release reloads into 78 on its next visit.)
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
const CACHE = 'foodscan-115.0.0';
const PRECACHE = ['/assets/packs/0016000170032.webp?v=1150', '/assets/packs/0038000214141.webp?v=1150', '/assets/packs/0041192102110.webp?v=1150', '/assets/packs/20159917.webp?v=1150', '/assets/packs/20621469.webp?v=1150', '/assets/packs/3159470000120.webp?v=1150', '/assets/packs/3168930010265.webp?v=1150', '/assets/packs/4056489296805.webp?v=1150', '/assets/packs/5010029226133.webp?v=1150', '/assets/packs/5053827101424.webp?v=1150', '/assets/packs/5059319030517.webp?v=1150', '/assets/packs/5201024865353.webp?v=1150', '/assets/packs/5201024865353-l.webp', '/assets/packs/5201049840168.webp?v=1150', '/assets/packs/5201049840168-l.webp', '/assets/packs/5900020043481.webp?v=1150', '/assets/packs/5900020043481-l.webp', '/assets/packs/7613287152183.webp?v=1150', '/assets/packs/7613287514325.webp?v=1150', '/assets/packs/8010265640202.webp?v=1150', '/assets/packs/8410188012092.webp?v=1150', '/assets/packs/try-3017620422003.webp?v=1150', '/assets/packs/try-5000157024671.webp?v=1150', '/assets/packs/try-5449000000439.webp?v=1150', '/assets/packs/try-8076800195057.webp', '/assets/commissioner-v1/commissioner-greek.woff2', '/assets/commissioner-v1/commissioner-latin.woff2', '/assets/market-v1/apple.webp', '/assets/market-v1/avocado.webp', '/assets/market-v1/banana.webp', '/assets/market-v1/bread.webp', '/assets/market-v1/carrot.webp', '/assets/market-v1/cereal.webp', '/assets/market-v1/cheese.webp', '/assets/market-v1/chicken.webp', '/assets/market-v1/egg.webp', '/assets/market-v1/lentils.webp', '/assets/market-v1/lettuce.webp', '/assets/market-v1/mark.svg', '/assets/market-v1/milk.webp', '/assets/market-v1/oats.webp', '/assets/market-v1/orange.webp', '/assets/market-v1/pasta.webp', '/assets/market-v1/seabass.webp', '/assets/market-v1/strawberry.webp', '/assets/market-v1/tomato.webp', '/assets/market-v1/walnuts.webp', '/assets/market-v1/yogurt.webp', '/assets/editorial-groceries-small-v1.webp', '/assets/editorial-groceries-wide-v1.webp', '/prices/', '/assets/greece-r20261208/index.json', '/', '/demo/', '/how/', '/challenge/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/assets/b-298dd2a76d/c-27ML23KO.js', '/assets/b-298dd2a76d/c-2G77EX63.js', '/assets/b-298dd2a76d/c-3ZQSNCAW.js', '/assets/b-298dd2a76d/c-5CSHFXTQ.js', '/assets/b-298dd2a76d/c-5UYK7R3E.js', '/assets/b-298dd2a76d/c-7ENVFLQI.js', '/assets/b-298dd2a76d/c-BTYYTWN2.js', '/assets/b-298dd2a76d/c-DSP2XE7Y.js', '/assets/b-298dd2a76d/c-EIIQXUEC.js', '/assets/b-298dd2a76d/c-FW3SJ7V3.js', '/assets/b-298dd2a76d/c-H2MAMHM6.js', '/assets/b-298dd2a76d/c-HIHOB3A5.js', '/assets/b-298dd2a76d/c-HRXNNXXN.js', '/assets/b-298dd2a76d/c-ISRVAJZF.js', '/assets/b-298dd2a76d/c-JGOUOJRL.js', '/assets/b-298dd2a76d/c-JYON7KOW.js', '/assets/b-298dd2a76d/c-KQ4DKE3F.js', '/assets/b-298dd2a76d/c-LVK73EIQ.js', '/assets/b-298dd2a76d/c-LYCCVYCW.js', '/assets/b-298dd2a76d/c-MF4C3NI7.js', '/assets/b-298dd2a76d/c-NPS6FHBL.js', '/assets/b-298dd2a76d/c-OSKJPUGX.js', '/assets/b-298dd2a76d/c-RNTVNA4V.js', '/assets/b-298dd2a76d/c-SX26BFXI.js', '/assets/b-298dd2a76d/c-UILS5AF3.js', '/assets/b-298dd2a76d/c-UOTMCRKP.js', '/assets/b-298dd2a76d/c-XKYLQCOP.js', '/assets/b-298dd2a76d/chunk-57E5ZLYU.js', '/assets/b-298dd2a76d/chunk-AMKGV521.js', '/assets/b-298dd2a76d/chunk-FKD7WWRO.js', '/assets/b-298dd2a76d/chunk-OR7WUKMJ.js', '/assets/b-298dd2a76d/chunk-QKBAEP6B.js', '/assets/b-298dd2a76d/core.js', '/assets/b-298dd2a76d/fill.js', '/assets/b-298dd2a76d/fs-best.js', '/assets/b-298dd2a76d/fs-codes-worker.js', '/assets/b-298dd2a76d/fs-confirm-v119.css', '/assets/b-298dd2a76d/fs-confirm.js', '/assets/b-298dd2a76d/fs-day.js', '/assets/b-298dd2a76d/fs-find-worker.js', '/assets/b-298dd2a76d/fs-find.js', '/assets/b-298dd2a76d/fs-foods.js', '/assets/b-298dd2a76d/fs-lab.js', '/assets/b-298dd2a76d/fs-list.js', '/assets/b-298dd2a76d/fs-me.js', '/assets/b-298dd2a76d/fs-photo.js', '/assets/b-298dd2a76d/fs-product.js', '/assets/b-298dd2a76d/fs-report.js', '/assets/b-298dd2a76d/fs-scan.js', '/assets/b-298dd2a76d/fs-search.js', '/assets/b-298dd2a76d/fs-spell.js', '/assets/b-298dd2a76d/fs-v119.css', '/assets/b-298dd2a76d/grade-ui.js', '/assets/b-298dd2a76d/label-ocr.js', '/assets/b-298dd2a76d/list-prices.js', '/assets/b-298dd2a76d/native.js', '/assets/b-298dd2a76d/price-client.js', '/assets/b-298dd2a76d/quick-grade.js', '/assets/b-298dd2a76d/reader.js', '/assets/b-298dd2a76d/search-rank.js', '/assets/b-298dd2a76d/similar.js', '/assets/b-298dd2a76d/swaps-ui.js', '/assets/b-298dd2a76d/swaps-work-v108.mjs', '/assets/b-298dd2a76d/swaps.js', '/market-hint-v71.js', '/daily-v98.css', '/prices/prices-base-v80.css', '/prices/native-v83.css', '/prices/prices-v83.css', '/prices/prices-v83.js', '/prices/must-v110.mjs', '/ui-v80.css', '/prices/prices-app-v88.css', '/foodscan-workbench-v1.css', '/foodscan-editorial-v1.css', '/prices/prices-v109.css', '/challenge/challenge.css?v=1124', '/challenge/challenge.js?v=1123', '/assets/pages-v1/lang.js', '/assets/app-V52SOTA1-v119.css', '/prices/reader-v85.css', '/prices/swaps-v88.css', '/prices/price-core-v83.mjs', '/prices/price-client-v83.mjs', '/prices/market-v83.mjs', '/prices/tz-country-v102.mjs', '/prices/add-price-v80.mjs', '/prices/ocr-parse-v80.mjs', '/fridge-core.mjs?v=75', '/challenge/challenge.js', '/challenge/challenge.css', '/fridge-core.mjs', '/public-catalog.css', '/public-catalog.js', '/battle-ui.js', '/assets/chunk-JOUXBJOG-v119.js', '/assets/chunk-TTXUOT36-v119.js', '/assets/profile-evidence-v119.mjs', '/assets/chunk-6K6QREZY-v119.js', '/assets/domain-v119.mjs', '/assets/chunk-BIWX2LG4-v119.js', '/assets/market-catalogue-v119.mjs', '/assets/chunk-2OB4V521-v119.js', '/assets/chunk-4O7IN74N-v119.js', '/assets/fs-ui-v119.js', '/assets/fs-core-v119.mjs', '/assets/fs-store-v119.mjs', '/assets/fs-art-v119.mjs', '/assets/comparison-guards-v119.mjs', '/assets/match-policy-v119.mjs', '/assets/fs-read-v119.mjs', '/assets/fs-must-v119.mjs', '/assets/fs-answer-v119.js', '/assets/fs-fast-v119.mjs', '/assets/fs-shelf-v119.mjs', '/assets/fs-facts-v119.mjs', '/prices/label-reader-v85.mjs'];
// 111: the sentences of one language are a file of their own (l-: the screens, r-: the older pages). Kept for offline: Greek and the phone's own languages;
// another language is kept as soon as somebody chooses it (every /assets/ file is, on first use). tools/bundle.mjs writes the folder name.
const WORDS_AT = '/assets/b-298dd2a76d/';
const words = () => { const own = (self.navigator?.languages || []).map(l => String(l).slice(0, 2).toLowerCase()).filter(l => ['fr', 'de', 'es', 'it'].includes(l)); return WORDS_AT ? [...new Set(['el', ...own])].flatMap(l => [`${WORDS_AT}l-${l}.js`, `${WORDS_AT}r-${l}.js`, `/assets/pages-v1/challenge-${l}.mjs`]) : []; };
const DOCS = ['/', '/demo/', '/how/', '/challenge/', '/prices/'];
const fresh = url => { const u = new URL(url, location.origin); u.searchParams.set('_fs', String(Math.floor(Date.now() / 60000))); return u.href; };

// 108.4: 'reload' skipped the HTTP cache, so a first visit downloaded every file twice (the page's copy, then the worker's: about 800 KiB more
// on a phone). /assets/ files are immutable (_headers: a year, never changed under the same name), so the copy the page just loaded is
// reused; other files are revalidated (a 304 when unchanged), so the worker still stores exactly the current version.
const IMMUTABLE = /^\/assets\//;
self.addEventListener('install', event => {
  // Six downloads at a time, each retried once (42.0): a phone on a weak signal no longer starts 40 requests at once and fails the install.
  // Hashed assets come from the HTTP cache when the page already loaded them: no second download. Pages always come fresh.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE), LIST = [...PRECACHE, ...words()];
    let next = 0, docFailed = false;
    const worker = async () => {
      while (next < LIST.length) {
        const path = LIST[next++], doc = DOCS.includes(path), get = () => fetch(doc ? fresh(path) : path, { cache: doc ? 'no-store' : IMMUTABLE.test(path) ? 'default' : 'no-cache', priority: 'low' });
        try { let res; try { res = await get(); if (!res.ok) throw new Error(String(res.status)); } catch { res = await get(); }
          if (res.ok) await cache.put(path, res); else throw new Error(String(res.status)); } catch { if (doc) docFailed = true; /* other files: fetched on first use */ }
      }
    };
    // 108.6: three at a time and low priority, so a first visit's own price and better-choice data are not slowed by the offline copy.
    await Promise.all(Array.from({ length: Math.min(3, LIST.length) }, worker));
    if (docFailed) throw new Error('precache pages failed'); // offline now: keep the current version and its offline copy
    await self.skipWaiting();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'GET_BUILD') event.ports?.[0]?.postMessage({ build: CACHE });
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('foodscan-') && !k.startsWith('foodscan-greece-') /* the catalogue the visitor chose to keep */ && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
        let answered = false; event.waitUntil(net.then(r => { if (!answered && r.ok) return caches.open(CACHE).then(c => c.put(url.pathname, r)); }).catch(() => {}));
        let res = await Promise.race([net, timeout]); answered = true;
        // A redirect (/demo -> /demo/) is left to the browser, with the address it asked for, not the cache-busting one.
        if (res.type === 'opaqueredirect') res = await Promise.race([fetch(request), timeout]);
        // Each page is kept under its own path: /how/ never stands in for the app (31.0 stored every page as "/").
        else if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then(c => c.put(url.pathname, copy)).catch(() => {})); }
        return res;
      } catch {
        return (await offlinePage(url)) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    // Content-hashed and immutable: cache first.
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(res => { if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then(c => c.put(request, copy)).catch(() => {})); } return res; })));
    return;
  }
  event.respondWith(caches.match(request).then(hit => { const refresh = fetch(request).then(res => { if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then(c => c.put(request, copy)).catch(() => {})); } return res; }).catch(() => hit); return hit || refresh; }));
});
