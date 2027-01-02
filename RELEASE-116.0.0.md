# FoodScan 116.0.0: more real prices, and the first answer no longer waits

## What was wrong

- The price observatory of the ministry (posokanei.gov.gr) gives the prices of 10 chains for about 10,200 products every day, but prints no barcodes. Only 1,452 of them were tied to a barcode, so most of its prices could never be shown.
- A product without a stored price waited for the web search, 3 to 4 seconds, before the screen said anything. The product screen also asked for the price only after the "better choice" search.
- "Is this your product?" offered products without their price, and not always the nearest ones.

## What changed for shoppers

- **Prices by name.** The daily job, and the server at scan time for a barcode it has never seen, compares the names: same brand, same pack size, every telling word agrees and no other product fits. Then that product's own dated chain prices are shown, with its name beside them and a button "Not this product". No price is estimated.
- **When it is only likely**, the screen asks: the product, its price, its chain and date, and the buttons "Yes, this one" and "No".
- **A refusal** is kept on the device, also for lists. Three independent refusals switch the link off for everyone (needs the D1 binding, as the confirmations do). A shop price of this very barcode that is far away refuses it at once.
- **The price is asked together with the food.** The screen says "Looking for the price" until the answer is there. The quick answer no longer waits for the web search; its result joins when it arrives.
- The price page: the cut green square above an open product is gone, and the small differences under the prices are readable.

## Measured

Accuracy, by hiding the links that were already known and finding them again (the rules were tuned on the same links, so expect a little less on new ones):

| | shop names | Open Food Facts names |
|---|---|---|
| shown without asking | 816 of 829 (98.4 %) | 161 of 163 (98.8 %) |
| asked as "likely" | 91.2 % | 86.7 % |

Coverage, half of the Greek catalogue (6,301 foods), data of 1 January 2027: a current price for 579 foods instead of 412 (9.2 % instead of 6.5 %). About 6 % more get a likely product with its price to confirm.

Time to the first answer, real worker on a laptop, web search slowed to 3.2 s and shop pages to 0.9 s:

| | before | now |
|---|---|---|
| 32 foods across the catalogue | 3.3 s (median), 4.2 s (9 of 10) | 0.34 s, 1.2 s |
| 24 foods with a name link | 3.3 s, 4.2 s | 0.08 s, 0.33 s |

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
