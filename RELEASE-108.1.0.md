# FoodScan 108.1.0

An audit of the live 108.0.0 on 10 December 2026. Product records, search and cached prices answered in 0.1–0.2 s once warm,
so those were left alone. Two bottlenecks were measured and fixed.

## 1. The daily price refresh started hours late

The refresh is scheduled for 02:37 UTC, before Greek shops open. GitHub started it much later:

| | |
| --- | --- |
| Scheduled runs, 3 Nov – 9 Dec | started between 00:58 and 19:49 UTC, usually 10:00–13:00 |
| 2 December | started on 3 December at 00:58 |
| 10 December, 05:23 UTC | not started yet |

So the published prices were usually a working day behind the shops' morning.

**Change:** the workflow has four triggers, at 02:37, 08:37, 14:37 and 20:37 UTC. A small first job
(`price-refresh/tools/refresh-gate.mjs`) reads the published manifest and lets a scheduled run go ahead only when the data is at least
10 hours old. A late trigger still refreshes, and the triggers after it don't repeat the same day's work. A run started by hand always
goes ahead, and so does a scheduled run when the manifest can't be read.

## 2. Bazaar prices needed two requests almost every time

Since 105, a price answer waits a set time for a shop's own page and then answers with the other prices, marking the shop price
"Checking the shop's page…". The app then asks again for the complete answer. The wait was 700 ms. Measured on the live site,
Bazaar's page took about 0.7–0.9 s from Cloudflare (a complete answer for one product took 921 ms), so nearly every Bazaar
product went through two requests and showed the "checking" note in between.

**Change:** the wait is 1000 ms. A shop that answers normally now gives the complete, ranked answer in one request. A shop that
stalls still never holds the other prices for more than about a second. The price answer's `Server-Timing` header now also gives each
shop's own time (`shop;desc="bazaar";dur=…`), so the budget can be checked on the live site.

No grade, price or ranking rule changed.

## Measured and left alone

- **Open Prices:** every uncached price lookup asks the live Open Prices API for prices added since the daily snapshot. That call took
  0.24–0.53 s and sets the floor of about 0.4 s for a cold price answer. It is the only way to show a price added today, so it stays.
- **Blocked Cloudflare scripts:** Cloudflare's own bot-detection snippet and Web Analytics beacon are still blocked by the site's
  security policy, so Web Analytics records nothing. That is a dashboard setting; the policy was not loosened.
- **Paint timings** could not be measured: the browser pane was not on screen, so its timings are not reliable.

## Checks

- Tests: all 300 pass (295 before, 5 new). New: `qa/audit109.test.mjs` (gate, workflow triggers, shop budget on the real worker).
  Two 105 tests now use a shop slower than the new budget.
- No asset file changed name; an open tab needs no special reload.
