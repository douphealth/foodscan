# FoodScan 107.1.0

A data and refresh-tooling release. The bundled prices are the newest published ones, and the price refresh no longer blames a "changed robots.txt" when a shop is refusing it.

## What changes

- **Bundled prices** repacked from the price data the refresh published and signed on 9 Dec 2026 at 17:27 UTC (`prices-data` 633d6e0):

  | Source | 107.0.0 | 107.1.0 |
  | --- | --- | --- |
  | Lidl web shop | 8 Dec | **9 Dec** (826 products re-read) |
  | Bazaar web shop | 24 Nov | 24 Nov (still blocked by a reCAPTCHA page) |
  | Government price observatory | 18 Nov | 18 Nov (archive stopped) |
  | e-katanalotis | 16 Jun | 16 Jun (ministry has not published since) |

  The observatory files change only their build time. `tools/repack-v101.mjs --verify`: every record is in the shard the worker reads.
- **Robots.txt verdict in the refresh** (PR #34, already on `main`): only a real robots file (HTTP 200, robots rules, no HTML) that differs from the reviewed copy counts as "changed". Anything else is "blocked", with the HTTP status and a short excerpt of what came back in the crawl record and the stale-source issue. The 9 Dec run had opened issue #32 blaming a changed robots.txt; the real file was unchanged. Both shops' real robots.txt pass.
- Version pins moved to 107.1.0.

No app code, grade, price or ranking rule changed. The cached asset file names are unchanged, so an open tab needs no special reload.

## Refresh runs on 9 Dec 2026

| Run | Code | Result |
| --- | --- | --- |
| 48335510042 (schedule) | 106.1.0 + alerts | Failed: estimator gate, nothing published (fixed in 107.0.0) |
| 48347811029 (manual) | 107.0.0 | Success: estimator fallback used, Lidl 9 Dec, issues #32 and #33 opened |
| 48357806783 (manual) | 107.0.0 + PR #34 | Success: fallback used again; Bazaar named as captcha-blocked; #32 and #33 updated; live site accepted the signed data (893 files, 0 mismatches) |

## Checks

- Full suite: 289 of 289 pass.
- `node build.mjs --check`: the 23 worker modules rebuild `_worker.js` exactly.

## Not done

- Bazaar and the observatory still can't be read automatically. Both block scripts on purpose; restarting them needs the shop's permission or a data feed, or the source dropped.
- Not tried on a real phone.
