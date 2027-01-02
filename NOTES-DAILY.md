# FoodScan 116.0.0 maintenance notes

See [116.0.0](RELEASE-116.0.0.md) for what changed, the measurements, verification and rollback.

- **Name links**: change only `price-refresh/refresh/src/namelink.mjs`, then `node tools/namelink-worker.mjs`, `node build.mjs --update-manifest`, `node build.mjs`. A wrong pair goes into `price-refresh/refresh/data/name-links-rejected.json`. After a change of the rules, hide known links and find them again before a release: what is shown without asking must stay above 98 %.
- **A word that tells products apart** (light, turkey, with or without gas, pack count) must never be ignored. A missed price is better than the price of another product.
- **The bundled copy** `assets/gr-link-v116/` and `assets/gr-obs-v82/` come from the same day. Renew them together.
- **quick=1** waits for nothing that is paid or slow. Do not add a wait there; the follow-up (`deep=1`) is the place.

## From 115.0.0

See [115.0.0](RELEASE-115.0.0.md) for the UI changes and image sources.

- Keep the initial form in `index.html`, its translations in `src/worker/routes.js` and the interactive form in `assets/fs-home-v119.js` in sync. Search and camera entry must precede the examples at all text sizes.
- `fs-grocery-v119.js` supplies generic food photos. Use `packImage` and `photo` for barcoded products. `packPhoto` accepts exact codes from the existing examples only.
- Update versioned asset paths when replacing any image or font, and keep the offline entries in `sw.js` in sync. Regenerate the bundle and worker after source changes.

## From 114.0.0

- **Words of a label in other languages**: one file, `assets/fs-tongues-v119.mjs`. The server runs a copy: `node tools/sync-domain.mjs` first, then `node build.mjs --update-manifest`. Try a change on real lists with `tools/tongues-check.mjs`. A word that is harmless in one language counts as harmless in every language that was recognised on the label ("kyselina mléčná" is not milk).
- **Pork, alcohol, own words** are wishes, not allergies: only a find is said. Never let them say "not in there".
- **A country with few foods** has `thin: true` in `fs-lands`: the live comparison is asked too. Floor: 10 foods of a kind.
- **Names in Cyrillic** are shown only in Bulgaria, Serbia, Ukraine and North Macedonia, Greek names only in Greece and Cyprus (`readableName(name, lang, market)`).
- **A drink** has at most 6 g of fat in 100 ml (`ns23DrinkEvidence`, in `src/domain/nutriscore2023.js` and in `assets/domain-v119.mjs`: change both).

## From 113.1.0

- **When a price is read again**: `nextLook()` in `price-refresh/tools/webclaw-prefill.mjs` (offers 2 or 4 days, moving 4 or 7, steady 14, nothing found 45 then 90; a chain on its weekday). What comes first: `plan()`. Do not go back to one period for everything.
- **Credits**: an answered call of webclaw is one. Two ceilings that do not know each other: the site (`FS_WEB_MONTHLY_CREDITS`, table `foodscan_web_budget`, row `credits-YYYY-MM`) and the daily job (`WEBCLAW_MONTHLY_CREDITS`, `spend` in `web/manifest.json`). Both open day by day. Something that is not a number spends nothing.
- **Pace**: `pacer()` in the daily job, 16 searches a minute (Growth plan of webclaw: 20). Another plan: `WEBCLAW_SEARCHES_PER_MINUTE`.
- **Known page first**: `fsWebclawKnown()`; a search only when the page has no price any more, or after 45 days.
- **Countries of the paid search**: `FS_WEBCLAW_MARKETS`, measured with real barcodes. Add one only after trying ten barcodes of it. A currency needs a line in `FS_WEB_MONEY`.
- **Reading a page**: the barcode in the text, or the whole barcode in the address together with a heading that fits it. Two prices with no words between them stay ambiguous. A new shop layout: first a line in `qa/release1131.test.mjs`.
- **Shops' own price files**: `price-refresh/shop-feeds.json`. No shop without a written permission. An entry taken off the list takes its prices along.

## From 113.0.0

- **Countries**: one table, `assets/fs-lands-v119.mjs` (barcodes of the country, look-ups that count as "known here"). Choices, search, "best of its kind" and "easy to find" read it; keep no other list. Words people use there: `SAY` in `search-light`. Shops with own brands: `SHOPS` and `ALSO` in `better-rules`.
- **A new country, or new foods**: `tools/build-choices.mjs` (the steps are at its top) from the daily export. A new country goes into the folders that are there; a new harvest of a country that was published needs a new REVISION for all of them. Checked by building France again: 6,260 foods in both, 4 changed kind, 98 % the same letter.
- **Server search**: `textSearch` in `src/worker/core.js`. The filter of the search service is `countries:"en:poland"` (not countries_tags). Fewer than 6 foods of the country: the world is asked too. The country is part of the cache key.
- **Prices in lists**: `peek()` of `fs-better` asks for `priceMarket()`; the memory is per country. Always hand the currency to `money()`.
- **Daily prices**: `refresh/src/snapshot-day.mjs` finds the known day last; `pricedProducts()` judges a seed by its prices; the 30 days of a chain's price count from the day of the snapshot. Try a pause with a shifted clock and with the archive blocked before changing it.
- **Sources that have stopped** (31 December 2026): the observatory archive since 18 November, Bazaar since 24 November (it asks for a captcha: not to be got round). Lidl and Open Prices are fresh. The paid web search needs `WEBCLAW_API_KEY`.
- **Names of the modules**: still v119, for the reason given under 112.0.3. `fs-lands` is read only through the packed folder and the tools.

## From 112.0.4

- **Search, ready before Enter**: `warmSearch(country, words)` of `fs-find`. Six countries: their file, in the worker. Greece: `marketCatalogue.warm()`, first the index, with words also the part files of the first page. It must stay with files of the app: no `/api/` while somebody types.
- **Files of the catalogue**: `settled()` reads five at a time; the time limit of one file is 10 seconds because more of them share the line.
- **Messages at the bottom**: an action with `here: true` belongs to the page it was said on and goes with it. Never give that to an "Undo".
- **On its side**: one block at the end of `fs-v119.css` (height up to 480, width up to 899). From 900 the wide layout is used.
- **/challenge/**: its stylesheet has a number in the address (`?v=1124`), in the page and in `sw.js`.

## From 112.0.3

- **Spelling**: `assets/fs-spell-v119.mjs`. It only starts when a search finds three foods or fewer, and only takes words that stand in the lists of the app. `mended` in the answer = corrected and said so, `maybe` = only asked. The original spelling goes through with `exact`. After a change try γιαουτρι, yoghrt, nuttela, coca kola and a few right words, which must stay as typed.
- **Pictures**: only `photo()` of `fs-ui` makes one. The frame is dark until the picture is complete (`is-in`); no white background behind a picture that is still on its way. Errors go through `smaller()`.
- **Larger text**: `fit()` in `fs-home` moves the search form above the shelf when it would end under the bar. Sizes in rem; try 150 % and 200 % in the browser at 390 and 320 px.
- **/challenge/ and /credits/**: English stands in the page, the other five in `assets/pages-v1/<page>-<language>.mjs`. A new sentence needs all five; a test compares them. The browser keeps these files for a year: a changed file needs a new name of the folder (pages-v2) in both pages and in `sw.js`.
- **Numbers**: `globalThis.__fsLocale()` gives the language for figures, `globalThis.__fsAmount()` an amount; both are set by `chunk-6K6QREZY`. A field a person types in must read a comma and a dot.
- **Names of the modules**: still v119. `/prices/` and `/challenge/` read some of them directly and may meet an older copy in the browser, so no module asks another for a name that 112.0.2 did not have.

## From 112.0.2

- **Numbers typed by hand**: `typed()`, `long()` and `wrongDigits()` of `assets/fs-digits-v119.mjs`, for every field that takes a barcode. Do not test the digits anywhere else.
- **Back**: `go()` in `fs-app` gives every entry of the history a number (`history.state.fs`) and keeps the place of each in memory. A screen that rewrites its address must hand on `history.state`, never `null`. `fs-search` keeps its last answer for ten minutes.
- **First screen on a phone**: the rules marked 112.0.2 at the end of `fs-v119.css` go by the height of the window. After a change of the first screen look at 390 x 844, 390 x 745, 390 x 664 and 360 x 740: the search field must stand above the bar.
- **The sentence on the card**: `plainWhy()` in `fs-card`; it names only what the calculation gives points for.
- **Names**: the modules of 112.0.2 keep the names v119. They are read only as part of the packed folder, which has a new address; the one that `/prices/` reads itself (`fs-words`) only got new sentences.

- **Order of work**: change the modules `assets/*-v119.*` and `src/`, then `node build.mjs --update-manifest`, `node build.mjs`, and `tools/bundle.mjs` last. The next release that changes modules needs the names v120. Changed data under an old name needs a new `?v=`.
- **Numbers that do not agree**: `disagreements(p)` in `src/domain/grade.js`, the same text in `assets/domain-v119.mjs` (a test compares them). It only marks or withholds; the older, harder checks are `doubts()` in `fs-shelf`. After a change of either: `tools/build-swaps.mjs`, then `tools/build-estimates.mjs`, then `--check` on both and on `build-peers`. `node tools/doubt-check.mjs 20` prints counts and examples.
- **Shown amounts**: `figureDigits()` is the rule (below 1: two decimals, below 10: one, else none). A new screen uses `grams()` or `num()` of `fs-ui`, or `figure()` of the engine; never `toFixed`.
- **Names in one or two lines**: a rule with `line-clamp` or `text-overflow: ellipsis` must also stand in the "tails" rules at the end of its stylesheet. A test finds the ones that do not.
- **Pack pictures**: `node tools/clean-packs.mjs --sharp <node_modules>` smooths the edge of a cut-out. Put the new width and height in SIZE of `fs-local`; a test reads them from the picture.
# FoodScan 111.0.0: how it is made

Built 24 December 2026 on a copy of 110.0.0. What people get, the release list and the way back: `RELEASE-111.0.0.md`.

- **One file for the first screen.** `tools/bundle.mjs` makes `assets/b-<checksum>/` from the readable modules. The modules stay the source. Each screen, each language and each background worker has its own file there. Run it last, after every change.
- **First screen**: `fs-first`, `fs-local` (the packs of each country) and `assets/packs/` (small own pictures).
- **Better choices**: `fs-better` asks `choices` (files in `assets/choices-r20261224/`, 28 countries since 113) in a background worker (`fs-find`, `fs-find-worker`), applies the allergy and person checks of 110 unchanged, and only then asks the live engine. `fs-alike` holds the kinds where a match is weak. A refusal (429, 503, offline) is never shown as "nothing better".
- **Search**: `search-light` and `search-rank` with `assets/search-r20261224/`; Greece has its own index. The worker asks the source with the field names it knows (the old names gave rows without categories, countries and allergens) and goes on to the next provider when one is busy.
- **Photo**: `fs-photo` (the only door), `fs-label` (rules), `fs-confirm` (compare step, six languages, own stylesheet), `assets/photo-r20261224/` (reader thread with its own security header). `src/worker/photo.js` is switched off.
- **Two builds of one page**: the offline copy answers after 1.5 seconds when the network is slow (3.5 before).

# FoodScan 110.0.0: every day in the shop

Built 23 December 2026 on a copy of 109.0.1. The copy was compared with the live site first and was the same. Not deployed.

## What is new
1. **First opening**: "Ποιο να πάρω;" with three real cereals taking their places, one button: the camera.
2. **Scan = shelf**. The camera stays open. One product: the answer for this person, two or three reasons with grams in 100 g, the better choice. More of the same kind: they stand in order, the best on the green tag, with what is missing.
3. **It says when it cannot choose**: different kinds, too much missing, or too close.
4. **Numbers that do not look right** are marked "δεν μοιάζει σωστό, δες τη συσκευασία", get no grade and no place in the order.
5. **Barcode not found, or no answer from the source**: three numbers from the label give an answer while you type. A photo of the table is shown large to copy from.
6. **Correct a product** on your own device; the grade is worked out again by the same rules; one tap undoes it. Nothing is sent.
7. **Ingredients**: touch a word for what it is, why it is there, what official bodies say, how sure that is, with a link.
8. **NOVA and additives** stand beside the grade as separate facts and never change it. **Beside others of its kind**: where it stands among Greek foods of the same kind.
9. **Household**: name, needs, age, allergies, diet for up to 7 others; one scan answers for each.
10. **Usual basket**: bought on two days or more; one tap puts it on the list; says when the recipe has changed.
11. **Without a signal**: one tap keeps the Greek catalogue (15 MB, 12,601 foods).

## Design: three directions, one chosen
- **A. The shelf (chosen)**: products stand on a shelf, the shelf edge is the answer. It is what the person has in front of them, it holds one or many without changing screen, and the best is seen without reading.
- B. The label: the answer as a printed nutrition label. Exact, but slow to read in the aisle. Its form is used for "not found" and for corrections.
- C. The till receipt: a list with verdicts. Good for after shopping, weak for choosing.

## Rules
- Nutri-Score 2023 unchanged. No mixed number of ours.
- Order on the shelf: allergen or diet conflict never wins; then what this person watches; then the grade. Missing or doubtful numbers never win.
- "για σένα" is said only when a setting causes it; a touch shows which one.
- Never "safe". The record can be wrong: always read the pack. No medical advice.
- No streaks.
- Reading a whole shelf from one photo is not built. Its one place is `setShelfReader` in `assets/fs-shelf-v117.mjs`; nothing is registered.

## "Must not": allergy, coeliac disease, diet, anything avoided
One file decides, `assets/fs-must-v117.mjs`. "Open" means the food contains it, may have traces, or it is not known, for the visitor or for anyone at home.
- Then no screen says how often or how much: shelf, product page, spoken answer, list, search, household, swaps, typed values, ingredient sheets, old full report. Portions, shares of a day and the "every day" count of the list are not shown. Numbers per 100 g and the Nutri-Score letter stay, as facts.
- First line: "Δεν ξέρω αν έχει γλουτένη. Διάβασε τη συσκευασία." or "Περιέχει γλουτένη. Όχι για σένα." The reason stands directly below. It comes before sugar, salt, "different foods" and "the best of these".
- One module holds the words, `assets/fs-answer-v117.js`. Every row with a letter (search, last seen, my foods, usual, my day, the four foods to try) shows a short line under the name, two lines at most at 360 px: what it contains is named, the rest is named or counted ("Περιέχει γλουτένη. Άγνωστα: 3 ακόμα."). It speaks for everyone at home. The product page has everything in full. Where nothing was found it says to read the pack.
- `/prices/` has the line for the food looked up and for each food of the basket (`prices/must-v110.mjs`): written on the device from its own settings, nothing about them is sent, and without such a setting nothing is loaded.
- The share picture, the comparison picture and the shared text carry the fact alone: no "for you", nobody's name, because others see them.
- When one avoided thing is contained and another may be there as traces or is not known, all are named: "Περιέχει γλουτένη. Όχι για σένα. Άγνωστο: ξηρούς καρπούς."
- No portion buttons and no "Το έφαγα" beside such a food, also when it is only for someone else at home. It can still be written in "Η μέρα μου" by searching for it, with the warning and a free amount.
- The full report (`?full=1`) has the same line at the top, no portion card, no column per serving, and looks for choices that suit everyone at home.
- "Το παίρνω" is quiet there. The green mark of the best is not given to a pack that is open for someone at home.
- If somebody at home has the setting, the first line names that person, and nobody gets "now and then" for that food; the others get the letter.
- Nothing found in the record is not a yes: the title is "Δεν γράφει γλουτένη. Κοίτα και τη συσκευασία.", never "Καλό για κάθε μέρα"; the food's own quality comes second as a fact, for example the letter. "Αποφασίζει η συσκευασία." stands lower on the screen, and search rows and the list say to read the pack.
- A better choice must be clear in its record for everyone at home; for gluten it must also carry the gluten-free claim.
- **An older fault, found and fixed here**: the allergen check answered "nothing found" for some lists that do name the allergen, because it did not know the word: "búzaliszt" (Hungarian wheat flour), "Wholewheat flour", "eggs", "soybean oil", "σησαμιού", "σινάπι", a beer in Greek capitals typed with Latin keys. The same check was in 109; 109.0.2 (`apps/foodscan-109-0-2`, see `RELEASE-109.0.2.md`) repairs it for the live version, and 110 has everything 109.0.2 has, the server's plain product page too. A second look, `assets/fs-read-v117.mjs`, now takes "nothing found" away when the list is in a language the check cannot read, holds a word of a wider net, is a wheat food by its category, or names gluten in spite of a gluten-free label. It never adds "contains"; the answer becomes "not known, read the pack". It works on words, so a misspelt or badly copied list can still pass: this is why the title always sends to the pack.
- **What this shows about the data**: for gluten, 9,438 of 12,601 foods in the Greek catalogue are "not known" (8,843 of them have no ingredient list in the kept copy). For a person with coeliac disease the usual answer is therefore "read the pack". A live record may know more.

## Measured
**Barcode reader (own code, on the device), 20 generated pictures per case, new against 109**
| case | new | before |
|---|---|---|
| sharp | 20 | 20 |
| small | 20 | 0 |
| blur 0.6 / 0.8 / 1.0 of a bar | 18 / 11 / 8 | 2 / 0 / 0 |
| hand movement | 20 | 14 |
| tilt 10-25° / 25-45° | 20 / 20 | 14 / 0 |
| on its side | 20 | 0 |
| low light, shadow, glare | 20 | 20 |
| three in view | 60 of 60 | 17 of 60 |
| six in view | 120 of 120 | 0 |

No wrong code in any of them. 3-19 ms a picture in Chrome on this computer.
**Photographs**: 28 photos of 13 Greek products (Open Food Facts). Only one shows its barcode; it was read. No false code in the other 27. This is too few to call the reader proven on photographs; Open Food Facts and Wikimedia Commons both limited further requests, so the measurement stopped there.

**Time** (fake camera from a film, computer under load): tap to first answer about 1.1 to 1.3 s; with the network off and the catalogue kept, 1.3 s.

**Doubtful numbers**: 302 of 9,008 Greek foods with numbers (3.4%). The limits were narrowed after a first run gave false alarms. Checked against a pack: the Quaker cereal with 24 g fibre is right (photo of its label) and is not marked.

**Ingredients**: 101 additives and 89 foods or groups explained. In 3,757 Greek lists: 77% of the words that look like ingredients (72% of all words, which include addresses and storage advice), and 4,571 of 4,669 additive tags. The rest is shown as unknown.

**Reading a table from a photo is weak.** Five real label photos: none was read fully. One gave wrong numbers (salt 7), one read 42 for 4.2, three gave nothing in time. So: the photo is shown at once to copy from, reading stops after 20 seconds, and what was read is never used until the person says it is right. Ingredient lists are typed, not read from a photo.

## Sources of the ingredient texts
EFSA topic pages and news, EU law, WHO, NHS: opened 23 December 2026. EFSA Journal opinions were read through the Europe PMC service, because the publisher's pages refuse automated reading; the links go to Europe PMC. Where no opinion could be opened (for example E280-283) the text says only that the additive is authorised. In German, French, Spanish and Italian the new texts appear in English.

## Compared with the other app
Known only from its store page, website and reviews; it was not used.
- **Better**: free and without an account; the live shelf; answers for each person at home; says when it cannot choose; marks doubtful numbers; own corrections; works without a signal; separate facts, not one mixed score; Greek prices.
- **Equal**: barcode scan, history, search by name, ingredient explanations.
- **Worse or not shown**: it reads an ingredient panel from a photo, ours is typed; 14 languages against 6 (4 of ours only partly translated for the new parts); it is a store app with real users, this version has not been used by anyone in a shop.
- **Same weakness**: missing products, since the source is open data.

## Moved or removed
- The old scan screen is replaced by the new one. Typing a code, a photo and search are under "•••".
- The ingredient list moved out of "Allergens" into "Τι έχει μέσα".
- The old "not found" page is replaced. The old full report stays at `?full=1`.
- Nothing saved is erased. A backup now adds household, purchases and corrections and replaces none.

## Not verified
Real phones and real cameras (focus, torch, iPhone), real shop light, screen readers, live answers for products outside the catalogue, and use by people.

## Six people, by clicks (fake camera, three cereals; no real person took part)
| who | what the shelf said | changed because of it |
|---|---|---|
| parent | order for the child's needs; first answer in about 1.2 s | household strip names who it is not for |
| high blood pressure | salt comes first in the reasons | - |
| coeliac disease | two red "Περιέχει γλουτένη"; the third "Δεν ξέρω αν έχει γλουτένη. Διάβασε τη συσκευασία."; no winner | an earlier version said "Σπάνια, και λίγο" for the third, which was dangerous: see "Must not" |
| diabetes | sugar first, then carbohydrates; first answer in about 1.0 s | - |
| weak sight | larger text fits at 360 | the "•••" button was cut at the edge |
| in a hurry | answer without reading anything else | - |

The first-answer times for coeliac disease and the last pressure run are not usable: the probe stopped at "Διαβάζω…" instead of the answer.

**Strict offline check**: catalogue kept, local server stopped, app opened anew: the scan, known products, a product with no record and the list all worked. Product photos do not load then, so a plain pack with the brand stands in; the same is shown while a photo is still loading.

## Tests
Fixed after the ten parts were first run: with a personal warning on, the product page stopped with "Something went wrong" when one serving or pack was exactly 100 g (1,652 of the 12,601 Greek foods). It now shows the amounts per 100 g or ml (`hundred` in `fs-core`). Its test is in `qa/must110-both.test.mjs`. All ten parts again: 472 passed, 0 failed.

`node tools/qa-parts.mjs` runs all in ten parts (472 passed, 0 failed); `node tools/qa-parts.mjs 3` runs one. New: `qa/daily110.test.mjs`, `qa/codes110.test.mjs`, `qa/must110.test.mjs`, `qa/must110-both.test.mjs`, `qa/after10902.test.mjs`, `qa/must110-home.test.mjs` (21 settings, six languages, all 12,601 Greek foods, for me and for someone at home; foods that lead to the same sentences are checked once). Version lines in five older tests were moved to 110, and `next109` no longer asks for four translations of the ingredient base. Tools: `codes-lab`, `doubt-check`, `know-coverage`, `family-marks` (rebuilds `fs-kinds`).

Before a release: `RELEASE-110.0.0.md` (pull request text, release list, going back to 109.0.2) and `TEST-ON-PHONE.md` (ten things to try in a shop, in Greek).
