# FoodScan 112.0.0: the grading card is back, the list helps, best of its kind

**The product screen**
- The coloured grading card of the full report is now at the top of the product screen: photo, seal with the letter, the scale from A to E with the points, and coloured tiles for sugar, fat, salt, protein and fibre. One module draws it: `assets/fs-card-v118.js`. Buttons, better choices, allergies and prices stay as they were in 111.
- With an allergy the card says "read the pack" or "not for you" first, and nothing about how often.

**My list**
- `assets/fs-basket-v118.js`: the whole basket at a glance, and "Make it better", which looks for a better choice for each packed food and changes one or all, with undo.

**Best of its kind** (`#/best`, `#/best/<kind>`)
- 74 kinds of food in seven countries, ordered by the grade, with a door on the first screen. Ties are said as ties. With an allergy at home there is no order, only "read the pack" until the record is read.
- Files: `assets/fs-best-*.{js,mjs}`.

**Fixed**
- Foods filed under the wrong kind in the open database (spaghetti under breakfast cereal) are no longer offered.

**Not changed:** the grade (Nutri-Score 2023), the allergy file, prices, addresses, saved data.

**Tests:** `qa/card112`, `qa/basket112`, `qa/best112` next to the older ones.

**Going back:** revert the pull request, or Cloudflare Pages, Deployments, the 111.1.0 deployment, "Rollback to this deployment".
