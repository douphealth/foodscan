# FoodScan 108.3.0

A re-audit of the live 108.2.0 on 11 December 2026 against a launch brief for Greece. Two defects were confirmed and fixed, each with a regression
test that fails on `main` (`3fa8eff`). The rest of this file is the launch assessment: what was measured, what is still open, and why the
answer today is **NO-GO**.

## Live findings revalidated (11 Dec 2026)

| Finding | Live value | Status |
| --- | --- | --- |
| Catalogue | 12,601 products, Open Food Facts export of 8 Dec (3 days old) | confirmed |
| Durable product index (`FOOD_DB`) | not bound, `mode: legacy` | confirmed (needs a D1 binding in Cloudflare) |
| Open Food Facts request budgets | per worker instance, `globallyCoordinated: false` | **fixed in this release** (see 1) |
| Contact for Open Food Facts / support | `contactConfigured: false` | confirmed (needs `CONTACT_EMAIL`) |
| Analytics | `analyticsConfigured: false` | confirmed |
| Prices | signed data verified (893 files, 0 mismatches), seed-only | confirmed |
| Observatory (posokanei) prices | last snapshot 18 Nov | confirmed: the upstream repository `spyrosavl/posokanei` has had no commit since 18 Nov |
| Bazaar prices | last full crawl 24 Nov | confirmed: Bazaar answers the GitHub runner with a captcha. Live checks from Cloudflare still confirm single prices |
| e-katanalotis | 16 Jun snapshot, shown as history only | confirmed |
| Web price search | off (no `WEBCLAW_API_KEY`, no Firecrawl/Anthropic keys); the daily web prefill reports `no_key` | confirmed |

## 1. Open Food Facts limits were not coordinated across worker instances

Open Food Facts' API documentation (read 11 Dec 2026) allows **15 product reads and 10 searches per minute per IP address**. It reserves an IP ban
for clients that go over. FoodScan counted 12 reads and 8 searches per minute **per worker instance**. Instances share Cloudflare's
outgoing addresses, so together they could exceed the published limit. The code already had a global gate, but only on the product-index
database, which is not bound on the live site.

**Change:** when the index is not bound, the same atomic D1 gate runs on the price database (`FOODSCAN_PRICES_DB`), which is bound on the live
site. That is one product read every 5.5 s and one search every 8 s across all instances (about 11 and 7.5 a minute). Over the gate, the
browser reads the product from Open Food Facts itself, as before. A 429 from Open Food Facts now cools every instance down. If D1 cannot be
reached, the per-instance budget applies, so product pages never block on the database. `/api/health` now reports
`"globallyCoordinated": true` and `"scope": "D1-atomic (price database)"`. The table is created on first use and added to
`d1-schema/prices_db.sql`.

Files: `src/worker/core.js` (`sharedReserve`, `reserveRead`), `src/worker/routes.js` (`idxApplyUpstreamCooldown`, health), `d1-schema/prices_db.sql`.

## 2. "Matches your preferences" read as an allergy clearance

With allergens set in "My rules", a product whose recorded data showed no conflict got a **green check headed "Matches your preferences"**.
That data is community-reported and unverified, and a green check is the strongest signal on the page. An unknown ingredient list was
already handled correctly ("We can't fully confirm this for you").

**Change:** a neutral note with an information icon: "No conflict found in this record. Checked against the ingredient and allergen data
recorded for this product. That data is not verified. This is not an allergy clearance: read the label on the pack." Translated into Greek,
French, German, Spanish and Italian. The translations are hand-written and have **not** been checked by native speakers. Conflicting swaps
are still hidden, as before.

Because `/assets/` is cached for a year, the app moved to a new asset generation (`-v108` → `-v109`, 49 modules plus the search index). No
module changed except the product view and the five dictionaries.

## Checked and found sound (no change)

- **Allergen cross-check** (`src/domain/allergens.js`): a missing ingredient list is "unknown", never "allergen-free". Traces count as a
  conflict. Plant "milks" and similar are not read as dairy. The allergen panel says "That does not mean it is allergen-free" in every language.
- **Personal rules:** incomplete records, nutrition text in the ingredient field and unsupported scripts all give "unconfirmed", not a pass.
- **Barcodes:** GTIN check digits are validated before any lookup.

## Launch gate: NO-GO

| Gate | Status | Evidence |
| --- | --- | --- |
| No unresolved critical safety defect | **Not met** | The clearance wording is fixed here, but there is no validated measure of allergen or grade accuracy on Greek products. |
| Independently validated accuracy (500+ products, package evidence) | **Not met** | No ground truth has been collected. Nothing was invented. This needs photographed labels and is human work. |
| No wrong-SKU price claims | Partly | The web verifier is hardened (108.2.0), but web search is off. Seed prices only match by barcode. |
| Price freshness | **Not met** | Observatory frozen since 18 Nov (upstream stopped). Bazaar crawl blocked by captcha since 25 Nov. Only Lidl is current. |
| Critical journeys on real iOS/Android devices | **Not met** | Not tested. Only the worker and the modules ran in tests and a local Cloudflare runtime. |
| Load and operational alerts | Partly | Upstream limits are now coordinated. Stale-source GitHub issues exist (#32, #33 open). There is no load test and no uptime or error alerting. |
| Contact / support / corrections | **Not met** | `CONTACT_EMAIL` is not set. There is no support channel on the live site. |
| Legal: GDPR (health-related preferences stay on device), EU food-information rules, Open Food Facts / Open Prices licences, retailer rights | **Not met** | Needs qualified legal review. No sign-off exists. |
| Monetisation | n/a | There is no payment system. None was built or simulated. |

## Checks

- Tests: see the PR for the full count. New: `qa/release1083.test.mjs` (5 tests). On `3fa8eff`, the two defect tests for the shared gate fail
  and the two guard tests pass.
- Rollback: revert the merge commit. The new `upstream_budget` table in the price database is harmless to 108.2.0 (unused). Old `-v108`
  asset names are gone from the zip, like every previous generation change, so a tab left open on 108.2.0 reloads once.
