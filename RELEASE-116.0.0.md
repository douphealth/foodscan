# FoodScan 116.0.0: more real prices, and the first answer no longer waits

## What was wrong

- The price observatory of the ministry (posokanei.gov.gr) gives the prices of 10 chains for about 10,200 products every day, but prints no barcodes. Only 1,452 of them were tied to a barcode, so most of its prices could never be shown.
- A product without a stored price waited for the web search, 3 to 4 seconds, before the screen said anything. The product screen also asked for the price only after the "better choice" search.
- "Is this your product?" offered products without their price, and not always the nearest ones.

## What changed for shoppers

- **Prices by name.** The daily job, and the server at scan time for a barcode it has never seen, compares the names: same brand, same pack size, every telling word agrees and no other product fits (now with expanded Greek/manufacturer brand aliases and web-shard pack-size enrichment). Then that product's own dated chain prices are shown, with its name beside them and a button "Not this product". No price is estimated.
- **Instant search across all ~10,096 Greek observatory products by name (`GET /api/prices/search`).** On `/prices/`, shoppers can now type either a barcode OR a product name (e.g. `Barilla 500g`, `ελαιολαδο`) and immediately see daily dated prices across all 10 Greek chains, backed by a compact inverted word index in `b-index.json` (83 KB, <= 6 shard reads). When an unlinked barcode has no price, `/prices/` automatically suggests matching observatory products by name.
- **Zero-credit direct HTML structured-data price reader & hybrid Webclaw engine.** Both the worker and `webclaw-prefill.mjs` now read Schema.org JSON-LD (`Product`/`@graph`/`Offer`/`AggregateOffer`), Microdata, OpenGraph, and cleaned HTML text directly on local shop pages first (0 Webclaw credits; live-verified 9/12 distinct Greek e-shops in 169–929 ms). Prefilled `gr-web-v93` prices are live-confirmed at scan time for 0 credits (upgrading from "last seen" to current and caching in D1 for 24 h), and new Webclaw discoveries spend 1 search credit instead of 3–4 whenever direct HTML succeeds.
- **Faster worldwide & list prices.** `/api/prices/peek` now queries D1 cached web prices and licensed feeds in a single batched SQL read (working across Search, List, and Swaps worldwide). `quick=1` caps Open Prices live delta timeout to 650 ms when the signed snapshot is < 48 h old. Open Prices `ONLINE` locations with unambiguous ccTLDs are now preserved and ranked in their country.
- **International official & mandated feeds (zero-credit).** Live statutory GVH Árfigyelő API (`arfigyelo.gvh.hu`) for Hungary (`HU`, HUF, uniform vs range handling), plus a new daily signed builder (`price-refresh/tools/build-intl-prices.mjs`) for Croatia's mandated Konzum CSVs (`HR`, NN 132/2026 art. 5, EUR) and native-EUR Eurozone chains in the observatory feed (`CY`, `BE`, `PT`, `ES`, `BG`, `IT`, `FR`, `DE` — excluding converted non-EUR markets).
- **When it is only likely**, the screen asks: the product, its price, its chain and date, and the buttons "Yes, this one" and "No".
- **A refusal** is kept on the device, also for lists. Three independent refusals switch the link off for everyone (needs the D1 binding, as the confirmations do). A shop price of this very barcode that is far away refuses it at once.
- **The price is asked together with the food.** The screen says "Looking for the price" until the answer is there. The quick answer no longer waits for the web search; its result joins when it arrives.
- The price page: the cut green square above an open product is gone, and the small differences under the prices are readable.

## Measured

Accuracy, by hiding the links that were already known and finding them again (the rules were tuned on the same links, so expect a little less on new ones):

| | Gold leave-one-out |
|---|---|
| shown without asking (`sure`) | 877 of 889 (98.65 %) |
| asked as "likely" | 269 of 296 (90.88 %) |

Greek name-index coverage (`assets/gr-link-v116/`, 193 files, 3.9 MB, `b-index.json` 83 KB with 1,933 searchable word stems, data of 1 January 2027): **503** sure barcode links (up from 486 in initial 116 and 0 in 115), **1,023** likely matches, and **1,559** candidate prompts (**3,085** barcodes matched in total), plus all **10,096** observatory products directly searchable by name on `/prices/`.

Direct HTML structured-data check (live benchmark on 12 distinct Greek e-shops from `prices-data/web/`): **9/12** resolved in 169–929 ms for **0 Webclaw credits**, catching live price drops and out-of-stock pages automatically.

Time to the first answer, real worker on a laptop, web search slowed to 3.2 s and shop pages to 0.9 s:

| | before | now |
|---|---|---|
| 32 foods across the catalogue | 3.3 s (median), 4.2 s (9 of 10) | 0.34 s, 1.2 s |
| 24 foods with a name link | 3.3 s, 4.2 s | 0.08 s, 0.33 s |
| `/api/prices/search` name search | unavailable | ~40–80 ms |
| Hungary (`HU`) live GVH Árfigyelő | unavailable without D1 ingest | ~120–780 ms live |

## What still has no price

Of 12,601 foods in the Greek catalogue 4,502 are of a brand the observatory does not follow, 1,204 are another size, 568 have no name in Open Food Facts and about 3,160 are another product of the same brand. Those can only come from the web search (limited by its monthly credits) or from shops that give their price file in writing.

The observatory refuses the addresses of GitHub's servers. Its prices are as fresh as the last run of `node price-refresh/refresh/scripts/posokanei-push-raw.mjs` from a Greek connection.

## Files

`price-refresh/refresh/src/namelink.mjs` is the one linker; `tools/namelink-worker.mjs` copies it into the worker. `assets/gr-link-v116/` holds the bundled copy of its files (193, 4.7 MB; a scan reads one small file, at most five for an unknown barcode). The daily job writes the signed copy, which wins when it is newer. The bundled observatory files are of 1 January 2027.

## Verification

```sh
node tools/namelink-worker.mjs --check
node build.mjs --check
node tools/bundle.mjs --check
node tools/qa-parts.mjs all 5
node --test price-refresh/refresh/test/namelink.test.mjs
```

After the release: `node price-refresh/tools/verify-deploy.mjs`.

## Way back

Live before this release: commit `4439960` on `main` (115.0.0). `git revert` of the 116.0.0 commit restores it. There is no storage migration. The bundle folder of 115, `assets/b-298dd2a76d`, stays, so a tab that is still open keeps working. The one of 114 was removed.
