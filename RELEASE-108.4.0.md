# FoodScan 108.4.0

A speed audit of the live 108.3.0 on 11 December 2026. No grade, price, ranking or wording changed: every change gives the same answer
faster, or downloads less.

## How it was measured

- **Server answers (live):** uncached product reads 250–400 ms (Open Food Facts read directly from a PC: 190–280 ms); first price answer
  0.35–0.5 s, about 1 s with Bazaar. Data files are cached at the edge and in the browser for a year. Nothing here needed changing.
- **The page (lab):** headless Chrome as a mid-range phone on slow 4G (150 ms latency, 1.6 Mbps down, CPU slowed 4x), throttling the page
  **and its service worker**. A cold visit uses a fresh profile; a warm visit repeats it. Product page `/p/5201193100019`. Both versions
  ran from their release zips in Cloudflare's local runtime, so only the code differs. Script: `tools/mobile-lab.mjs`.

The browser pane in the desktop app was hidden during this audit, so no timing comes from it.

## 1. A first visit downloaded the app twice

The service worker installs on the first visit and stores the app for offline use. Its comment said files the page had already loaded
"come from the HTTP cache", but it fetched them with `cache: 'reload'`, which skips the HTTP cache. A first visit therefore downloaded
about 800 KiB more, as much as the page itself, while the page was still fetching the product's catalogue part, swaps, photo and prices.
It also stored `og-challenge.png` (87 KiB), an image that only link previews use.

**Change:** `/assets/` files are immutable (a year, never changed under the same name, per `_headers`), so the worker now takes the copy
the page just loaded (`cache: 'default'`). Other files are revalidated (`no-cache`: a 304 when unchanged), and pages stay `no-store`, so
the worker still stores exactly the current version. The share image is no longer precached (it is still published for previews).

## 2. Ranking better choices repeated the same work thousands of times

A CPU profile of the product page put 1.6 s (at 4x CPU) in ranking better choices and 0.7 s in preparing the swaps data, both on the main
thread after the grade is shown:

- Every nutrient row of every candidate's grade explanation built a new `Intl.NumberFormat` (8,603 of them for 360 products).
- The same product names, ingredient words and category tags were folded and mapped again for every candidate and every swaps row.

**Change:** formatters are built once and reused; five pure functions remember their answers in bounded caches (cleared at 20,000
entries): the Nutri-Score text fold, the category-to-family mapping (each caller gets its own copy), the allergen text fold, and the
Greek/Greeklish word skeleton used by similar products and swaps.

**Same answers:** the old and new modules were run side by side over all 12,601 catalogue products (grades with and without estimates,
explanations, every export of the two changed chunks, folds, tokens, skeletons and the similar-products index), first call and cached
call: 1,449,374 comparisons, 0 differences.

Files: `sw.js`, `assets/domain-v110.mjs` (`amount`, `implausible`, `ns23Fold`), `assets/chunk-AHTU2MHF-v110.js` (formatters, `D`),
`assets/chunk-TTXUOT36-v110.js` (text fold), `prices/similar-v86.mjs` (`skeleton`). Because `/assets/` is cached for a year, the app moved
to a new asset generation (`-v109` → `-v110`).

## 3. Market detection asked the browser for its time zone on every check

`deviceZone()` built an `Intl.DateTimeFormat` each time it was asked, and the price card, swaps and lists ask many times per page (0.2 s of
a slowed cold start). The answer is now kept for a minute (a phone that changes time zone is still seen within a minute), and read again
at once if the `Intl` implementation changes. File: `prices/tz-country-v102.mjs`.

## Results (lab, product page)

Medians of three runs each, before and after alternating (slow 4G, CPU x4). Ranges are in brackets.

| | Before (108.3.0) | After (108.4.0) |
| --- | --- | --- |
| Cold visit: downloaded (page + service worker) | 1,581 KiB | **1,096 KiB** (-31 %) |
| Cold visit: main thread blocked | 3.48 s [3.30–3.54] | **2.39 s** [2.22–2.39] |
| Cold visit: better choices shown | 10.8 s [10.4–11.0] | **9.7 s** [9.3–10.2] |
| Cold visit: grade shown | 5.47 s [5.36–5.88] | 5.53 s [5.19–5.95] |
| Cold visit: price shown | 6.72 s [6.70–7.28] | 7.11 s [6.51–7.41] |
| Warm visit: main thread blocked | 1.59 s [1.43–1.76] | **0.88 s** [0.86–0.93] |
| Warm visit: better choices shown | 3.58 s [3.43–3.67] | **2.74 s** [2.72–3.01] |
| Warm visit: page load event | 2.67 s | **2.06 s** |
| Warm visit: grade shown | 0.89 s | 0.96 s [0.89–1.13] |

The grade and the first price did not get faster: on a cold visit they wait for the catalogue files and the live record over the network,
and the differences above are within run-to-run noise. Less main-thread blocking means taps answer sooner while better choices load.

## Measured and left alone

- Server-side reads, price answers and data files (above).
- The module graph: 39 files; 33 are requested straight from the HTML. The other 6 (85 KiB, swaps and the daily panel) wait up to 3
  levels; small next to the items above.

## Checks

- Tests: 322 pass (316 before). New: `qa/release1084.test.mjs` (6 tests). On `9c9afae`, 5 fail (service worker `reload`, share image
  precached, 8,603 formatters, 1,298 repeated normalisations, 200 time-zone formatters for 200 checks) and the `_headers` guard passes.
- `node build.mjs --check` passes; the extracted zip passes `verify-deploy.mjs` in Cloudflare's local runtime.
- Not measured: a real phone; the live site after deploy.
- Rollback: revert the merge commit. Nothing is stored server-side.
