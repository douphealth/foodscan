# FoodScan 108.7.0

A speed audit of the live 108.6.0 on 18 December 2026. No grade, price, ranking or wording changed: every change gives the same answer
with less work on the page's main thread.

Base: 108.6.0 (`main` c4860b2, live since 13 Dec 2026). Tests: 357 of 357 (`node --test qa/*.test.mjs`; 6 new in `qa/release1087.test.mjs`;
4 of them fail on 108.6.0, each on its own assertion, and 2 are guards that pass on both), price linker 8 of 8, `node build.mjs --check`
OK, deploy check passed on the extracted zip in `wrangler pages dev`.

## 1. The "Healthier swaps" search blocked the page

`prices/swaps-ui-v88.js` fetched the swaps index (12,601 rows, 163 KiB), prepared it and searched it on the page's own thread, and only
after the product record had arrived: about 1.3 s of blocked page on a mid-range phone, during which taps and scrolling wait.

**Change:** the same module (`prices/swaps-v88.mjs`) now runs in a worker, `prices/swaps-work-v108.mjs`. The worker is started and told
to prepare the index as soon as the comparison area appears, before the page's first `await`, so it works while the page is still busy.
The search answer comes back by message; it is plain data and survives the copy between threads unchanged. Where workers are not
available, or the worker fails or returns an error, the page uses its own thread exactly as before. The worker only accepts addresses
under `/assets/`.

## 2. Ranking better choices recomputed the same answers per candidate

A CPU profile of the product page showed the ranking of better choices asking for the shopped product's **family** once per candidate,
re-running about 30 name patterns each time, and folding the same names and category tags again and again. While parsing catalogue
records it also threw and caught an exception for every missing image field (`new URL(undefined)`).

**Change:**

- `discoveryFamily()` (`assets/comparison-guards-v112.mjs`) and the family helper in `assets/chunk-AHTU2MHF-v112.js` remember their answer
  per record. A remembered answer is reused only while the record's name, categories and PNNS group, the classifier and the explicit
  choice are all the same values; any change recomputes it.
- The name folds in `assets/comparison-guards-v112.mjs` (`folded`) and `assets/match-policy-v112.mjs` (`fold`) remember their answers in
  bounded caches (cleared at 20,000 entries), as 108.4.0 did for the other folds.
- `safeImage()` (`assets/domain-v112.mjs`) returns `""` at once when a value cannot be an `https:` address, instead of throwing inside
  `new URL()`; for every other value it runs the same check as before.

**Same answers:** the old and new modules were run side by side over all 12,601 catalogue products: every parsed record (plus 24
awkward image values in three image fields on every 25th record), the legacy classifier, `discoveryFamily` with five explicit choices
and without a classifier, `isSupplement`, `folded`, `comparisonKey` and `sourceEvidenceIssues` three times each (so remembered answers
were compared too), and `compatibleFoods` and `cataloguePlan` for 42 base products against every product, twice:
**3,131,125 comparisons, 0 differences**. Because `/assets/` is cached for a year, the app moved to a new asset
generation (`-v111` → `-v112`).

## Speed

Measured with `tools/mobile-lab.mjs` (slow 4G: 150 ms latency, 1.6 Mbps down; CPU x4), cold then warm visit of `/p/5201193100019`,
three alternating rounds, both releases served from their zips by `wrangler pages dev` behind the same local HTTP/2 front. Medians, with
the three values:

| | 108.6.0 | 108.7.0 |
| --- | --- | --- |
| Cold: better choices shown | 18.2 s (17.9-19.3) | **17.1 s** (16.1-17.3) |
| Cold: main thread blocked (TBT) | 8.6 s (8.5-11.6) | **7.7 s** (7.5-7.9) |
| Cold: first paint | 3.32 s | 3.18 s |
| Cold: app grade card | 7.68 s | 7.87 s (no change beyond noise) |
| Cold: first price | 11.5 s | 11.9 s (no change beyond noise) |
| Warm: better choices shown | 8.0 s (7.2-8.4) | **6.3 s** (5.7-9.9) |
| Warm: main thread blocked (TBT) | 3.5 s (2.5-3.7) | **2.7 s** (2.5-2.7) |
| Warm: app grade card | 2.32 s | 2.74 s (no change beyond noise) |

Before the swaps appeared, a warm visit on 108.6.0 had two long tasks of 0.8-2.1 s; on 108.7.0 it has one (1.4-2.0 s), because
preparing the swaps index no longer runs on the page. Grade and first price were not targeted and did not move. The brief's targets (cold grade 2.5 s, price 4 s, better choices 4 s) are **not met**.

## Measured, left alone

- **First layout of the product view (2.3-3.1 s at CPU x4).** A trace puts nearly all of it in shaping text for the first time
  (`InlineNode::ShapeTextIncludingFirstLine`, 52 calls). A static copy of the page cost about 0.9 s of shaping with **no stylesheet at
  all**, and 1.3 s with every font replaced by Arial, `font-variation-settings`, `text-rendering`, tabular figures, spacing and wrapping
  each switched off. It is the cost of cold font shaping in headless Chrome on Windows, not a rule the app can drop; whether a real
  Android phone pays it is not known.
- **The last long task of a cold visit (about 12-15 s in).** That is the ranking of better choices. It took 2.7-3.1 s on 108.6.0
  and 1.6-2.6 s on 108.7.0 in these runs. Moving it into a worker as well is the largest remaining main-thread saving, but its code lives in
  the generated app bundle and would need restructuring.
- **Download size** is unchanged (about 1.1-1.3 MB cold, page plus offline copy).

## Rollback

Revert the merge commit. No data, binding, schema or server change; the old `-v111` assets stay in Cloudflare's cache for tabs still open.
