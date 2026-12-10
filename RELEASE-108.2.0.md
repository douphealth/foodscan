# FoodScan 108.2.0

An audit of the web-shop price verifier (`src/worker/webprices.js`) against `main` at `09792bb` (108.1.0). It is the code that accepts a shop's
web page as evidence of a price, either read by plain code (webclaw search, and the daily prefill) or read by a model (Firecrawl + Claude) and
then checked by plain code. Four reported weaknesses were reproduced. Each one now has a regression test that fails on `09792bb` and passes here.

## Confirmed defects and fixes

| # | Defect on 09792bb (reproduced) | Fix |
| --- | --- | --- |
| 1 | **Identity** (`fsWebIdentityMatches`): only Latin words of 4+ letters were compared. A Greek-only name produced no words, so a brand alone matched ("Γιαούρτι στραγγιστό" matched "ΦΑΓΕ Total γάλα"). One shared word was enough ("Barilla Spaghetti" matched "Barilla Penne Rigate"). A Greek brand never matched its Latin spelling ("Δέλτα" vs "DELTA": refused). Only five English variant words were checked. | Unicode folding (accents, final sigma) and a controlled Greek-to-Latin transliteration, used only to compare. Most of the name's own words must be in the title (all of them for one or two words); a name with no words beyond the brand gives no match. Percentages and product numbers ("Nº6") must be equal. 25 variant groups (sugar-free, lactose-free, decaf, organic, wholegrain, flavours …) in Greek and five shop languages must agree both ways. |
| 2 | **Price provenance** (`fsWebPriceOnPage`): the number only had to appear somewhere on the page. A delivery charge, a per-kg price, an old price, a bottle deposit or a related product's price passed. | `fsWebPriceEvidence`: the price must be printed as a selling price in the product's own part of the page (`fsWebProductBlock`: around its title or barcode, never under a "related products" heading). Per-unit, old/recommended, delivery, threshold and deposit amounts are refused. The pack and the barcode are also read there now. |
| 3 | **Stock** (`fsWebVerifyOffers`): a page that said nothing about stock was reported as `inStock: true`, and the price card showed it as available. A model's own "in stock" was trusted. | Three states read from the page: `out_of_stock` (dropped, as before), `in_stock` (the page says so), `unknown`. The card's `available` is `true` only for `in_stock` and `null` for `unknown`. New field `availability`. |
| 4 | **Page reader** (`fsWebFromPage`, webclaw): a barcode found only under "related products" gave the page's own product (another item) that barcode's match. A delivery charge next to the price made the page "ambiguous" (no price). Stock was assumed. | Nothing after a "related products" heading counts (`barcode_only_in_related`); delivery/old/deposit amounts never compete with the price; stock is left to the verifier. |

Also found and fixed while reproducing #1. **Pack sizes** (`fsWebPackKey`) removed every space before reading the size, so "Spaghetti n.5 500g" was read as 5,500 g. A pack count printed apart from the size ("330ml 6 τεμ.", "4+2") was ignored, so a six-pack matched one can. Greek units (λίτρο, λτ, μλ) were not read.

## Ranking (unchanged on purpose)

A web price whose page says nothing about stock still ranks. That is the rule the shops' own product pages already follow
(`rankingEligible: available !== false`). It is now shown as "not known" rather than "available". Cached web answers from before this release
(at most 3 days old) are still read, but their stock claim is dropped to "not known". No grade, other price source or ranking rule changed.

## Disproven or already in place

- **Barcode check digits:** GTIN-8/12/13/14 check digits are already validated (`fsPriceValidBarcode`, `src/worker/prices.js`).
- **Price caching and request deduplication:** these already exist. Web answers are cached in D1 (3 or 7 days with webclaw), an identical lookup in progress is joined (`fsWebInflight`), and daily spend is capped atomically in D1 (`fsWebSpend`).

## Not done in this release (and why)

- **500-product benchmark:** ground truth needs packaging and timestamped shop evidence for each product. None was collected, and none was
  invented. Barcode 5201193100019 (Melissa Spaghetti Nº6) was not independently verified from packaging. It is used in the tests only as the
  case of the brand "Μέλισσα" not being read as "honey".
- **Other retailers** (Sklavenitis, AB, My market, Masoutis, Market In): their access, permissions and terms were not assessed.
- **Field-level confidence scores, source calibration, Nutri-Score methodology review:** not part of this change.
- **Coverage effect:** the stricter identity check can only remove matches on the model path (Firecrawl + Claude), and only where a page has no
  barcode. Which provider runs on the live site is not visible from outside, so the effect on live coverage was not measured.

## Checks

- `qa/webprices109.test.mjs`: 11 tests. All 11 fail on `09792bb` for the defect they target, and all 11 pass here.
- The existing web tests (`qa/webprices.test.mjs`, `qa/webclaw.test.mjs`, `qa/webprefill.test.mjs`) pass unchanged.
- Rollback: revert the merge commit. No schema, data or asset-name change. Cached D1 rows written by 108.2.0 carry `evidenceVersion: 3`; 108.1.0
  ignores them (it reads only version 2) and looks those products up again, within the daily cap.
