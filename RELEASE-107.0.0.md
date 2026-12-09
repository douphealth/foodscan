# FoodScan 107.0.0

The daily price refresh keeps publishing when sources freeze, and says so when they do. The bundled prices are the newest published ones.

## What was wrong (measured 9 Dec 2026)

| Source | Newest data | Cause |
| --- | --- | --- |
| Government price observatory | 18 Nov | The public archive stopped. posokanei.gov.gr refuses scripts (HTTP 403, even robots.txt) and serves a browser app behind reCAPTCHA. data.gov.gr has no copy. |
| Bazaar web shop | 24 Nov | The shop answers the GitHub runner with a reCAPTCHA "Bot Verification" page. Logged only as "Bazaar crawl too small, previous kept". |
| Lidl web shop | 8 Dec | Working |

- The daily run showed **success** for two weeks while this happened.
- On 9 Dec the run **published nothing**. The price estimator calibrates on prices of the last 14 days. With the observatory and Bazaar both out of that window, 1,344 prices were left instead of about 7,400, the class E check failed (held-out coverage 60 %, needs 65 %), and the gate stopped the whole run, including that day's Lidl prices. It would have failed every day until Bazaar or the observatory recovered, and after 10 days the site would have fallen back to its bundled prices.
- The site's own live Bazaar check (one product page per scan) is **not** blocked: on 9 Dec it confirmed today's Bazaar price on the live site.

Nothing here tries to get past either captcha.

## What changes

- **The estimator no longer stops the prices** (`refresh-prices.mjs`, `tools/lib/estimator-gate.mjs`). When it can't be calibrated, the previous published estimate files and their calibration are kept (they hold estimates and observatory match candidates only, never a recorded price), the manifest says so (`estimatorCarried`: from, reason, date), the run shows a warning, and the day's recorded prices publish. With no complete previous set to keep, the gate still stops the run.
- **Stale sources are reported** (`tools/source-alerts.mjs`, merged in PR #30): each source's age in the run summary, a warning for any older than 3 days, and one GitHub issue per stale source (label `price-source-stale`) that closes itself when the source is fresh again.
- **Each shop crawl's outcome is recorded** in the published manifest (`sources.<id>.lastCrawl`: ok, blocked, robots_changed, too_small, failed). A captcha page stops the crawl and is named.
- **Bundled prices** repacked from the newest published data (8 Dec): Lidl 25 Nov → 8 Dec. Bazaar (24 Nov), the observatory (18 Nov) and e-katanalotis (16 Jun) were already at their newest. `tools/repack-v101.mjs --verify` passes.

No grade, price or ranking rule in the app changed.

## Checks

- `qa/prices107.test.mjs`: 6 tests (stale-source report, issue sync, captcha detection, estimator gate).
- The estimator gate was run on the real numbers of the failed 9 Dec run: it reports the problem and keeps the previous estimates.
- Not checked: a real refresh run with the estimator fallback (it needs this release merged); a real phone.

Full suite: 288 of 288 pass (282 in 106.1.0, plus 6 in `qa/prices107.test.mjs`).
