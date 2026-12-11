# FoodScan 108.6.0

Base: 108.5.0 (`main` 8efbe22, live since 11 Dec 2026). Draft: measurements are added once the preview has been timed.

## Fixed (each with a regression test in `qa/release1086.test.mjs` that fails on 108.5.0)

1. **Open Food Facts limit when the shared database fails** (`src/worker/core.js`, `reserveRead`).
   108.3.0 keeps one shared limit for all worker instances in the price database. If that database could not be read, every
   instance fell back to its own budget (12 product reads a minute each), so many instances together could exceed Open Food
   Facts' 15 reads a minute per address. Now the read is refused, as the index path already did: the saved copy is served when
   there is one, otherwise a 429 sends the phone to Open Food Facts directly. After a failure the database is not asked again for
   30 s, so an outage adds no latency to each lookup. `/api/health` reports `requestBudgets.sharedGate`.
2. **`/products/<code>` answered 503 for as long as the public catalogue is off** (`src/worker/catalog-extension.js`), and 404
   for a barcode without an approved public page. Both now send a 302 to the working `/p/<code>` page. `/p/` names `/products/`
   as canonical only when an approved public page exists, so the two never point at each other.

## Speed

- The page shell's 18 module preloads and 8 module scripts are fetched at low priority (`fetchpriority="low"`). They cannot run
  before the six stylesheets that block first paint, and the server-written report (grade sentence, nutrition table, allergens)
  is readable from first paint.
- The offline copy downloads three files at a time at low priority (was six at normal priority).

## Not changed by this release, needs the owner

See the final report in the pull request.
