# FoodScan 113.0.0: the same app in every country, and prices that cannot fall silent

**The daily prices were about to stop**
- The public archive behind the Greek observatory prices has had no new file since 18 November 2026. The daily job looked back 45 days at most: on 3 January 2027 it would have failed every day, and ten days later no country would have had fresh prices.
- Since 19 December the published copy held 1,456 products without a single price, and nobody was told. "Is this your product?" answered "not found" for every food.
- Now the last known file is always found, prices keep their true date (they show as older ones, never as today's), a file that lost its prices is replaced by the fullest copy, and when the archive is gone altogether the shops and Open Prices still publish. The site never lets an empty file hide a full one.
- `price-refresh/tools/verify-deploy.mjs` now warns when a source has brought nothing for more than 7 days.

**Search in your own country**
- Before, a search asked for the same twelve foods of the world everywhere: of 12 answers in the Netherlands, Poland, Sweden, Canada or Japan, 0 or 1 was sold there. Now it asks for the foods of the country, in its language too, page by page ("More" works). With few of them, foods of the world follow.

**21 more countries with foods of their own on the phone**
- Netherlands, Belgium, Switzerland, Austria, Ireland, Canada, Australia, New Zealand, Poland, Portugal, Brazil, Mexico, Norway, Sweden, Denmark, Finland, Czech Republic, Romania, Hungary, Croatia, India: better choices, "Best of its kind" and search with letters at once, with the words people use there (mleko, mjölk, brød, pão). With the seven of before that is 28. From the Open Food Facts export of 28 December 2026.
- A shop's own brand is offered where that shop is, also in a second country (Tesco in Ireland, Hacendado in Portugal).

**Prices in lists**
- The list, the basket and the better choice showed recorded prices only in Greece. Now in every country that has them, in its own money.

**Not changed:** the grade (Nutri-Score 2023), the allergy file, the coloured card, saved data, addresses, affiliate notes, and the files of the first seven countries.

**Still true:** a price is shown only when somebody recorded it; many foods have none. Where Open Food Facts has no photo or no numbers, the app says so.

**Files:** the app is in `assets/` (the folder `b-…` named in `index.html`); the one of 112.0.4 (`assets/b-c28b4cb608`) stays for open tabs, the one of 112.0.3 is deleted. The readable modules keep the names v119 (see NOTES-DAILY). New: `assets/fs-lands-v119.mjs`, `tools/build-choices.mjs`, 21 folders in `assets/choices-r20261224/` and 21 files in `assets/search-r20261224/`.

**Tests:** `qa/release113` next to the older ones.

**Way back:** put the commit before this one on `main` again. The price job of 113 should stay: it is needed from 3 January 2027 on.
