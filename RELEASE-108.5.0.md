# FoodScan 108.5.0

A speed audit of the live 108.4.0 on 11 December 2026, product page `/p/5201193100019`, cold visit. No grade, price, ranking or wording
changed: the product report gets the same record sooner, and one page-template defect is fixed.

## How it was measured

- **The page (lab):** `tools/mobile-lab.mjs`, headless Chrome as a mid-range phone on slow 4G (150 ms latency, 1.6 Mbps down, CPU slowed
  4x), throttling the page and its service worker. Each version ran from its own copy in Cloudflare's local runtime behind a local HTTP/2
  (TLS) front, so the browser uses one multiplexed connection as on the live site and the service worker runs. Runs alternated between
  versions. A cold visit uses a fresh profile; a warm visit repeats it.
- **New lab options:** `LAB_INITIATOR=<regex>` prints the script stack that started each matching request; the timing line now includes
  `swreg`, when the page registered its service worker.

The browser pane in the desktop app was hidden during this audit, so no timing comes from it.

## 1. The product report's modules loaded in five rounds

The browser found each of the report's imports only after the file before it had arrived: five rounds, from 3.0 s to 4.2 s on slow 4G.

**Change:** when the product route starts, the app asks for the report's whole module tree at once (`fsReportPreload` in the app entry).
`qa/release1085` keeps the list equal to the route's static import tree. The list is not in the page's HTML: there it delayed the first
paint by about 0.3 s (first paint 3.0 s instead of 2.7 s in the lab).

## 2. The page waited for three catalogue files and then asked the server again for the record it had just read

To build `/p/<barcode>`, the server already reads the product record. The app then read the Greek catalogue's index, codes and part files
one after another (4.3 s to 5.5 s), then asked the server for the live record again. The grade appeared at 6.6–7.0 s.

**Change:** the product page now carries the server's `/api/product` answer as `#fs-record` (3.8 KB, 1.4 KB compressed). The app checks
it exactly as it checks a live answer: complete, read in the last 24 hours, for this barcode, not a catalogue snapshot. In Greece it is
used only when it was read after the catalogue it would otherwise be compared with was exported, because then it is at least as recent
(the catalogue address and export time travel with the record). Otherwise the usual catalogue and live path runs. The server hands a
record only when its answer is a source record (never the catalogue's copy); the app's own 24-hour check rejects anything older.

Confirmed in the lab with the new `LAB_INITIATOR` option: on a cold visit the lookup made no catalogue read, no second server read and no
direct Open Food Facts read. The catalogue files are now read only by the better-choices ranking, which needs them.

## 3. During an in-app scan the live record waited for the catalogue's part file

**Change:** once the small codes file says the barcode is listed, the live record is asked for while the part file loads, not after it.

## 4. Product names with `$'` or `$&` broke the product page

Record text was inserted into the page template with string replacements, where `$'`, `$&` and `` $` `` are replacement patterns. A
product named `Chips $' Dip` pasted the rest of the page into its own `<title>` (the page then held three copies of `</html>`). Every
replacement that carries record text is now a function, so the text is inserted as written. File: `src/worker/routes.js` (`retag`).

## 5. The service worker waited for the product photo

The app registers its service worker on the page's load event. With the report shown sooner, the product photo (Open Food Facts' image
server, 10–40 s when it is slow) became part of the load event, so the offline copy and update checks started at 10–18 s in the lab.

**Change:** registration happens on load or 4 s after navigation start, whichever comes first (`fsAfterLoad` in the app entry). 4 s is
about when load fired on a slow-4G cold visit with 108.4.0, so the download still waits for the page. In the lab it registered at
4.0–5.5 s (the timer waits for a free main thread) instead of 10.7–12.3 s.

## Results (lab, product page, slow 4G, CPU x4)

Medians of three alternating runs each; ranges in brackets. The last column is the release build, before the service-worker change in
item 5, which does not affect these timings.

| | 108.4.0 | Record only | **108.5.0** |
| --- | --- | --- | --- |
| Cold: grade shown | 7.28 s [6.58–8.00] | 6.13 s [5.70–6.20] | **4.50 s** [4.42–5.26] |
| Cold: first price shown | 11.29 s [10.75–12.24] | 8.12 s [7.64–11.46] | **7.13 s** [6.34–9.60] |
| Cold: product photo shown | 15.8 s [12.9–16.7] | 12.0 s [11.1–13.1] | **11.6 s** [10.0–18.1] |
| Cold: better choices shown | 12.5 s [12.4–14.1] | 11.2 s [10.9–12.2] | **9.6 s** [9.2–11.4] |
| Cold: first paint | 2.55 s [2.42–3.37] | 2.73 s [2.60–2.92] | 2.61 s [2.49–2.66] |
| Cold: main thread blocked | 3.79 s [3.23–5.26] | 3.64 s [3.59–4.10] | 3.24 s [2.91–4.00] |
| Warm: grade shown | 1.46 s [1.07–1.51] | 1.35 s [1.30–1.78] | 1.55 s [1.22–1.65] |
| Warm: better choices shown | 3.83 s [3.30–5.00] | 4.93 s [4.83–5.02] | 4.45 s [4.31–4.65] |

Two runs of the extracted release zip, with item 5: grade 4.50 s and 5.48 s, first price 6.29 s and 7.20 s, service worker registered at
4.0 s and 5.5 s.

- **Warm visits** are within noise for the grade. Better choices on a warm visit depend on whether the service worker finished storing
  the swaps file during the lab's cold visit: it had in two of three 108.4.0 runs, and the shorter 108.5.0 cold visits ended before it
  did. That is a property of the lab's fixed visit order, not of the code.
- **The page load event** now comes later (10–18 s), because the photo starts before it. Nothing in the app other than the service
  worker waited for it (item 5).
- **Downloads:** page plus service worker on a cold visit were about the same in all versions (about 1.34 MB over the HTTP/2 front). The
  product page is 3.8 KB larger.

## Measured and left alone

- **Style and layout of the product view:** about 3.5 s of layout work on a slowed cold visit (trace). Fonts are not the cause (a plain
  font: 3.1 s). Not changed in this release.
- **Product photos:** they come only from Open Food Facts' image server, which took 10–40 s at times today.
- **Server answers:** unchanged from 108.4.0's audit. The product page also reads the catalogue manifest, in parallel and from cache.

## Checks

- Tests: 337 pass (322 before). New: `qa/release1085.test.mjs` (15 tests). On `4a2413f` (108.4.0), 8 fail, each on the change it
  covers (record handed, record escaped, `$'` in a title, route preload list, early live read during a scan, handed record used in and
  outside Greece, service-worker registration), and the 7 guards pass (no record without a source record; a record read before the
  catalogue export, older than 24 hours, for another barcode, for another catalogue, or a catalogue snapshot is not used; no preloads in
  the page).
- `node build.mjs --check` passes; the extracted zip (287 files, the same list as 108.4.0 with `-v110` → `-v111`) passes
  `verify-deploy.mjs` in Cloudflare's local runtime.
- Asset generation `-v110` → `-v111`, because `/assets/` files are cached for a year and three of them changed (the app entry, the lookup chunk
  `chunk-BIWX2LG4` and `market-catalogue`).
- Not measured: a real phone; the live site after deploy.
- Rollback: revert the merge commit. Nothing is stored server-side.
