# FoodScan 108.0.0

An audit release. I timed the live 107.1.0 and found no speed bottleneck left worth a change; the real gaps were a 40-day-old product catalogue and a price health report that described a system that is not running. Both are fixed.

## What was measured on live 107.1.0 (9 Dec 2026, one desktop connection)

| Path | Time | Verdict |
| --- | --- | --- |
| Product record, search, swap index, price list (`peek`) | 20–170 ms warm, up to 0.96 s on a cold edge | Fine |
| Product page in the browser: grade / price | 0.28 s / 0.42 s | Fine |
| A price with a Bazaar listing, uncached (`quick=1`) | 0.73–1.04 s, always `live;desc="pending"` | Works as designed: Bazaar's page answers in about 0.75–1 s, just over the 0.7 s budget, so the other prices show first and the confirmed Bazaar price follows (it was €0.93 today, €0.91 on 24 Nov) |
| First visit | 59 requests, mostly 304 revalidations | Fine |

Not changed: the Bazaar budget (raising it would delay every first answer to save one quick follow-up request).

## 1. The Greek catalogue is rebuilt from the 8 Dec export

The catalogue that search, swaps, lists and similar-product estimates read was built from the Open Food Facts export of 30 Oct 2026. Product pages already read the live record, so they were current; everything else was 40 days behind. Open Food Facts' search for Greek products changed since then returned 2,316 records.

- **How:** the full export of 8 Dec 2026 (`en.openfoodfacts.org.products.csv.gz`, 1.56 GB, downloaded with your OK) through the same builder and filters as the original (`v62-src/tools/build-catalogue.mjs`). Before using it I rebuilt the 30 Oct records through that builder: every data file came out byte for byte identical.
- `v62-src/tools/verify-catalogue.mjs --previous`: every check passes (valid barcodes, all listed for Greece, 32 families, indexes agree with shards, 1.9 % quarantined against 2.0 % before).

| | 30 Oct | 8 Dec |
| --- | --- | --- |
| Products | 12,137 | **12,601** (12,126 kept, 475 new, 11 no longer listed) |
| With a published Nutri-Score | 4,176 | **4,537** |
| With the four numbers a grade needs | 7,172 | **7,468** |
| With a front photo | 8,757 | **9,167** |

Of the products in both: 256 gained a published grade, 67 changed letter (for example Milk Whole 3.5 % E → C, 7up A → B, Mini croissants D → E), 6 lost one, 83 gained full nutrition numbers, 80 gained a photo.

- **Indexes rebuilt from it:** swaps 4,793 → 5,067 rows, peers 7,076 → 7,380, estimates 6,374 → 6,439 products, search index 12,601 rows (photo 9,335, published grade 4,537). `tools/build-search-index.mjs` now builds every column from the catalogue with the app's own `skeleton()` fold (it used to copy the first four columns from the previous file, which cannot add new products); on the 30 Oct catalogue this reproduced all 12,137 rows exactly.
- **Photo index** (photos found on Open Food Facts for products whose record has none): carried over, 189 → 168 entries; the 21 dropped products now have their own front photo or left the catalogue. It was not re-asked (Open Food Facts throttles single reads to about 7 a minute today).
- **Printed reliability figures** are floors of what is measured, so four came down and two sample sizes went up:

  | Figure | Printed before | Measured on 8 Dec | Printed now |
  | --- | --- | --- | --- |
  | Swaps: all shown in the same aisle | 89 % | 88.5 % | 88 % |
  | Swaps without a category: same aisle | 69 % | 67.7 % | 67 % |
  | Swaps without a category: same shelf | 55 % | 54.4 % | 54 % |
  | Similar products by maker: "most likely" letter | 56 % | 55.4 % | 55 % |
  | Swap sample | 3,037 | 3,351 | 3,351 |
  | Grade-estimate sample | 4,042 | 4,395 | 4,395 |

  Every other printed figure is still at or below its measurement.
- **New names:** catalogue `assets/greece-r20261208/`, revision `off-csv-2026-12-08`; derived files `*-off-csv-2026-12-08.json`; the year-cached asset generation `-v106` → `-v108` (50 files). The old catalogue and derived files are not shipped. A tab left open on 107.1.0 needs one reload.

## 2. The price health report says where prices really come from

`/api/prices/health` reported `mode: live`, status `starting` and "Live: prices are refreshed by the foodscan-price-ingest cron Worker and read from D1 on every request", with every source `awaiting_first_run`, forever. The prices database is bound for shared confirmations, but no ingest Worker has ever written to it; the prices come from the signed daily refresh (`prices-data`) or the bundled files.

Now, with no ingest run ever recorded, the report stays on the dated files: `database: bound_no_ingest`, each source `seed_current` or `seed_older` by its own date, and a note naming the signed daily refresh and its build time (or, without it, the bundled files). Once an ingest run exists, the live report is used exactly as before.

## Found and left alone

- **Two console errors on every live page** come from scripts Cloudflare injects at the zone (bot-detection JavaScript and the Web Analytics beacon), which the site's own Content-Security-Policy blocks. Web Analytics therefore records nothing. Fix in the Cloudflare dashboard (turn those off, or decide to allow them); loosening the policy for an injected inline script would need `unsafe-inline`, so I did not.
- An inline-style CSP error on product pages exists on live 107.1.0 as well; not from this release.
- New Greek products that appeared after 8 Dec, and products whose records change later, wait for the next catalogue rebuild. Product pages always read the live record.

## Checks

- Full suite: 295 of 295 pass (289 in 107.1.0, plus 6 new in `qa/release108.test.mjs`). New `qa/release108.test.mjs` (6): health without ingest runs, with one, without the database; catalogue revision, date, counts and shard hashes; two products whose letter changed at the source; no file points at the old names.
- Updated pins: catalogue counts in `qa/photos106.test.mjs`; escaped generation pins in three tests.
- Cloudflare's local runtime on the repo: product pages show the current letters (Milk Whole 3.5 % C, Mini croissants E with 8 swaps), "γιαούρτι" search gives 20 rows all with photos, grades and prices, and the health report reads `seed_only` with each source's date. The browser pane refuses to register any service worker on `http://localhost`, so offline behaviour was not exercised; the precache list has no missing file.
- Not tried on a real phone or on real Cloudflare.
