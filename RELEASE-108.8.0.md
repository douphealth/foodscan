# FoodScan 108.8.0

The grocery design, the Swap Lab and the "Swap impact" card from the `foodscan-basket` repository, joined with FoodScan 108.7.0 of this
repository. Base: `main` 75b32e2 (108.7.0). Added on top: `foodscan-basket` `main` d40bc3b (up to its own 108.7.0, PR 12). Common
ancestor: c4860b2 (108.6.0).

## From foodscan-basket

- Home, Search, Scan, Prices, `/demo/` and `/how/` in the grocery design (`foodscan-studio-v1.*`, `foodscan-workbench-v1.css`,
  `foodscan-editorial-v1.css`, two local WebP pictures and one SVG).
- The Swap Lab on the product page (`swap-impact-core-v1.mjs`, `swap-impact-ui-v1.mjs`) and "What your swaps achieved" on Home
  (`swap-tracker-core-v1.mjs`, storage key `foodscan:swaps:v1`, part of the backup file).
- Drinks read live count as per 100 ml when the pack shows a liquid volume, so their charts appear. Home dials and week bars fill again.
- With a diet or an allergen set, the compact "healthier swaps" card is not shown, because its index has no ingredient data. The app's
  own checked options stay.

Details: `RELEASE-108.7.0-BASKET.md` and the other `RELEASE-*.md` files that came with it.

## Kept from 108.7.0

- The swaps search in a worker (`prices/swaps-work-v108.mjs`) and the remembered product family.
- The grade engine, the price rules, the catalogue and the price data. `_headers` is unchanged.

## Changed for the merge

- One release name everywhere: version `108.8.0`, service worker cache and page build `foodscan-108.8.0`, asset files `-v113`
  (was `-v112` here and `-v111` in foodscan-basket).
- Wording: the sugar cube line on a drink's card says "per 100 ml" instead of "per 100 g". The number is the same.

- Home on a phone: the check-in card is centred again (one `margin-inline:auto`; it sat 12 px too far left in foodscan-basket).

## Left out

The Workers deployment of foodscan-basket: `wrangler.jsonc`, `WORKERS-DEPLOY.md`, `tools/build-worker-assets.mjs`,
`qa/worker-config.test.mjs`, two `.gitignore` lines, and the test assertions that read the packing script. This site deploys on
Cloudflare Pages.

## Tests

`node build.mjs --check` OK; `node --test qa/*.test.mjs` 397 of 397 (108.7.0: 357 of 357); price linker 8 of 8. Headless Chrome at 375 and 1280 px, English
and Greek: 30 of 30 page checks without a console error or sideways scroll. Not tested on a real phone or a Cloudflare preview.

## Rollback

Revert the merge commit. No data, binding, schema or server rule changed.
