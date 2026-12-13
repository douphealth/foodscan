# FoodScan 108.6.0

Base: 108.5.0 (`main` 8efbe22, live since 11 Dec 2026). Tests: 351 of 351 (`node --test qa/*.test.mjs`), price linker 8 of 8, `node build.mjs --check` OK, deploy check passed on the extracted zip in `wrangler pages dev` and on the branch preview.

## Fixed (each with a regression test in `qa/release1086.test.mjs`; all 14 fail on 108.5.0, each on its own assertion)

1. **Open Food Facts limit when the shared database fails** (`src/worker/core.js`, `reserveRead`).
   108.3.0 keeps one shared limit for all worker instances in the price database. If that database could not be read, every
   instance fell back to its own budget (12 product reads a minute each), so many instances together could exceed Open Food
   Facts' 15 reads a minute per address. Now the read is refused, as the index path already did: the saved copy is served when
   there is one, otherwise a 429 sends the phone to Open Food Facts directly. After a failure the database is not asked again for
   30 s, so an outage adds no latency to each lookup. `/api/health` reports `requestBudgets.sharedGate`.
2. **`/products/<code>` answered 503 for as long as the public catalogue is off** (`src/worker/catalog-extension.js`), and 404
   for a barcode without an approved public page. Both now send a 302 to the working `/p/<code>` page. `/p/` names `/products/`
   as canonical only when an approved public page exists, so the two never point at each other.

3. **Web price search could spend with a zero or invalid budget** (`src/worker/webprices.js`, `fsWebSpend`). With
   `FS_WEB_DAILY_LIMIT=0` the first lookup of each day still inserted the day's row and was allowed; `""`, `abc` or `-1` did the
   same. Now 0 spends nothing, and a value that is not a whole number ≥ 0 counts as 0 (logged once).
4. **Duplicate paid searches** (`fsWebLookup`). The `deep=1` follow-up never joined a search already running and paid for a second
   one; two servers asked for the same product at once each paid too. Now the follow-up joins the running search, and a claim row in
   D1 (`foodscan_web_claims`, held at most 60 s) lets one server search while the others wait for its answer in the shared cache.
5. **Spend protection** (`fsWebRun`): after 3 provider failures within 5 minutes a server stops calling the provider for 10 minutes
   (each failed call had spent budget); one address may start at most 5 paid searches an hour per server (kept in memory only).
6. **HEAD answers** (`routes.js`, `prices.js`). HEAD on `/p/` and `/compare/` was a fixed 200 "noindex" for any valid barcode; on
   `/api/prices/*` a fixed 200 with no content type, even for unknown paths and bad barcodes. HEAD now gives the status and headers
   GET would (product pages run the same code without the body; the price API checks the path and barcode without upstream work).
7. **Unbounded reads** (`prices.js`, `webprices.js`). Fourteen upstream reads (Open Prices, observatory and shop pages, seed and
   shard files, signed remote data, Firecrawl, webclaw, Anthropic) read the whole body before checking its size, or never checked it.
   They now stop reading at a cap: twice the old character limit in bytes where there was one (the old check still applies, so
   nothing it accepted is refused); 5 MB for the uncapped Open Prices read, 8 MB for Firecrawl and webclaw, 2 MB for Anthropic.
   Four request bodies sent by visitors (price import, outcome, link review, confirm) were also read whole; they now stop at
   360 KB, 1.2 KB and 4 KB.
8. **Backups** (`tail.js`; off on live: needs `FOODSCAN_SYNC=1` and `FOOD_DB`). The 5-second gap and the 20,000-backup capacity were
   checked before writing, so two requests at once both passed; one conditional statement now decides both. Backups older than
   180 days were deleted only when the table was full; they are now deleted at most hourly per server, and on a read that finds one.
9. **Tables created at request time** (`core.js`, `prices.js`, `webprices.js`, `tail.js`). Every table now comes from
   `d1-schema/*.sql`; the live price database already has all of them except the new `foodscan_web_claims`, which matters only once
   web search is turned on (run `prices_db.sql` again first; without it no paid search starts). Tests build their databases from the
   same files (`fakeD1('prices_db.sql')`).

## Speed

- The page shell's 18 module preloads and 8 module scripts are fetched at low priority (`fetchpriority="low"`). They cannot run
  before the six stylesheets that block first paint, and the server-written report (grade sentence, nutrition table, allergens)
  is readable from first paint.
- The offline copy downloads three files at a time at low priority (was six at normal priority).

Measured with `tools/mobile-lab.mjs` (slow 4G, CPU x4), cold then warm visit of `/p/5201004023360`, three alternating rounds on two
Cloudflare previews with the same settings: 108.5.0's own deployment (`f62d28f0.food-scan-c6m.pages.dev`) and this branch.
Medians, with the three values:

| | 108.5.0 | 108.6.0 |
| --- | --- | --- |
| Cold: first paint (server-written report readable) | 3.44 s (3.38-3.70) | 2.97 s (2.84-3.73) |
| Cold: app grade card | 6.60 s (6.24-6.61) | 5.65 s (5.57-7.66) |
| Cold: first price | 8.86 s (8.09-9.75) | 8.02 s (7.93-8.77) |
| Cold: better choices | 14.4 s (11.9-15.5) | 14.1 s (11.5-15.0) |
| Cold: main thread blocked (TBT) | 7.0 s | 6.0 s |
| Warm: app grade card | 1.86 s | 1.74 s |
| Warm: first paint | 0.74 s | 0.90 s |

The ranges overlap; three runs each cannot rule out noise. The brief's targets (cold grade 2.5 s, price 4 s, better choices 4 s)
are **not met**. What still limits a cold visit: about 1.3 MB over a 1.6 Mbps link (page plus offline copy) and 6-9 s of
main-thread work, most of it laying out the product view (108.5.0 profile).

## Found, not fixable in the code (needs the owner)

1. **Every response on food-scan.gearuptofit.com carries `X-Robots-Tag: noindex`**, the home page and `/p/` pages included,
   while their HTML says `index, follow`. The header tells search engines not to index the site. The app never sends a bare
   `noindex` (it sends `noindex, follow` only on `*.pages.dev`, where the header is that), and gearuptofit.com itself does not
   carry it, so it is added in the gearuptofit.com zone after the app answers: check **Rules → Transform Rules → Modify Response
   Header**, Snippets and Workers Routes for `food-scan.gearuptofit.com`. Remove it only if the site is meant to be indexed now.
2. **`FOOD_DB` is not bound** (production has only `FOODSCAN_PRICES_DB`; preview has no bindings at all, so previews are not
   production-equivalent). Steps: `npx wrangler d1 create foodscan-food`, then
   `npx wrangler d1 execute foodscan-food --remote --file=d1-schema/food_db.sql`, then Pages → food-scan → Settings → Bindings →
   D1 `FOOD_DB` = foodscan-food, Preview first, Production after a preview check. No seeding is needed: it fills as products are read.
3. **`CONTACT_EMAIL`** (support and corrections) and **analytics** are not configured; Cloudflare's injected analytics script
   is blocked by the site's own Content-Security-Policy.
4. **Web price search** stays off until a provider key and a spending cap are chosen (paid service).
5. Still open from 108.3.0: 500-product evidence benchmark, real iOS/Android camera tests, load test, legal review.
