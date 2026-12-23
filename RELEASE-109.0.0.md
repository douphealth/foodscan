# FoodScan 109.0.0

One question per screen, one answer first.

## New

- **Product**: the first screen answers "is it good for me?" in plain words, names the two or three reasons, and shows what the food holds (sugar cubes, a spoon of salt, butter) for a real portion. When a better choice passes the checks, the same pieces change to show the difference. One tap puts it on the list.
- **Setup** in one tap on Home: allergy, blood pressure, sugar/diabetes, weight, muscle, child. It changes the order, the wording and the limits. Stored on the device.
- **List**: packages, fresh food and free words together; the whole trolley at a glance; the changes that help most; recorded prices.
- **My day**: fruit and vegetables, salt, sugar, fibre, protein, and a week view. Calories are off unless the person turns them on. No streaks.
- **Fresh food without a barcode**: 64 foods with values from USDA FoodData Central, each linked to its record.
- **Label reading** opens where it is needed: tap "a lot of salt" to see the bands and where they come from.
- Larger text, light/dark/system theme, one type system.

## Kept

Grade engine, price rules and data, privacy rules, offline use, URLs, canonical links, sitemap, `_headers`, `_routes.json`, event names. The long report of 108.8 is at `#/p/CODE?full=1` and is linked from every product.

## Onward links

The Amazon search for the better choice (same addresses and tag, el=sponsored, same disclosure), live prices, share, grade picture, backup, CSV export and the GearUpToFit guides are kept and sit higher on the page than in 108.8. `assets/fs-links-v114.mjs` holds the addresses; `qa/next109` checks them against the older modules. FoodScan has no email sign-up, no email sequence and no PDF export, before or now.

## Open Food Facts credit

The source, the ODbL and the photo licence (CC BY-SA) are linked beside the data on every screen that shows it, and written on the shared grade picture.

## Comparison lab

The comparison lab stays on the compare page and moves to the full report, below the better choices (`assets/fs-lab-v114.mjs`). It loads only there. The swap-impact card and "Track this swap" are no longer shown; their stored data is kept.

## Saved data

Read in place: history, saved foods, allergy and diet rules, settings, choices list, price basket. The older diaries and personal goals are read where they are; the older list and basket are copied once into the one list. No old key is deleted.

## Files

New: `assets/fs-*-v114.*`, `prices/prices-v109.css`, `qa/next109.test.mjs`. The files of the older Home (`daily-v98.*`, studio, swap tracker) are not loaded any more. They stay one release for tabs that are still open.
