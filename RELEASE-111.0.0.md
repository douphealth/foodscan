# FoodScan 111.0.0: what is new, release list, going back

Prepared locally on 24 December 2026. **Not pushed, not deployed.** It starts from **110.0.0 being live**.

**Show the new first screen to the owner before anything is published.** It replaces the first screen of 110.

## Pull request

**Title:** FoodScan 111.0.0: opens in half the time, real better choices in seven countries

**Text:**

> **What people get**
> - **It opens faster.** Measured on a slow phone and a slow network, first visit: first screen 5.3 s before, 2.5 s now; a product 9.3 s before, 3.9 s now. A second visit takes under one second.
> - **A new first screen.** What the app does, with three real packs from the visitor's own country, and one button: scan.
> - **Better choices for Greece, Germany, France, Spain, Italy, the United Kingdom and the United States.** They come from checked files on our own site, so a busy source no longer means "nothing found". The screen says which of these it is: a clear better choice, a small step, already good, nothing better in the N foods we checked, no fair comparison, or "could not check now" with a Try again button. For kinds where the match is weak (chocolate first of all) it says "similar" and only when type and form agree.
> - **"Not a good match"** under every better choice takes it away on this device.
> - **Search** starts with foods sold in the visitor's country, shows the letters, and forgives typing mistakes.
> - **One card, one message.** A food without a letter says what is missing. If only the kind of food is missing, one tap gives the letter. A letter without any numbers is shown as the source's word, not as ours.
> - **The allergy warning names the word** it found in the ingredient list.
> - **A photo of the table** is read on the phone and always passes a compare step: the photo beside the numbers, and what is not proven must be looked at. Nothing read by a machine counts before that.
> - German, French, Spanish and Italian screens have no English sentences left in the new screens.
>
> **Kept:** addresses, saved data and its names, the allergy file (`fs-must`), Nutri-Score 2023, source credit, affiliate links and disclosures, security headers, price data.
>
> **Files:** the browser files of 111 have their own names (`-v118`) and are also packed into one folder, `assets/b-…/`. The files of 110 (`-v117`, `search-index-v117.json`) and 109.0.2 (`-v116`) stay unchanged for tabs that are open during the release. `-v113`, `-v114` and `-v115` are gone.
>
> **Switched off:** `/api/photo-read` (reading a photo on the server) is in the worker code and answers "off". It needs `PHOTO_READ=on`, an `AI` binding, `PHOTO_SECRET` and the two tables in `d1-schema/photo.sql`. The app has no button for it. No database change, no new secret and no new setting are needed for this release.

## Known limits

- Not tested on a real phone. The times come from a computer that was slowed down.
- About 12 of 100 better choices were still wrong in the last sample, before the extra rule for weak kinds. "Not a good match" is there for these.
- The new photo reader needs 29 MB of model files that are **not in this folder**. Until they are fetched, the reader of 110 gives the text and the new rules check it. See "Photo reader" below.
- A US label (per portion, sodium) still has to be typed as numbers per 100 g; from a photo it is worked out when the portion size is known.
- Product names are shown as the source has them, sometimes in another language.
- Old German sentences say "Sie", new ones "du".

## Photo reader: one step for the owner

`node tools/get-models.mjs` downloads the runtime from jsdelivr (Microsoft, MIT) and the models from Hugging Face (PaddlePaddle, Apache-2.0), 29 MB together, checks each file against the tested one and switches the new reader on. Then run `node tools/bundle.mjs --esbuild <node_modules>` and the tests. A visitor downloads 9 to 13 MB the first time they take a photo, and nothing before that. On 41 test photos it read 82 of 100 numbers right. The present reader read 32 of 100 right in 110, with 8 wrong numbers that nothing marked (26 photos). Under the new rules it gives fewer, 25 of 100, and no wrong number was marked as proven; 3 wrong ones were marked "Compare".

## Release list

1. [ ] `https://food-scan.gearuptofit.com/api/health` shows `110.0.0`. In Cloudflare Pages write down the name of that deployment: it is the way back.
2. [ ] Make a branch from `main` and copy this folder over it. Delete the `-v113`, `-v114` and `-v115` files in `assets/`, which 111 does not have.
3. [ ] Look at the list of changed files. There must be no `.env`, no key, and no change in any `-v116` or `-v117` file.
4. [ ] `node build.mjs --check`, `node tools/bundle.mjs --check` and `node tools/qa-parts.mjs`: all must pass.
5. [ ] Open the pull request with the text above and wait for the QA check.
6. [ ] Open the Cloudflare preview on a phone and go through `TEST-ON-PHONE.md`. **Lines 5, 6 and 7 must be right. If one is wrong, stop.**
7. [ ] Open the live site in one tab and leave it open. Merge. When the deployment is ready, go on using that tab: it must keep working.
8. [ ] `node price-refresh/tools/verify-deploy.mjs https://food-scan.gearuptofit.com 111.0.0`: no `FAIL`.
9. [ ] In a tab where 110 was used: list, my day, settings and people at home are still there.
10. [ ] Look at the site again after one hour and after one day.

After every later change in `assets/`, `prices/` or `src/`: `node build.mjs --update-manifest`, `node build.mjs`, and last `node tools/bundle.mjs --esbuild <node_modules>`. The tests fail when the bundle is older than its sources.

## Going back to 110.0.0

**When:** a missing warning for something that is contained, lost saved data, a camera that does not open on common phones, or a page that stays empty. Go back first, look for the cause after.

1. Cloudflare Pages → the project → Deployments → the 110.0.0 deployment from step 1 → **Rollback to this deployment**.
2. `…/api/health` must show `110.0.0`.
3. On GitHub, revert the pull request, so that the next merge does not bring 111 back.
4. Tabs that were open on 111 need one reload.
5. Saved data needs nothing. 110 reads its own data as before. "Not a good match" and the kind of food a visitor chose are kept on the device and count again when 111 returns.
6. The next try needs new file names (`-v119`): `tools/new-generation.mjs`.
