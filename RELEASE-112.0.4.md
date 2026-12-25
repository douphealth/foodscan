# FoodScan 112.0.4: the Greek search answers sooner, and a phone may lie on its side

**Search in Greece**
- The first packages stood on the screen 2.3 seconds after Enter on a middle phone. The files behind the answer were only asked for after Enter, and three at a time.
- Now the index is fetched when somebody touches the search field, and at a short stop in the word the files with the first foods. Enter finds them there. These are files of the app itself: while typing nothing is asked of the server's search, as before. A phone that is set to save data does this only after Enter.
- Five files at a time instead of three, each next one as soon as one is done. Better choices use the same way.

**A phone on its side**
- The bar at the top and the bar at the bottom are lower (50 pixels each), icon beside word. On the scan screen the camera stands on the left and the answer on the right, so that the reasons can be seen too.

**Small phones (320 pixels)**
- Scan screen: the third button is no longer cut off, the message over the camera hides less of it. "In packages" and the button beside it no longer touch.

**The message "On your list"**
- It goes when a sheet opens and when the page changes. With an open sheet, messages stand at the top and no longer over the buttons. "Undo" stays as long as before.

**Fields and small letters**
- Fields of /prices/, /challenge/ and the full report have letters of 16 pixels: an iPhone no longer zooms in when one is tapped. No letters under 12 pixels in /challenge/.

**Not changed:** the grade (Nutri-Score 2023), the coloured card, the first screen, all texts of the app, the allergy file, prices, addresses, saved data, affiliate notes.

**Files:** the app is `assets/b-c28b4cb608`; the one of 112.0.3 (`assets/b-38ed4f048d`) stays for open tabs, the one of 112.0.2 (`assets/b-f8920b33a9`) is deleted. The readable modules keep the names v119 (see NOTES-DAILY).

**Tests:** `qa/release1124` next to the older ones.

**Going back:** revert the pull request, or Cloudflare Pages, Deployments, the 112.0.3 deployment, "Rollback to this deployment".
