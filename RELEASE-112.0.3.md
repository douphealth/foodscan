# FoodScan 112.0.3: search forgives mistakes, and every page speaks the language of the app

**Search**
- Missing Greek accents and one or two wrong letters no longer end in "nothing found": γιαουτρι, yoghrt, nuttela, coca kola. In all six languages of the app.
- When the app corrects a word it says so ("Showing results for “γιαούρτι”") and offers the original spelling with one tap. When it is less sure it only asks "Did you mean …?".
- The correction works with the lists that are already on the device. In countries with a list it sends no extra request; in a country without one it asks the source once more, only when the first answer had next to nothing. While typing nothing changed.

**Pictures of products**
- The white boxes came from the white background of the picture frame: it was painted before the outside picture had arrived. Now a calm dark place waits, and the picture appears when it is complete.
- A picture that does not come is asked for in a smaller size; if that fails too, the drawing of the kind of food stands there. The large picture on a food's page takes the place of the small one only after it has loaded.

**Larger text**
- When the letters are larger (browser or the app's own setting) and the search field would end under the bottom bar, the field stands above the shelf. With normal text the first screen is as before.
- Words of the bar no longer run into each other, blocks no longer run out at the right side at 200 %.

**/challenge/ and /credits/** speak Greek, French, German, Spanish and Italian as well: the language chosen in the app, else the language of the browser. Without a script, and for search engines, both pages are in English as before. The picture to share is in the same language.

**Fresh foods** have their names, portions and search words in French, German, Spanish and Italian too.

**Numbers** follow the language of the app everywhere: 0,11 in Greek, German, French, Spanish and Italian, 0.11 in English.

**Not changed:** the grade (Nutri-Score 2023), the coloured card, the look, the allergy file, prices, addresses, saved data, affiliate notes.

**Files:** the app is `assets/b-38ed4f048d`; the one of 112.0.2 (`assets/b-f8920b33a9`) stays for open tabs, the one of 112.0.1 (`assets/b-c59c4eb680`) is deleted. New: `assets/fs-spell-v119.mjs`, the folder `assets/pages-v1/`. The readable modules keep the names v119 (see NOTES-DAILY).

**Tests:** `qa/release1123` next to the older ones.

**Going back:** revert the pull request, or Cloudflare Pages, Deployments, the 112.0.2 deployment, "Rollback to this deployment".
