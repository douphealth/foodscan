# FoodScan 115.0.0

## Changes for shoppers

- Start says what the app does in two lines and shows it on a shelf: three real cereals from the visitor's country, each with its letter and one word, the one to take on green. Scan and search follow directly. "Who is it for?" reorders the same shelf and shows the number that decided. Four cards then name the questions one scan answers. Returning visitors get the shortcuts to prices, the list and the day instead of those cards.
- The product screen puts "add to list" and "I ate it" directly under the verdict. The card is calmer: white panels on the colour of the letter, without rings or italics.
- List accepts a typed note, a scanned pack or a tap on a pictured food. A progress indicator counts the items already in the basket. Grocery suggestions and recent foods keep the existing dietary checks.
- My Day shows the selected date, fruit and vegetable portions, quick choices and the existing weekly summary. Choose an item, then confirm the portion. Goals still come from the existing age and profile settings.
- Me groups preferences, allergies and settings into tabs. A keyboard user can move between tabs with the arrow keys, Home and End. Language and country remain separate.
- A camera error offers the existing barcode validator directly on the screen. Photo selection and search stay available. When a pack image is unavailable, an exact barcode can select one of 22 existing local photos.
- The standalone price comparison shares the appearance settings, language choices and navigation. The release does not add countries or change price sources, freshness rules, scoring or medical guidance.

## Startup and offline use

The initial HTML uses the browser language available to the worker. A saved language preference on the device takes precedence as soon as the application starts. The early form in `index.html` and `market-hint-v71.js` retains typed text, selection and a pending submission in memory. `fs-app-v119.js` passes them to the normal Start form. Only that form chooses between barcode and text search.

The worker writes the headline, the shelf and the buttons into the page in the visitor's language and country (`FS_BOOT` and `FS_SHELF` in `src/worker/routes.js`). `qa/experience115.test.mjs` compares them with the screen the application renders, for every language and shelf country. Screens of 720 pixels and wider request larger files of the three Greek packs. The examples below the categories wait until they are near the viewport. Touch or keyboard focus can preload the next screen's code. Preloading skips data saver and never requests camera access. The service worker retains local images, type and application files so the main screens continue to work after installation without a connection. Fresh lookups and live prices still require the network.

## Verification

Run the following commands at the repository root with Node.js. The browser check needs Playwright and its Chromium installation. `NODE_PATH` can point to an existing installation. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` is optional. Set `FOODSCAN_SHOTS=1` to save local screenshots to `test-results/foodscan-115/`.

```sh
node build.mjs --check
node tools/bundle.mjs --check
node --test qa/*.test.mjs
node qa/experience115.browser.mjs
```

The browser check holds the application download, exercises text and barcode submissions, loads local records with the external network blocked and checks list, daily log, preferences, manual entry and the price comparison controls. It uses a fresh browser context. Verify physical camera focus and decoding separately on target devices.

To roll back, restore the previous release as a unit, including its shell documents, generated bundle, worker, price files and service worker. This release adds no storage migration.

## Visual assets

The 20 food cutouts illustrate generic foods and categories. They were created with OpenAI's built-in ImageGen tool and live with the hand-drawn scanner mark in [assets/market-v1](assets/market-v1/). The packs on the shelf are Open Food Facts photos in [assets/packs](assets/packs/) with attribution on the [credits page](credits/index.html). The Quaker pack was prepared again from the original photo, and the three Greek packs have a larger file (`-l.webp`). The type is Commissioner by Kostas Bartsokas, drawn with Greek and Latin together, as two local subsets with their [license](assets/commissioner-v1/LICENSE).

<details>
<summary>ImageGen prompt for the food cutouts</summary>

### Food cutouts

```text
Use case: product-mockup. Make one photographic asset atlas for a premium grocery app. Landscape 5:4 aspect ratio, strictly FIVE COLUMNS by FOUR ROWS of isolated photorealistic food cutouts on a transparent background. 20 compact vivid photo-real food still lifes in a perfectly REGULAR GRID of equally sized square cells, floating centered each within its own invisible square. No lines, borders, labels, letters, text, watermarks or backgrounds. Leave generous transparent gaps around every item on all sides. Each arrangement must be fully visible with no touching its neighbours or the edges. Consistent slightly elevated 3/4 front view studio photography of real food, appetizing beautiful farm market produce. Soft light from top left, subtle contact shadows. Each object fills the central 74% of its cell and is the hero. Precisely this order left to right:
ROW ONE: rustic round brown sourdough loaf with two slices, full glass bottle of white milk, small white bowl with a swirl of thick Greek yogurt and 3 blueberries, small blue bowl with cornflakes, golden yellow Swiss cheese wedge with holes.
ROW TWO: small pile of golden uncooked penne rigate pasta tubes, one glossy red apple with a leaf, bunch of two yellow bananas, two bright red tomatoes with green stems, a compact leafy head of lettuce.
ROW THREE: sliced juicy orange with leaf, bowl of brown lentils, brown egg and a halved boiled egg, two carrots with greens, a whole silvery sea bass fish.
ROW FOUR: grilled chicken breast, few walnut kernels with cracked walnut shells, small bowl of rolled oats, halved green avocado, loose group of bright strawberries.
Cutout photographs, not vector, not cartoon, consistent scale, 5 columns and 4 rows on transparent canvas.
```

</details>

## Way back

Live before this release: commit `ebd4b29` on `main` (114.0.0 with the two later price commits). `git revert` of the 115.0.0 commit restores it. The bundle folder of 114, `assets/b-1dbe05be33`, stays in this release, so a tab that is still open keeps working.
