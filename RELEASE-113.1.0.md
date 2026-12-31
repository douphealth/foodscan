# FoodScan 113.1.0: prices read again when it matters, for fewer credits

**The daily web prices work again**
- Its searches go out at 16 a minute, below the 20 the webclaw plan allows. The first run, on 31 December, was faster, was refused after 152 products (78 with a price, 418 credits) and stopped there.
- From 108.6 to 113.0.0 the daily job paid for each web search and then failed to read the answer. It never published a price. Now it reads it, and it stops after ten failures in a row.
- A product whose only price was old was left out of the search for good. Now only a price of the last 7 days counts as current.

**When a price is read again**
- An offer after 2 to 4 days, a price that moves after 4 to 7, a steady one after 14; supermarket chains on the day their new prices are out. A product with nothing found: after 45, then 90 days.
- First what people open, then what was found before, then what is sold in Greek supermarkets. Foreign barcodes only when somebody opens them.
- A product found before is read on its own shop page: about 1 credit, not a new search (2 to 4). In a trial on 31 December, 12 of 13 known pages answered with a price.
- The date of a price is always the day it was read.

**A ceiling that holds**
- The site: 2,400 credits a month. The daily job: 4,000. Both are spread over the days of the month. A mistyped number spends nothing.
- A price the daily job read in the last 3 days is not paid for again when somebody opens the product.

**Other countries**
- A paid search ran everywhere, but only euros were read. Now pounds and zloty too, and it runs only where it can find something: Greece, Cyprus, France, Italy, Spain, Germany, Belgium, Portugal, Ireland, Britain, Poland. Open Prices goes on everywhere.

**Reading a shop page**
- An offer printed as "Original price was … Current price is …" gave no price. Now the price to pay is read.
- Money off ("-0,30 €"), the lowest price of the last 30 days, a price without VAT, a price per kilo in brackets and placeholders (999 €) and a trade carton (10 pieces under the barcode of one) are never taken for the price.

**Shops' own price files**
- A shop that agrees can give its price list (Skroutz, BestPrice or Google Shopping file); it is read every day at no cost. None has been asked yet, so the list is empty.

**Not changed:** the grade, the allergy file, the look of the app, saved data, addresses.

**Still true:** many foods have no price anywhere. A price found ahead is shown as "last seen", with its date, and never ranked as the cheapest.

**Tests:** `qa/release1131`, `qa/webclaw-daily`.

**Way back:** put the commit before this one on `main` again, and set the GitHub variable `WEBCLAW_DAILY_LOOKUPS` to 0.
