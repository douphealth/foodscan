# FoodScan 112.0.2: the first two minutes on a phone

**First screen.** The search field stands whole above the bar on the phone sizes tried (normal text size); it lay half under the bar and behind the round button. Question, spaces and shelf are a little lower on phones up to 900 px high. Only where the window is 730 px or less (a phone browser with both its bars open) the big scan button gives way to the round one right below it.

**A food's page**
- The round scan button steps into the bar and no longer covers the numbers.
- "31 points, fewer is better, 31 against, 0 in its favour" is now one plain sentence: "Pulled down by: sugar and saturated fat", for A and B "Lifted by: fibre and protein". It names what the calculation itself gives points for, the heaviest first, at most two. The points stand below in small; a tap shows all of them. When the calculation is not on record, the points stay as they were. Colours, seal, scale and numbers of the card are unchanged.
- "0.48 g medium" no longer touches the edge. The points under the chosen letter are no longer darkened by its shadow.

**The better one of its kind can be found in a shop**
- In Greece the first suggestion is a product that Greek chains have on record in the app's own price files, or one that many people looked up. Before, a spread could be answered with a product nobody finds.
- When nothing of the same kind is easy to find, the page says so and offers another kind, or nothing.
- The date and the chains stand beside the price. A recorded price is not a promise that it is on the shelf today.

**Barcodes typed by hand**
- A wrong digit: the number stands in a field and can be corrected at once ("Try again" could only fail again).
- Digits missing or too many: a plain sentence instead of "Live lookups are temporarily unavailable", and no question to the source.
- Numbers in groups, with spaces or hyphens as printed on the pack, work everywhere. Before, the search jumped to a wrong product after the eighth digit.

**Back**
- Back from a food returns to the same place in the list, with the same results, without a new search.
- With an open sheet, Back closes the sheet and stays on the page.

**Scan without a camera.** The answer uses the whole height of the screen (it was cut in the middle of a line), and the first text says what can be done instead of how to hold the pack.

**Small things.** Prices in the comparison stay in one piece. Names on the green tiles are not broken inside a word on narrow phones in Greek. Enter in "My day" opens the search when no fresh food fits. The page with the data sources is linked from the first page (at its foot) and from Me.

**Not changed:** the grade (Nutri-Score 2023), the allergy file, prices, addresses, saved data, affiliate notes.

**Files:** the app is `assets/b-f8920b33a9`; the one of 112.0.1 (`assets/b-c59c4eb680`) stays for open tabs, the one of 112.0.0 is deleted. The readable modules keep the names v119 (see NOTES-DAILY). New module: `assets/fs-digits-v119.mjs`.

**Tests:** `qa/release1122` next to the older ones.

**Going back:** revert the pull request, or Cloudflare Pages, Deployments, the 112.0.1 deployment, "Rollback to this deployment".
