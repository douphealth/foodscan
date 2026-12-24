# FoodScan 110.0.0: pull request text, release list, going back

Prepared locally. **Not pushed, not deployed.** It starts from **109.0.2 being live**. If the live version is still 109.0.1, release 109.0.2 first.

## Pull request

**Title:** FoodScan 110.0.0: scan a shelf, one answer for everyone at home

**Text:**

> **What people get**
> - The camera stays open: show several products, they stand in order, the best is marked, and it says when it cannot choose.
> - One answer for the person and for everyone they add at home.
> - Numbers that do not look right are marked and give no letter. People can correct a product on their own device.
> - Ingredients explained by a touch, with a source. NOVA and additives beside the letter, never mixed into it.
> - Works without a signal after one tap (15 MB, 12,601 Greek foods).
>
> **What people must not eat (allergy, coeliac disease, diet, avoided foods)**
> - When a food contains it, may contain it, or the record does not say, no screen tells how often or how much. No portion buttons, no "I had it".
> - Every row with a letter says it: search, last seen, my foods, usual, my day, shopping list, the four examples. Two lines at most at 360 px; the product page has everything in full.
> - `/prices/` shows the same line for the product and in the basket. It is written on the device from the visitor's own settings; the page sent to everyone is unchanged and nothing about the settings is sent.
> - The share picture, the comparison picture and the shared text carry the fact ("Contains gluten."), without "for you" and without anyone's name.
> - Contained, possible traces and not known are all named or counted.
>
> **Kept:** saved data, addresses, affiliate links and disclosures, source credit, security headers, price data and its rules, the catalogue, six languages.
>
> **Files:** all browser files of 110 have their own names (`-v117`). The files of 109.0.2 (`-v116`) and 109.0.1 (`-v115`) stay, unchanged, for tabs that are open during the release. No database change, no new secret or setting.
>
> **Known limits:** not tested on a real phone before this preview. The record can be wrong or misspelt, so the pack always decides. In German, French, Spanish and Italian the ingredient explanations are in English. The public product pages (`/products/…`) and their story card are the same for everyone and carry no personal warning.
>
> **Tests:** see the QA check. Details in `NOTES-DAILY.md`.

## Release list

1. [ ] Check that 109.0.2 is live: `https://food-scan.gearuptofit.com/api/health` shows `109.0.2`. In Cloudflare Pages, write down the name of that deployment: it is the way back.
2. [ ] Make a branch from `main` and copy this folder over it. **Delete the two files that 110 does not have:** `qa/release10902.test.mjs` and `tools/none-to-unknown.mjs`. The first one checks for version 109.0.2 and would fail.
3. [ ] Look at the list of changed files before the commit. There must be no `.env`, no key, and no change in any `-v115` or `-v116` file.
4. [ ] `node build.mjs --check` and `node tools/qa-parts.mjs`: all must pass.
5. [ ] Open the pull request with the text above. Wait for the QA check. It runs on Node 22; here the tests ran on Node 26. Its time limit was raised from 10 to 20 minutes, because 110 has more tests.
6. [ ] Open the Cloudflare preview of the pull request on a phone and go through `TEST-ON-PHONE.md`. **Lines 5, 6 and 7 must be right. If one is wrong, stop.**
7. [ ] On the preview: open `/prices/?barcode=5200040119112` with and without gluten chosen; make one share picture; open `/p/5200040119112`.
8. [ ] Open the live site in one tab and leave it open. Merge. When the deployment is ready, go on using that tab: it must keep working.
9. [ ] `node price-refresh/tools/verify-deploy.mjs https://food-scan.gearuptofit.com 110.0.0`: no `FAIL`.
10. [ ] In a tab where the old version was used: list, my day, settings and people at home are still there.
11. [ ] Look at the site again after one hour and after one day.

## Going back to 109.0.2

**When:** a missing warning for something that is contained, lost saved data, a camera that does not open on common phones, or a page that stays empty. Go back first, look for the cause after.

1. Cloudflare Pages → the project → Deployments → the 109.0.2 deployment from step 1 → **Rollback to this deployment**.
2. `…/api/health` must show `109.0.2`.
3. On GitHub, revert the pull request, so that the next merge does not bring 110 back.
4. Tabs that were open on 110 need one reload, because 109.0.2 does not have the `-v117` files. On a slow connection (over 3.5 seconds) a reload can still show the offline copy of 110; reload once more.
5. Saved data needs nothing. 109.0.2 reads its own data as before and leaves alone what 110 added (purchases, corrections). It is there again when 110 returns.
6. The next try needs new file names (`-v118`), because browsers keep `/assets/` files for a year: `tools/new-generation.mjs`.
