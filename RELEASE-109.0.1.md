# FoodScan 109.0.1

## Fixed

- **HTTP 503 on `/api/product/<barcode>?refresh=1`.** When two requests for the same product arrived together, the worker gave the second one a clone of the first one's `Response`. Cloudflare Workers does not allow that, so the second request failed with 503 `server_error`. Requests now share plain data only. The same code served `/api/search` and `/api/alternatives`; it is fixed there too.
- **A failed background refresh** of a product in the Greek catalogue answers with the stored record, its export date and `refresh.ok: false` with the reason. A product with no stored record still gets the real error.
- **Back-off in the app:** after a failed refresh, FoodScan's server is not asked again for 2 minutes, then 4, 8, 16 and at most 30. The source is still asked directly.
- **Saved copies carry their date** on the product page.
- **My day:** "One tap is enough" was not true (food, then amount). It now says so, in all six languages.

## Files

The browser modules moved to one generation, `v115` (was `v113` and `v114`), because `/assets/*` is cached for a year. Tests: `qa/release10901.test.mjs`.
