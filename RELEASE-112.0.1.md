# FoodScan 112.0.1: five faults fixed, and a page that names the sources

**Records whose own numbers do not agree**
- Three statements are checked against each other: added sugar against all sugar, salt against sodium, kJ against kcal. Each has room for label rounding (one gram per serving for added sugar; 0.2 g and a fifth for salt; 20 kcal and 15 % for energy).
- Left alone, because a true label can look like that: polyols and fibre (less energy), sweeteners, alcohol, added sugar in another unit or guessed by the database, kJ that the database added up itself.
- A letter FoodScan worked out itself is not shown for such a record. A letter the source published stays, and the card says "The source says C" with the two numbers and "Its numbers do not agree. Trust the pack."
- Such a food gets no first place on a shelf, is no better choice, and is not in the ready lists (`swaps`: 4,941 rows, 126 fewer; `estimates`: 6,355, 84 fewer). The reliability printed under the swaps was measured again: 53 % instead of 54 % for foods without a category.
- As before: more than 100 g in 100 g, sugar above carbohydrate, saturated above all fat, energy far from the nutrients. Those records show "?" and no letter, also when the source has one.
- Greek catalogue: 12,601 foods, 9,891 with numbers. The new check marks 138 (salt against sodium 105, kJ against kcal 32, both 1); 75 of them keep the source's letter, marked. The older checks hold 310.
- The rule is `disagreements()` in `src/domain/grade.js`, the same text in `assets/domain-v119.mjs`.

**Cut tails.** The lower part of p, g and y is no longer cut in names, on any screen. The room is added below the line and taken back by the margin, so nothing moves.

**Country.** Another country under Me changes the three packs of the first page at once and after a reload. "Automatic" and "anywhere" follow the connection, as before.

**Numbers.** One rule wherever an amount is shown: two decimals below 1, one below 10, none above. Limits, and what you typed yourself, stay exact. The label form still shows the source's exact value.

**Pack pictures.** The ragged white rim of cut-out packs is gone. The picture itself was cleaned (`tools/clean-packs.mjs`), not covered by the page, so it is right on every background. Photos with a background of their own are left as they are.

**Where the data comes from.** New page `/credits/`, linked from the first page before the app starts, in the site map and in `llms.txt`. The README names the source near the top and lists the last three releases.

**Not changed:** the grade (Nutri-Score 2023), the coloured card, the allergy file, prices, addresses, saved data.

**Files:** the readable modules are now `assets/*-v119.*` (files there are kept for a year by browsers, so changed ones need a new name; the v118 files stay for tabs still open). Data and pictures changed under the same name are asked for with `?v=1121`. The app of 112.0.0 (`assets/b-9cbcc95ee1`) stays for open tabs; the one of 111.0.0 (`assets/b-d3d798379e`) is deleted.

**Tests:** `qa/release1121` next to the older ones.

**Going back:** revert the pull request, or Cloudflare Pages, Deployments, the 112.0.0 deployment, "Rollback to this deployment".
