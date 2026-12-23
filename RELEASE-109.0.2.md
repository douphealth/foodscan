# FoodScan 109.0.2

Small safety release on top of 109.0.1. Prepared locally; **not pushed, not deployed**.

## What was wrong in 109.0.1

With an allergen or diet setting, the app said "We found none in its data: gluten" for records that do name it, in a word or a language the check does not know. Seen on the 109.0.1 files:

- tinned sardines (5201340000018) with "fish"; a beer with barley malt (5201309108045) and a Hungarian filled wafer (20101053) with "gluten";
- on the page of that wafer, with "gluten" set, biscuits made of wheat flour (8410376048148, list in Croatian) were offered as the better choice.

## What changes

1. **"None found" becomes "not known, read the package"** when a second look at the same record finds the word, finds a category that normally holds gluten without a list that explains it, or cannot read the list (another language, or no word it knows). The second look can only take "none found" away. It never says "contains", and it never turns another answer into "none found". Alternatives use the same check, so these foods are no longer offered.
2. **No "how often / how much" next to an open or contained setting**: the first line of the product page says "Not known: gluten." / "Not for you: gluten." instead of the grade's words; no "% of a day" in the three number rows; the list does not count such foods as "every day / now and then / a little" and names them instead.

The server's plain product page gets the same second look for its allergen sentence. The API answers are raw records and are unchanged.

## Numbers, 12,601 Greek foods

`node tools/none-to-unknown.mjs` prints this with ten examples a setting; `languages` after it repeats the counts in all six languages (they are equal). "Word": the list names it. "Unread": another language, or no known word. No other answer changes. 802 foods have at least one changed answer over the 17 allergen and ingredient settings.

| Setting | None found, 109.0.1 | 109.0.2 | Now not known | Word | Unread |
|---|---|---|---|---|---|
| gluten | 2,200 | 1,875 | 325 | 57 (and 36 by category) | 232 |
| milk | 1,915 | 1,686 | 229 | 6 | 223 |
| eggs | 3,055 | 2,742 | 313 | 30 | 283 |
| nuts | 2,829 | 2,389 | 440 | 168 | 272 |
| peanuts | 3,065 | 2,744 | 321 | 33 | 288 |
| soy | 2,474 | 2,190 | 284 | 32 | 252 |
| fish | 3,403 | 3,090 | 313 | 11 | 302 |
| crustaceans | 3,456 | 3,149 | 307 | 2 | 305 |
| molluscs | 3,471 | 3,160 | 311 | 6 | 305 |
| sesame | 2,958 | 2,644 | 314 | 33 | 281 |
| celery | 3,313 | 3,018 | 295 | 0 | 295 |
| mustard | 3,133 | 2,813 | 320 | 34 | 286 |
| lupin | 3,310 | 3,011 | 299 | 0 | 299 |
| sulphites | 3,335 | 3,009 | 326 | 25 | 301 |
| seed oils | 2,408 | 1,994 | 414 | 145 | 269 |
| sweeteners | 3,275 | 2,983 | 292 | 0 | 292 |
| azo dyes | 3,480 | 3,176 | 304 | 0 | 304 |
| vegetarian | 943 | 943 | 0 | 0 | 0 |
| vegan | 635 | 634 | 1 | 1 | 0 |

Known false alarms: peanut butter and cocoa butter for milk, "eggplant" for eggs, linseed and mustard flour and plain rice cakes for gluten, clear foreign lists of one food ("100% borovnice").

## Files

- New: `assets/fs-read-v116.mjs`, `src/domain/second-look.js` (the same text for the server), `qa/release10902.test.mjs`, `tools/none-to-unknown.mjs`, this note.
- Changed: `assets/chunk-TTXUOT36-v116.js`, `assets/fs-core-v116.mjs`, `assets/fs-list-v116.js`, `assets/fs-product-v116.js`, `src/worker/routes.js`, `src/worker/manifest.json`, `_worker.js` (built), `sw.js`, `README.md`.
- Only `v115` to `v116` or the version number: the other 65 `v116` assets and 48 files outside. The `v115` files stay for open tabs.

## Still open

- When nothing is found, the title is still the grade's words, with "We found none in its data … Always check the package" below.
- Portion buttons and "I ate it" stay beside an open or contained food; the explanation sheets keep general daily limits; `?full=1` keeps "% of daily reference"; search and history rows show the letter without "not known".
- If one avoided thing is contained, another that is not known is not named.
- The second look works on words: a misspelt or badly copied list can still pass. Not tested on a real phone.

## Before 110

110 also uses `v116` names, with other content, and `/assets/*` is cached for a year. **After 109.0.2 is live, 110 must move to `v117` before it is released.**

## Going back

In Cloudflare Pages, roll back to the 109.0.1 deployment. No saved data changes shape, so nothing needs converting.
