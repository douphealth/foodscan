/* BEGIN FOODSCAN PRICES 72 */
/* FoodScan 65: isolated price service. Inserted into the existing Pages advanced Worker build.
   Public observations: Open Prices (ODbL); authorized retailer data: optional D1.
   Never treat a community sighting as a current shelf-price guarantee. */
const FS_PRICE_VERSION = VERSION; // 78: the price service reports the same release as the app
const FS_PRICE_UPSTREAM = 'https://prices.openfoodfacts.org/api/v1/prices';
const FS_PRICE_CHAINS = [
  ['ab','AB Βασιλόπουλος',/(?:^|\b)(?:ab vassilopoulos|ab vasilopoulos|ab basilopoulos|abvassilopoulos|alfa beta|alpha beta|αβ)(?:\b|$)|(?:αβ\s*βασιλ|αλφα\s*βητα|άλφα\s*βήτα|βασιλοπουλ|βασιλόπουλ)/i],
  ['sklavenitis','Σκλαβενίτης',/sklavenit|σκλαβενιτ|σκλαβενίτ/i],
  ['lidl','Lidl',/\blidl\b|λιντλ|λίντλ/i],
  ['mymarket','My market',/my\s*market|my\s*μάρκετ|mymarket/i],
  ['masoutis','Μασούτης',/masout|μασουτ|μασούτ/i],
  ['kritikos','Κρητικός',/kritikos|κρητικο[σς]|κρητικό[σς]/i],
  ['galaxias','Γαλαξίας',/galaxias|γαλαξια|γαλαξία/i],
  ['marketin','Market In',/market\s*in|μαρκετ\s*ιν/i],
  ['synka','ΣΥΝΚΑ',/\bsynka\b|συνκα|σύνκα/i],
  ['chalkiadakis','Χαλκιαδάκης',/chalkiad|xalkiad|χαλκιαδακ|χαλκιαδάκ/i],
  ['bazaar','Bazaar',/\bbazaar\b|μπαζαρ|μπαζάρ/i],
  ['discount-markt','Discount Markt',/discount\s*markt/i],
];

/* ===== FoodScan 83: worldwide prices =====
 * A price is a real, dated observation made in the SHOPPER'S market (country) and in that market's currency. The market comes from, in
 * order: ?market=XX (the shopper's own choice, sent by the app), the visitor's network country (Cloudflare), else Greece (where FoodScan's
 * dedicated official sources are). Observations from other countries are kept apart ("elsewhere", with their own currency) and never ranked;
 * a price in another currency than the market's is never ranked either. No price is converted, estimated or guessed. */
const FS_CURRENCY_COUNTRIES = {
  EUR:'AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM VA XK YT',
  USD:'US PR GU VI AS MP EC SV TL PW FM MH PA', GBP:'GB GG JE IM', CHF:'CH LI', CAD:'CA', AUD:'AU CC CX NF KI NR TV', NZD:'NZ CK NU TK',
  SEK:'SE', NOK:'NO SJ', DKK:'DK GL FO', ISK:'IS', PLN:'PL', CZK:'CZ', HUF:'HU', RON:'RO', RSD:'RS', BAM:'BA', ALL:'AL', MKD:'MK', MDL:'MD',
  UAH:'UA', BYN:'BY', RUB:'RU', TRY:'TR', GEL:'GE', AMD:'AM', AZN:'AZ', KZT:'KZ', UZS:'UZ', KGS:'KG', TJS:'TJ', TMT:'TM', MNT:'MN',
  ILS:'IL PS', JOD:'JO', LBP:'LB', SYP:'SY', IQD:'IQ', IRR:'IR', SAR:'SA', AED:'AE', QAR:'QA', KWD:'KW', BHD:'BH', OMR:'OM', YER:'YE',
  EGP:'EG', LYD:'LY', TND:'TN', DZD:'DZ', MAD:'MA', ZAR:'ZA', NAD:'NA', BWP:'BW', MZN:'MZ', ZMW:'ZM', AOA:'AO', NGN:'NG', GHS:'GH', KES:'KE',
  TZS:'TZ', UGX:'UG', RWF:'RW', ETB:'ET', XOF:'SN CI BJ BF ML NE TG GW', XAF:'CM GA CG TD CF GQ', MGA:'MG', MUR:'MU',
  INR:'IN', PKR:'PK', BDT:'BD', LKR:'LK', NPR:'NP', BTN:'BT', MVR:'MV', AFN:'AF', CNY:'CN', HKD:'HK', MOP:'MO', TWD:'TW', JPY:'JP', KRW:'KR',
  THB:'TH', VND:'VN', IDR:'ID', MYR:'MY', SGD:'SG', PHP:'PH', KHR:'KH', LAK:'LA', MMK:'MM', BND:'BN',
  MXN:'MX', GTQ:'GT', HNL:'HN', NIO:'NI', CRC:'CR', DOP:'DO', CUP:'CU', JMD:'JM', TTD:'TT', BBD:'BB', BSD:'BS', HTG:'HT',
  COP:'CO', VES:'VE', PEN:'PE', BOB:'BO', CLP:'CL', ARS:'AR', UYU:'UY', PYG:'PY', BRL:'BR', GYD:'GY', SRD:'SR', FJD:'FJ', PGK:'PG', XPF:'PF NC WF',
};
const FS_MARKET_CURRENCY = (() => { const m = {}; for (const [cur, list] of Object.entries(FS_CURRENCY_COUNTRIES)) for (const c of list.split(' ')) (m[c] ||= []).push(cur);
  m.PA = ['USD', 'PAB']; return m; })();
const FS_MARKET_DEFAULT = 'GR';
/** "uk" -> GB, "el" -> GR, "fr" -> FR; anything that is not a two-letter country code -> ''. */
function fsMarketCode(v) {
  const c = String(v || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '';
  return c === 'UK' ? 'GB' : c === 'EL' ? 'GR' : c === 'XX' || c === 'T1' || c === 'ZZ' ? '' : c;
}
/** The shopper's market for one request (see the block comment above): the explicit ?market=, else the network country.
 *  102: when Cloudflare itself says the country is unknown (XX, Tor's T1, an unusable code) the answer is '' and the price routes say so: they never assume Greece.
 *  Only a runtime that gives no geolocation at all (a local preview, the unit tests) keeps the old Greek default; on Cloudflare `request.cf.country` is always present. */
function fsMarketOf(request, url) {
  const chosen = fsMarketCode(url.searchParams.get('market')); if (chosen) return chosen;
  const seen = request.cf?.country ?? request.headers.get('CF-IPCountry');
  if (seen === undefined || seen === null || seen === '') return FS_MARKET_DEFAULT;
  return fsMarketCode(seen) || fsMarketCode(request.headers.get('CF-IPCountry')) || '';
}
/** 102: the answer for a visitor whose country nobody knows: no prices, a clear reason, and the app asks the shopper to choose a country. */
function fsMarketUnknownPayload(code) {
  return {version:FS_PRICE_VERSION, barcode:code, country:'', currency:'', scope:'market', checkedAt:new Date().toISOString(), market:{code:'', currency:'', currencies:null, source:'unknown'},
    status:'market_unknown', transport:'pages_worker', product:null, productName:'', pack:null, offers:[], elsewhere:[], estimate:null, related:[], candidates:[], confirmed:null, community:null, data:null,
    providers:{}, providerSummary:{active:0, unavailable:0, disabled:0}, summary:{bestOfferId:null, lowestCurrentPrice:null, currentOffers:0, retailers:0, stores:0, perChain:[], typical:null, suspect:0},
    limitations:['FoodScan could not tell which country you are in, so it shows no prices for any country. Choose your country (the "Change" button) to see local, dated prices.']};
}
const fsMarketCurrencies = market => FS_MARKET_CURRENCY[market] || null;
/** Currencies whose everyday prices are large numbers (a 1 kg pack can cost 25,000 VND or 8,000 HUF): the sanity ceiling is higher. */
const FS_HIGH_DENOM = new Set(['JPY','KRW','IDR','VND','CLP','COP','PYG','UGX','TZS','KHR','LAK','MMK','IQD','IRR','LBP','SYP','UZS','MNT','XOF','XAF','RWF','MGA','HUF','ISK','PKR','NGN','KZT','AMD','HTG','CRC','ARS','XPF']);
const fsPriceCeiling = currency => FS_HIGH_DENOM.has(currency) ? 1e7 : 10000;
function fsPriceValidBarcode(s) {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(s) || /^0+$/.test(s)) return false;
  let total = 0;
  for (let i = s.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) total += Number(s[i]) * weight;
  return (10 - total % 10) % 10 === Number(s.at(-1));
}
const fsPriceKey = code => String(code).padStart(14, '0');
const fsPriceText = (value, len=100) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0,len) : '';
const fsPriceNumber = v => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^\d+(?:[.,]\d+)?$/.test(v.trim())) {
    const n = Number(v.trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
function fsPriceISO(s) {
  if (typeof s !== 'string') return null;
  const clean = s.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const ms = Date.parse(clean+'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===clean ? clean : null;
}
/** Today's date in Greece (Europe/Athens), YYYY-MM-DD. Greek observations are dated in local Greek days. */
function fsPriceToday(now = Date.now()) {
  try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; }
  catch { return new Date(now + 2*3600000).toISOString().slice(0,10); }
}
/** Age in whole calendar days. 78: a future date is never clamped to "today": it gives a NEGATIVE age and every caller rejects it.
 *  83: outside Greece the reference day is UTC. A shop up to 14 h ahead of UTC can honestly date a price "tomorrow", so exactly one day
 *  ahead counts as today (age 0); two or more days ahead is still a mis-dated observation and is rejected. */
function fsPriceAge(s, now = Date.now(), market = 'GR') {
  const date = fsPriceISO(s); if (!date) return null;
  const reference = market === 'GR' ? fsPriceToday(now) : new Date(now).toISOString().slice(0,10);
  const age = Math.round((Date.parse(reference+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000);
  return market !== 'GR' && age === -1 ? 0 : age;
}
function fsPriceSourceURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.length>3 && !['localhost','127.0.0.1'].includes(u.hostname) ? u.toString().slice(0,400) : ''; }
  catch { return ''; }
}
function fsPriceRetailer(raw, market = 'GR') {
  const name = fsPriceText(raw, 100);
  if (market === 'GR') for (const [id,label,regex] of FS_PRICE_CHAINS) if (regex.test(name)) return {id,label,known:true};
  // 83: outside Greece the chain is whatever Open Street Map calls the shop's brand ("Carrefour", "Tesco"); its slug groups the branches.
  const slug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40);
  if (market !== 'GR' && slug.length >= 2) return {id:slug,label:name,known:true};
  return {id:'other',label:name || 'Supermarket observation',known:false};
}
function fsPriceDistanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI/180, a = Math.sin((lat2-lat1)*rad/2)**2 + Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lon2-lon1)*rad/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(a)));
}
function fsPriceScope(url, request) {
  const market = request ? fsMarketOf(request, url) : (fsMarketCode(url.searchParams.get('market')) || FS_MARKET_DEFAULT);
  const latS=url.searchParams.get('lat'),lonS=url.searchParams.get('lon'),radiusS=url.searchParams.get('radius_km');
  const nearby = latS !== null || lonS !== null || radiusS !== null;
  if (!nearby) return {nearby:false, market};
  if (![latS,lonS,radiusS].every(x=>x!==null && /^-?\d+(?:\.\d+)?$/.test(x))) return null;
  const lat=Number(latS),lon=Number(lonS),radius=Number(radiusS);
  if (!(lat>=-90&&lat<=90&&lon>=-180&&lon<=180&&radius>=1&&radius<=50)) return null;
  return {nearby:true, market, lat:Math.round(lat*100)/100,lon:Math.round(lon*100)/100,radius:Math.round(radius)};
}
/* FoodScan prices 71: evidence only. Every offer is a real, dated observation from a named source.
 * No estimates, category benchmarks, chain multipliers or scraped name matches. Missing prices stay missing.
 * Freshness: current <= 7 days (only these can be "the cheapest"), older 8-90 days, historical > 90 days.
 * Greece and elsewhere are kept apart: an observation outside Greece is never shown as a Greek shelf price. */
/* 101 per-source freshness ("current" = may rank as the cheapest):
 *   - a shop's own product page read live at scan time: current (today);
 *   - a stored web-shop price whose live check failed or was not possible: never current ("last seen", see fsShopSeedTrusted);
 *   - official observatory prices (posokanei.gov.gr): current for 7 days;
 *   - Open Prices with a receipt / shelf-photo proof: current for 30 days, with its age shown; without a proof: never ranked;
 *   - licensed feeds and mandated price files (D1, per-country registry): current for 7 days. */
const FS_PRICE_CURRENT_DAYS = 7, FS_PRICE_OLDER_DAYS = 90, FS_PRICE_PROOF_CURRENT_DAYS = 30;
const FS_PRICE_RESTRICTED_PROMOS = ['LOYALTY_PROGRAM','QUANTITY','PICK_IT_YOURSELF','EXPIRES_SOON','SECOND_HAND'];
/** 94: a shop's product page, not its home, search, cart or account page (those prove nothing about one product). */
function fsPriceProductPage(url) {
  let u; try { u = new URL(String(url||'')); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const p = u.pathname.replace(/\/+$/, '');
  if (!p && !u.search) return false;
  if (/^\/(?:el|en|gr|home|index\.(?:html?|php))?$/i.test(p) && !/(?:product_id|sku|id|code|gtin)=/i.test(u.search)) return false;
  if (/(?:^|[?&])(?:q|s|search|query|keyword)=/i.test(u.search) && !/(?:product_id|sku|id|code|gtin)=/i.test(u.search)) return false;
  return !/(?:^|\/(?:el|en|gr))\/(?:search|catalogsearch|cart|checkout|login|account|contact|about|terms|privacy)(?:\/|$)/i.test(p);
}
function fsPriceFreshness(age, currentDays = FS_PRICE_CURRENT_DAYS) { return age <= currentDays ? 'current' : age <= FS_PRICE_OLDER_DAYS ? 'older' : 'historical'; }
/** Country of an Open Prices location, from its own address fields only. A Greek-language shop name is not evidence
 *  of Greece: Σκλαβενίτης, Lidl and others trade in Cyprus too (Open Prices has Λεμεσός observations). */
function fsPriceLocationCountry(location) {
  const code = fsPriceText(location?.osm_address_country_code || location?.country_code, 8).toUpperCase();
  if (code === 'GR' || code === 'EL') return 'GR';
  if (/^[A-Z]{2}$/.test(code)) return code;
  const country = fsPriceText(location?.osm_address_country, 60).toLowerCase();
  if (/^(?:greece|hellas|ελλάδα|ελλαδα|ελλάς)$/.test(country)) return 'GR';
  if (/cyprus|κύπρος|κυπρος/.test(country)) return 'CY';
  return '';
}
const FS_ONLINE_GENERIC_TLD = new Set(['COM','ORG','NET','EDU','GOV','INT','IO','EU','CO','AI','ME','TV','GG','CC','LY','TO','IS','NU','FM','SH','SO','ST','TK','WS','APP','DEV','INFO','BIZ','XYZ']);
/** Unambiguous country + store host from an Open Prices ONLINE location's website_url (never guesses from .com/.eu/.io). */
function fsOnlineLocationMeta(location) {
  const raw = fsPriceText(location?.website_url || '', 200); if (!raw) return { country: '', store: '' };
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host.includes('.')) return { country: '', store: '' };
    const tld = host.split('.').at(-1).toUpperCase();
    const country = /^[A-Z]{2}$/.test(tld) && !FS_ONLINE_GENERIC_TLD.has(tld) ? (tld === 'UK' ? 'GB' : tld === 'EL' ? 'GR' : tld) : '';
    return { country, store: host };
  } catch { return { country: '', store: '' }; }
}
function fsPriceProof(item) {
  const p = item?.proof;
  if (p?.draft === true) return false;
  return p && typeof p.type === 'string' && /^[A-Z_]{3,30}$/.test(p.type.trim().toUpperCase()) ? p.type.trim().toUpperCase() : null;
}
/** Pack size from a label quantity: "450 g" -> {amount:0.45, unit:'kg'}; "6 x 330 ml" -> {amount:1.98, unit:'l'}. Null when unclear. */
function fsPricePack(quantity, amount, unit) {
  const conv = (v, u) => { u = String(u||'').toLowerCase(); const n = Number(String(v).replace(',', '.'));
    if (!(n > 0)) return null;
    if (u === 'kg') return {amount:n, unit:'kg'}; if (u === 'g' || u === 'gr') return {amount:n/1000, unit:'kg'};
    if (u === 'l' || u === 'lt') return {amount:n, unit:'l'}; if (u === 'ml') return {amount:n/1000, unit:'l'}; if (u === 'cl') return {amount:n/100, unit:'l'};
    return null; };
  // 79: Greek unit words (γρ., λτ, μλ, κιλό) as written by Greek shops and labels; JS \b does not see Greek letters, hence the lookahead.
  const q = fsPriceText(quantity, 60).replace(/(\d)\s*(?:γραμμάρια|γραμ\.?|γρμ?\.?)(?![\p{L}])/giu, '$1g ').replace(/(\d)\s*(?:κιλά|κιλό|κιλ\.?)(?![\p{L}])/giu, '$1kg ')
    .replace(/(\d)\s*(?:λίτρα|λίτρο|λιτ\.?|λτ\.?)(?![\p{L}])/giu, '$1l ').replace(/(\d)\s*(?:μλ\.?)(?![\p{L}])/giu, '$1ml ');
  const multi = q.match(/(\d{1,3})\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|cl|lt|l)\b/i);
  let out = multi ? conv(multi[2], multi[3]) : null;
  if (out) out = {amount:out.amount*Number(multi[1]), unit:out.unit};
  // 103: the count written after the size ("330 ml x 6", "10gr x 200τμχ", "30ml x2") was read as one piece
  if (!out) { const rev = q.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|cl|lt|l)\s*[x×*]\s*(\d{1,3})(?![\d.,]|\s*(?:cm|mm|kg|gr|g|ml|cl|lt|l)\b)/i); const one = rev ? conv(rev[1], rev[2]) : null; if (one) out = {amount:one.amount*Number(rev[3]), unit:one.unit}; }
  if (!out) { const one = q.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|cl|lt|l)\b/i); if (one) out = conv(one[1], one[2]); }
  if (!out && amount != null) out = conv(amount, unit);
  if (!out || out.amount < 0.005 || out.amount > 50) return null;
  return {amount:Math.round(out.amount*10000)/10000, unit:out.unit};
}
/** 103: the daily refresh wrote the observatory's archive link without its date (".../data//posokanei-.json", a dead link on every observatory
 *  price). The link is rebuilt from the snapshot date the seed carries; a seed with neither falls back to the source's own page. */
function fsSeedArchive(id, source) {
  const a = String(source?.archive || '');
  if (id !== 'posokanei') return a;
  if (a === 'https://posokanei.gov.gr/' || /\/data\/\d{4}\/posokanei-\d{4}-\d{2}-\d{2}\.json$/.test(a)) return a;
  const d = String(source?.snapshot || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `https://raw.githubusercontent.com/spyrosavl/posokanei/main/data/${d.slice(0, 4)}/posokanei-${d}.json` : '';
}
function fsPriceUnit(offer, pack) {
  if (offer.basis === 'kg' || offer.basis === 'l') return {unitPrice:offer.price, unitBasis:offer.basis};
  if (offer.basis === 'item' && pack) return {unitPrice:Math.round(offer.price/pack.amount*100)/100, unitBasis:pack.unit};
  return {unitPrice:null, unitBasis:null};
}
function fsPriceNormalizeOpen(item, code, scope, now=Date.now()) {
  if (!item || (item.type && item.type !== 'PRODUCT')) return null;
  const itemCode = item.product_code ?? item.product?.code;
  if (!itemCode || fsPriceKey(itemCode) !== fsPriceKey(code)) return null;
  // 83: any ISO 4217 currency. The offer keeps its own currency; nothing is converted.
  const currency = /^[A-Z]{3}$/.test(String(item.currency || '')) ? String(item.currency) : null;
  if (!currency) return null;
  if (item.duplicate_of !== null && item.duplicate_of !== undefined) return null;
  const id = Number(item.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const price = fsPriceNumber(item.price);
  if (price === null || !(price > 0 && price < fsPriceCeiling(currency))) return null;
  const dateStr = fsPriceISO(item.date);
  const home = scope.market || FS_MARKET_DEFAULT;
  const location = item.location || {};
  const online = location.type === 'ONLINE' ? fsOnlineLocationMeta(location) : null;
  const countryCode = location.type === 'ONLINE' ? (fsPriceLocationCountry(location) || online?.country || '') : fsPriceLocationCountry(location);
  const inMarket = countryCode === home;
  const age = fsPriceAge(dateStr, now, countryCode || home);
  if (age === null || age < 0 || age > 1825) return null; // 78: future-dated observations are rejected, not clamped
  const proofType = fsPriceProof(item);
  if (proofType === false) return null;
  const rawName = fsPriceText(location.osm_brand || location.osm_name || item.location_osm_name || online?.store || '', 100);
  if (!rawName) return null;
  const lat = fsPriceNumber(location.osm_lat), lon = fsPriceNumber(location.osm_lon);
  if (scope.nearby && (!inMarket || lat===null || lon===null || fsPriceDistanceKm(scope.lat,scope.lon,lat,lon)>scope.radius)) return null;
  const retailer = fsPriceRetailer(rawName, inMarket ? home : countryCode || home);
  const basis = item.price_per === 'KILOGRAM' || item.price_per === 'KG' ? 'kg' : item.price_per === 'LITER' || item.price_per === 'L' ? 'l' : 'item';
  const discountType = fsPriceText(item.discount_type, 50).toUpperCase();
  const discounted = item.price_is_discounted === true || Boolean(discountType);
  const regular = fsPriceNumber(item.price_without_discount);
  // 101: per-source freshness. An Open Prices observation with a receipt or shelf-photo proof stays 'current' for up to
  // FS_PRICE_PROOF_CURRENT_DAYS (30) days, with its age always shown; without a proof it never ranks anyway.
  const currentDays = proofType ? FS_PRICE_PROOF_CURRENT_DAYS : FS_PRICE_CURRENT_DAYS;
  const freshness = fsPriceFreshness(age, currentDays);
  const conditional = FS_PRICE_RESTRICTED_PROMOS.includes(discountType);
  const file = String(item.proof?.file_path || '');
  const currencies = fsMarketCurrencies(home);
  return {
    id:'op:'+id, barcode:code, price:Math.round(price*100)/100,
    regularPrice:discounted && regular!==null && regular>price ? Math.round(regular*100)/100 : null,
    currency, basis, date:dateStr, ageDays:age, validUntil:null, freshness, currentDays,
    // 78: only observations with a proof (receipt / shelf photo) rank; unproven ones are listed, never "the cheapest".
    // 83: and only in the shopper's own market and that market's currency (the final currency check for countries without a known currency is in fsPriceBuildPayload).
    rankingEligible:inMarket && (!currencies || currencies.includes(currency)) && freshness === 'current' && basis === 'item' && !conditional && Boolean(proofType),
    countryCode:countryCode || 'unknown', market:countryCode || 'unknown',
    retailer:retailer.label, retailerId:retailer.known ? retailer.id : 'other',
    storeName:fsPriceText(location.osm_name || rawName, 120), storeId:(Number(location.id ?? item.location_id) > 0 ? 'op-location:'+Number(location.id ?? item.location_id) : 'op-price:'+id),
    storeScope:location.type==='ONLINE' ? 'online' : 'branch',
    city:fsPriceText(location.osm_address_city || '', 60),
    discounted, discountType, offerConditions:conditional ? discountType : '',
    proofType, source:'Open Prices', sourceKind:'community', sourceLicense:'ODbL',
    sourceURL:`https://prices.openfoodfacts.org/prices/${id}`,
    proofURL:/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(file) ? `https://prices.openfoodfacts.org/img/${file}` : null,
    latitude:lat, longitude:lon,
    productName:fsPriceText(item.product?.product_name || '', 120),
    productQuantity:fsPriceText(item.product?.quantity || '', 40),
    productAmount:fsPriceNumber(item.product?.product_quantity), productAmountUnit:fsPriceText(item.product?.product_quantity_unit || '', 4),
  };
}
function fsPriceNormalizeLicensed(row, code, scope, now=Date.now()) {
  const official=FS_GR_SOURCES[row?.source_id];
  if (official) { const o=fsGrOffer(official, code, fsPriceText(row.retailer_id,50), Number(row.price_cents)/100, fsPriceISO(row.observed_at), row.discounted===1, now);
    if (!o) return null;
    const out={...o, id:official.prefix+fsPriceText(row.offer_key,180), fetchedAt:fsPriceStamp(row.updated_at), origin:'d1'};
    if (official.kind==='retailer') {
      // Web-shop rows (written by the cron Worker): the product page the price was read from, and the shop's crossed-out price.
      const shop=fsPriceSourceURL(row.source_url), reg=row.regular_price_cents ? Number(row.regular_price_cents)/100 : null;
      const regular=reg!==null&&reg>o.price ? Math.round(reg*100)/100 : null;
      Object.assign(out,{regularPrice:regular, discounted:regular!==null||o.discounted, discountType:regular!==null||o.discounted?'SALE':'', match:'barcode', evidenceURL:official.url,
        sourceURL:shop && shop.startsWith(official.url.replace(/\/$/,'')) ? shop : official.url});
    }
    return out; }
  if (!row || fsPriceKey(String(row.barcode||''))!==fsPriceKey(code)) return null;
  const date=fsPriceISO(row.observed_at),age=fsPriceAge(date,now);
  if (age===null || age<0 || age>FS_PRICE_OLDER_DAYS) return null; // 78: future-dated feed rows are rejected
  const today=fsPriceToday(now);
  const expiration=row.valid_until ? fsPriceISO(row.valid_until):null;
  const expired=Boolean(row.valid_until && (!expiration || expiration < today));
  const price=Number(row.price_cents)/100;
  if (!Number.isFinite(price)||price<=0||price>10000) return null;
  const lat=fsPriceNumber(row.latitude),lon=fsPriceNumber(row.longitude);
  if (scope.nearby && row.store_scope==='branch' && (lat===null||lon===null||fsPriceDistanceKm(scope.lat,scope.lon,lat,lon)>scope.radius)) return null;
  const basis=['item','kg','l'].includes(row.price_basis)?row.price_basis:'item';
  const conditional=row.discount_type==='LOYALTY_PROGRAM'||row.discount_type==='QUANTITY';
  const freshness=expired?'expired':fsPriceFreshness(age);
  const regular=row.regular_price_cents ? Number(row.regular_price_cents)/100 : null;
  return {
    id:'lf:'+fsPriceText(row.offer_key,180),barcode:code,price,regularPrice:regular!==null&&regular>price?regular:null,
    // 101: rows of the per-country registry carry their own country and currency (HU/HUF, IL/ILS, HR/EUR); a chain's price RANGE
    // (rank_ok = 0: its stores charge different prices) is listed with its range and never ranked as the cheapest.
    currency:/^[A-Z]{3}$/.test(String(row.currency||''))?row.currency:'EUR',basis,date,ageDays:age,validUntil:expiration,freshness,
    rankingEligible:freshness==='current'&&basis==='item'&&!conditional&&Number(row.rank_ok??1)!==0,
    countryCode:/^[A-Z]{2}$/.test(String(row.country_code||''))?row.country_code:'GR',market:/^[A-Z]{2}$/.test(String(row.country_code||''))?row.country_code:'GR',
    ...(Number(row.price_max_cents)>Number(row.price_cents)?{priceRange:{low:price,high:Number(row.price_max_cents)/100,stores:Number(row.stores_n)||null}}:{}),
    ...(Number(row.stores_n)>0?{storesSampled:Number(row.stores_n)}:{}),
    match:'barcode',
    retailer:fsPriceText(row.retailer,100),retailerId:fsPriceText(row.retailer_id,50),storeName:fsPriceText(row.store_name,120),
    storeId:'licensed:'+fsPriceText(row.store_id,100),storeScope:row.store_scope,city:fsPriceText(row.city,60),
    discounted:row.discounted===1,discountType:fsPriceText(row.discount_type,50),offerConditions:fsPriceText(row.offer_conditions,140),
    proofType:'RETAILER_FEED',source:fsPriceText(row.source_label,80),sourceKind:'licensed',sourceLicense:fsPriceText(row.license_ref,120),
    sourceURL:fsPriceSourceURL(row.source_url),proofURL:null,latitude:lat,longitude:lon,
  };
}
/** One row per store, pack comparability and price basis: the most recent observation wins; unresolved same-day price conflicts are flagged and excluded from ranking and statistics. */
/** An ISO timestamp the cron Worker or a seed file recorded when it read the price ("fetched at"), or null. */
function fsPriceStamp(v) { const t=Date.parse(String(v||'')); return Number.isFinite(t) && t>Date.parse('2024-01-01') && t<Date.now()+86400000 ? new Date(t).toISOString() : null; }
function fsPriceDeduplicate(items) {
  const buckets=new Map();
  for(const o of items){
    const key=[o.storeId,o.basis,o.packMismatch?'other':'same'].join('|');
    const old=buckets.get(key);
    if(!old){buckets.set(key,{...o});continue;}
    if(o.date>old.date) buckets.set(key,{...o,earlierObservations:(old.earlierObservations||0)+1});
    else if(o.date===old.date && o.fetchedAt && old.fetchedAt && o.fetchedAt!==old.fetchedAt) buckets.set(key,{...(o.fetchedAt>old.fetchedAt?o:old),earlierObservations:(old.earlierObservations||0)+1});
    else if(o.date===old.date && (o.price!==old.price || old.conflictingEvidence)) {
      const prices=[...new Set([...(old.conflictingPrices||[old.price]),o.price])].sort((a,b)=>a-b);
      if(prices.length>1) buckets.set(key,{...(o.price<old.price?o:old),rankingEligible:false,conflictingEvidence:true,conflictingPrices:prices,earlierObservations:(old.earlierObservations||0)+1});
      else old.earlierObservations=(old.earlierObservations||0)+1;
    }
    else old.earlierObservations=(old.earlierObservations||0)+1;
  }
  return [...buckets.values()].sort(fsPriceOrder);
}
function fsPriceOrder(a,b){
  return Number(b.rankingEligible)-Number(a.rankingEligible) || (a.rankingEligible ? a.price-b.price : 0) || b.date.localeCompare(a.date) || a.price-b.price;
}

const FS_PRICE_SCHEMA = `CREATE TABLE IF NOT EXISTS foodscan_price_offers (
 offer_key TEXT PRIMARY KEY, barcode TEXT NOT NULL, retailer_id TEXT NOT NULL, retailer TEXT NOT NULL,
 store_id TEXT NOT NULL, store_name TEXT NOT NULL, store_scope TEXT NOT NULL, city TEXT NOT NULL DEFAULT '',
 latitude REAL, longitude REAL, price_cents INTEGER NOT NULL, regular_price_cents INTEGER,
 price_basis TEXT NOT NULL DEFAULT 'item', discounted INTEGER NOT NULL DEFAULT 0, discount_type TEXT NOT NULL DEFAULT '',
 offer_conditions TEXT NOT NULL DEFAULT '', observed_at TEXT NOT NULL, valid_until TEXT,
 source_id TEXT NOT NULL, source_label TEXT NOT NULL, source_url TEXT NOT NULL, license_ref TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 country_code TEXT NOT NULL DEFAULT 'GR', currency TEXT NOT NULL DEFAULT 'EUR', rank_ok INTEGER NOT NULL DEFAULT 1, price_max_cents INTEGER, stores_n INTEGER
);`;
const FS_PRICE_INDEX = 'CREATE INDEX IF NOT EXISTS foodscan_price_barcode ON foodscan_price_offers (barcode, observed_at DESC);';
async function fsPriceLicensedOffers(env, code, scope) {
  if (!env?.FOODSCAN_PRICES_DB) return {status:'disabled',reason:'not_configured',items:[]};
  try {
    const db=env.FOODSCAN_PRICES_DB, since=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
    const result=await db.prepare('SELECT * FROM foodscan_price_offers WHERE barcode = ? AND observed_at >= ? ORDER BY observed_at DESC LIMIT 150').bind(fsPriceKey(code),since).all();
    // FoodScan 74: the cron Worker records every price change it sees (old -> new, both dated). Attach the latest one per offer.
    let changes=new Map();
    try { const c=await db.prepare('SELECT offer_key, old_cents, new_cents, old_observed_at, new_observed_at, detected_at FROM foodscan_price_changes WHERE barcode = ? AND detected_at >= ? ORDER BY detected_at DESC LIMIT 100').bind(fsPriceKey(code),since).all();
      for (const r of c?.results||[]) if (!changes.has(r.offer_key)) changes.set(r.offer_key,r); } catch {}
    const items=(result?.results||[]).map(r=>{ const o=fsPriceNormalizeLicensed(r,code,scope); if(!o)return null; const ch=changes.get(r.offer_key);
      if (ch && Number(ch.new_cents)===Number(r.price_cents) && Number(ch.old_cents)>0) o.priceChange={from:Number(ch.old_cents)/100, to:Number(ch.new_cents)/100, fromDate:fsPriceISO(ch.old_observed_at), toDate:fsPriceISO(ch.new_observed_at), detectedAt:fsPriceStamp(ch.detected_at)};
      return o; }).filter(Boolean);
    return {status:items.length?'ok_with_data':'ok_empty',items};
  } catch {
    return {status:'unavailable',items:[],reason:'database_not_ready'};
  }
}
/** Batched D1 licensed offers for /api/prices/peek (one query for all barcodes). */
async function fsPriceLicensedBatch(env, codes, scope) {
  const out = new Map(), db = env?.FOODSCAN_PRICES_DB;
  const keys = [...new Set((codes || []).map(fsPriceKey))];
  if (!db || !keys.length) return out;
  try {
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const res = await db.prepare(`SELECT * FROM foodscan_price_offers WHERE barcode IN (${keys.map(() => '?').join(',')}) AND observed_at >= ? ORDER BY observed_at DESC LIMIT 300`).bind(...keys, since).all();
    for (const r of res?.results || []) {
      const k = fsPriceKey(String(r.barcode || ''));
      const o = fsPriceNormalizeLicensed(r, k.replace(/^0+(?=\d{8,})/, '') || k, scope);
      if (o) (out.get(k) || out.set(k, []).get(k)).push(o);
    }
  } catch {}
  return out;
}
const fsPriceBuckets=new Map();
function fsPriceCanFetch(ip) {
  const now=Date.now();
  const xs=(fsPriceBuckets.get(ip)||[]).filter(at=>at>now-60000);
  if(xs.length>=60) return false;
  xs.push(now);fsPriceBuckets.set(ip,xs);
  if(fsPriceBuckets.size>2500) for(const [key,arr] of fsPriceBuckets) if(arr.at(-1)<now-60000)fsPriceBuckets.delete(key);
  return true;
}
function fsPriceJson(data,status=200, extra={}) {
  return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-FoodScan-Version':FS_PRICE_VERSION,...extra}});
}
function fsPriceValidateImportRecord(rec,source) {
  if(!rec||typeof rec!=='object'||Array.isArray(rec))return null;
  const barcode=String(rec.barcode||'').trim();
  if(!fsPriceValidBarcode(barcode))return null;
  const retailer=FS_PRICE_CHAINS.find(x=>x[0]===rec.retailer_id);
  if(!retailer)return null;
  const scope=rec.store_scope==='national'?'national':rec.store_scope==='branch'?'branch':null;
  const storeId=fsPriceText(rec.store_id,80),storeName=fsPriceText(rec.store_name,120);
  if(!scope||!storeId||!storeName)return null;
  const fullStoreId=retailer[0]+':'+storeId;
  const price=fsPriceNumber(rec.price);
  if(price===null||price<0.01||price>10000)return null;
  const observed=fsPriceISO(rec.observed_at);
  const age=fsPriceAge(observed);
  if(age===null||age<0||age>30)return null;
  const until=rec.valid_until==null ? null:fsPriceISO(rec.valid_until);
  if(rec.valid_until!=null && (!until||until<observed))return null;
  const basis=['item','kg','l'].includes(rec.basis)?rec.basis:null;
  if(!basis)return null;
  const discountType=rec.discount_type==null?'':fsPriceText(rec.discount_type,40);
  const allowed=['','SALE','LOYALTY_PROGRAM','QUANTITY','SEASONAL','OTHER'];
  if(!allowed.includes(discountType))return null;
  const discounted=Boolean(discountType),regular=rec.regular_price==null?null:fsPriceNumber(rec.regular_price);
  if(regular!==null && (regular<price||regular>10000))return null;
  const lat=rec.latitude==null?null:fsPriceNumber(rec.latitude),lon=rec.longitude==null?null:fsPriceNumber(rec.longitude);
  if(scope==='branch' && (lat===null||lon===null||lat<34||lat>42||lon<19||lon>30))return null;
  const city=fsPriceText(rec.city,60),conditions=fsPriceText(rec.offer_conditions,140);
  if((discountType==='LOYALTY_PROGRAM'||discountType==='QUANTITY')&&!conditions)return null;
  const sourceUrl=fsPriceSourceURL(rec.source_url);
  if(!sourceUrl)return null;
  const recordKey=[source.id,fsPriceKey(barcode),fullStoreId,basis,discountType].join('|');
  return {offer_key:recordKey,barcode:fsPriceKey(barcode),retailer_id:retailer[0],retailer:retailer[1],store_id:fullStoreId,store_name:storeName,
    store_scope:scope,city,latitude:lat,longitude:lon,price_cents:Math.round(price*100),regular_price_cents:regular===null?null:Math.round(regular*100),
    price_basis:basis,discounted:discounted?1:0,discount_type:discountType,offer_conditions:conditions,observed_at:observed,
    valid_until:until,source_id:source.id,source_label:source.label,source_url:sourceUrl,license_ref:source.license,
    updated_at:new Date().toISOString()};
}
function fsPriceSameOrigin(request) {
  const url=new URL(request.url), origin=request.headers.get('Origin');
  if(origin&&origin!==url.origin)return false;
  return request.headers.get('Sec-Fetch-Site')!=='cross-site';
}
/** Constant-time check of "Authorization: Bearer <FOODSCAN_PRICES_ADMIN_TOKEN>" (at least 32 characters). */
async function fsPriceAdminOk(request, env) {
  const secret = String(env?.FOODSCAN_PRICES_ADMIN_TOKEN || ''); if (secret.length < 32) return false;
  const bearer = request.headers.get('Authorization') || '', given = bearer.startsWith('Bearer ') ? bearer.slice(7) : '';
  const d = async v => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const [a, b] = await Promise.all([d(given), d(secret)]); let x = 0; for (let i = 0; i < a.length; i++) x |= a[i] ^ b[i];
  return Boolean(given) && x === 0;
}
async function fsPriceAdminImport(request,env) {
  if(request.method!=='POST')return fsPriceJson({error:'method_not_allowed'},405,{Allow:'POST'});
  if(!env?.FOODSCAN_PRICES_DB||!env?.FOODSCAN_PRICES_ADMIN_TOKEN || String(env.FOODSCAN_PRICES_ADMIN_TOKEN).length<32) return fsPriceJson({error:'import_not_configured'},503);
  const bearer=request.headers.get('Authorization')||'';
  const given=bearer.startsWith('Bearer ')?bearer.slice(7):'';
  const d=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [a,b]=await Promise.all([d(given),d(String(env.FOODSCAN_PRICES_ADMIN_TOKEN))]);
  let x=0; for(let i=0;i<a.length;i++)x|=a[i]^b[i];
  if(!given||x!==0)return fsPriceJson({error:'unauthorized'},401);
  if(Number(request.headers.get('Content-Length')||0)>180000)return fsPriceJson({error:'too_large'},413);
  let text;
  try{ text=await boundedRequest(request,360000);if(text.length>180000)throw new Error('large');}catch{return fsPriceJson({error:'too_large'},413);} // 108.6: stops reading past the cap
  let body;try{body=JSON.parse(text);}catch{return fsPriceJson({error:'bad_json'},400);}
  if(!body||!Array.isArray(body.records)||body.records.length<1||body.records.length>100)return fsPriceJson({error:'invalid_batch'},400);
  const source={id:fsPriceText(body.source_id,60),label:fsPriceText(body.source_label,80),license:fsPriceText(body.license_ref,120)};
  if(!/^[a-z0-9_-]{3,60}$/.test(source.id)||!source.label||source.license.length<6 || body.rights_confirmed!==true)
    return fsPriceJson({error:'rights_confirmation_required'},400);
  const records=body.records.map(r=>fsPriceValidateImportRecord(r,source));
  if(records.some(x=>!x))return fsPriceJson({error:'invalid_record',invalidIndices:records.map((r,i)=>r?null:i).filter(i=>i!==null)},400);
  const query=`INSERT INTO foodscan_price_offers (offer_key,barcode,retailer_id,retailer,store_id,store_name,store_scope,city,latitude,longitude,price_cents,regular_price_cents,price_basis,discounted,discount_type,offer_conditions,observed_at,valid_until,source_id,source_label,source_url,license_ref,updated_at)
 VALUES (${Array(23).fill('?').join(',')}) ON CONFLICT(offer_key) DO UPDATE SET price_cents=excluded.price_cents,regular_price_cents=excluded.regular_price_cents,
 discounted=excluded.discounted,offer_conditions=excluded.offer_conditions,observed_at=excluded.observed_at,valid_until=excluded.valid_until,source_url=excluded.source_url,license_ref=excluded.license_ref,updated_at=excluded.updated_at
 WHERE excluded.observed_at >= foodscan_price_offers.observed_at`;
  try{
    await env.FOODSCAN_PRICES_DB.batch(records.map(row=>env.FOODSCAN_PRICES_DB.prepare(query).bind(...[
      row.offer_key,row.barcode,row.retailer_id,row.retailer,row.store_id,row.store_name,row.store_scope,row.city,row.latitude,row.longitude,row.price_cents,row.regular_price_cents,row.price_basis,row.discounted,row.discount_type,row.offer_conditions,row.observed_at,row.valid_until,row.source_id,row.source_label,row.source_url,row.license_ref,row.updated_at])));
    return fsPriceJson({ok:true,accepted:records.length,source:source.label});
  }catch {return fsPriceJson({error:'database_not_ready'},503);}
}
/** Open Prices, newest first. All spellings of the code are asked at once. "unavailable" means the source did not answer:
 *  it is never reported as "no prices".
 *  83: a popular product has thousands of observations from dozens of countries, so the newest 300 may hold none from the shopper's
 *  own country. The shopper's market is therefore asked for FIRST (a country filter, up to 200 newest), next to the newest 100 of the
 *  world (for "seen elsewhere"). If the API rejects the filter (4xx) the answer falls back to the plain newest-300 read of 82. Every
 *  observation is checked again here (country, currency, date, proof), whichever way it was fetched. */
/* ===== 87: Open Prices daily snapshot + live delta =====
 * The daily refresh job reads the official Open Prices dumps (prices.openfoodfacts.org/data/, ODbL) and publishes per-barcode shards to the
 * `prices-data` branch (price-refresh/tools/build-open-prices.mjs): every observation of the last 120 days with its store, proof and pack, and the
 * CUTOFF (the newest `created` time in the dump). A lookup reads the barcode's shard and asks the live API only for what was created after the
 * cutoff, for all barcode variants in ONE request (`product_code__in`, `created__gte`; both checked against the live API on 5 Nov 2026).
 * The snapshot answers alone when the API is slow or down; a missing or stale (over 8 days) snapshot falls back to the full live read. */
const FS_OP_SHARDS = 256, FS_OP_MAX_AGE = 8 * 864e5;
const fsOpShardId = code => String(Number(fsPriceKey(code).slice(-6)) % FS_OP_SHARDS).padStart(3, '0');
function fsOpShard(request, env, code) {
  const base = fsV80Base(env); if (!base) return Promise.resolve(null);
  const id = fsOpShardId(code);
  return fsV80Cached(new URL(request?.url || 'https://food-scan.gearuptofit.com').origin + '|op|' + base + '|' + id, async () => {
    const d = await fsRemoteJSON(env, 'op/' + id + '.json', 2 * 1024 * 1024); if (!d) throw new Error('op_shard_unverified'); // 101: signed + hashed
    if (d?.schema !== 1 || !d.products || !d.locations || !Number.isFinite(Date.parse(d.cutoff))) throw new Error('op_shard_invalid');
    return d;
  }).catch(() => null);
}
/** Snapshot rows -> the shape the live API returns, so fsPriceNormalizeOpen checks both the same way. */
function fsOpItems(shard, codes) {
  const out = [];
  for (const c of new Set(codes.map(fsPriceKey))) {
    const e = shard.products[c]; if (!e || !Array.isArray(e.o)) continue;
    const m = Array.isArray(e.m) ? e.m : null;
    for (const o of e.o) {
      if (!Array.isArray(o) || o.length < 12) continue;
      const l = shard.locations[o[10]] || [];
      out.push({id:o[0], type:'PRODUCT', product_code:c, price:o[1], currency:o[2], date:o[3], price_per:o[4] === 'K' ? 'KILOGRAM' : o[4] === 'L' ? 'LITER' : null,
        price_is_discounted:o[5] === 1, price_without_discount:o[6], discount_type:o[7] || null, duplicate_of:null, created:o[11], location_id:o[10],
        location:{id:o[10], type:l[0] || 'OSM', osm_address_country_code:l[1] || '', osm_address_country:l[2] || '', osm_brand:l[3] || '', osm_name:l[4] || '', osm_address_city:l[5] || '', osm_lat:l[6], osm_lon:l[7], website_url:l[8] || ''},
        proof:o[8] ? {type:o[8], file_path:o[9] || '', draft:false} : null,
        product:m ? {product_name:m[0], quantity:m[1], product_quantity:m[2], product_quantity_unit:m[3]} : null});
    }
  }
  return out;
}
async function fsPriceOpenOffers(code, scope, env, request, opts = {}) {
  const snap = await fsOpShard(request, env, code);
  if (snap && Date.now() - Date.parse(snap.cutoff) < FS_OP_MAX_AGE) return fsOpWithDelta(code, scope, env, request, snap, opts);
  return fsPriceOpenLive(code, scope, env, request);
}
async function fsOpWithDelta(code, scope, env, request, snap, opts = {}) {
  const site = request ? new URL(request.url).origin : 'https://food-scan.gearuptofit.com';
  const contact = typeof contactFor === 'function' ? contactFor(env, site) : 'https://food-scan.gearuptofit.com/how/';
  const codes = [...new Set([String(code).trim(), String(code).replace(/^0+/, ''), String(code).padStart(13, '0')])].filter(c => /^\d{8,14}$/.test(c));
  const headers = {'Accept':'application/json','User-Agent':`FoodScan/${FS_PRICE_VERSION} (${contact})`};
  const snapAge = Date.now() - Date.parse(snap.cutoff);
  const deltaMs = opts?.quick && snapAge < 48 * 3600e3 ? 650 : 3500;
  const delta = async n => {
    try {
      const res = await fetch(`${FS_PRICE_UPSTREAM}?product_code__in=${codes.map(encodeURIComponent).join(',')}&created__gte=${encodeURIComponent(snap.cutoff)}&size=100&page=${n}&order_by=-date`, {headers, redirect:'follow', signal:AbortSignal.timeout(deltaMs)});
      if (!res.ok) return {status:res.status === 429 ? 'rate_limited' : 'unavailable', items:[]};
      const data = JSON.parse(await limitedText(res, 5000000)); // 108.6: read with a cap (same service as the 2.5 M-character page read below)
      return Array.isArray(data?.items) ? {status:'available', items:data.items, total:Number(data.total) || data.items.length} : {status:'unavailable', items:[]};
    } catch { return {status:'unavailable', items:[]}; }
  };
  const first = await delta(1);
  const live = first.status === 'available' && first.total > 100 ? [first, await delta(2)] : [first];
  const seen = new Set(), raw = [];
  for (const i of [...live.filter(r => r.status === 'available').flatMap(r => r.items), ...fsOpItems(snap, codes)]) if (i && !seen.has(i.id)) { seen.add(i.id); raw.push(i); }
  const items = raw.map(i => fsPriceNormalizeOpen(i, code, scope)).filter(Boolean);
  return {status:items.length ? 'ok_with_data' : 'ok_empty', items, inspected:raw.length, total:raw.length, via:first.status === 'available' ? 'snapshot+live' : 'snapshot',
    snapshotCutoff:snap.cutoff, liveSinceCutoff:first.status === 'available' ? first.total : null, ...(first.status !== 'available' ? {liveStatus:first.status} : {})};
}
async function fsPriceOpenLive(code, scope, env, request) {
  const site = request ? new URL(request.url).origin : 'https://food-scan.gearuptofit.com';
  const contact = typeof contactFor === 'function' ? contactFor(env, site) : 'https://food-scan.gearuptofit.com/how/';
  const codes = [...new Set([String(code).trim(), String(code).replace(/^0+/, ''), String(code).padStart(13, '0')])].filter(c => c.length >= 8 && c.length <= 14);
  const headers = {'Accept':'application/json','User-Agent':`FoodScan/${FS_PRICE_VERSION} (${contact})`};
  const page = async (candidate, n, extra = '') => {
    try {
      const res = await fetch(`${FS_PRICE_UPSTREAM}?product_code=${encodeURIComponent(candidate)}&size=100&page=${n}&order_by=-date${extra}`, {headers, redirect:'follow', signal:AbortSignal.timeout(4500)});
      if (res.status === 429) return {status:'rate_limited', items:[], httpStatus:429};
      if (!res.ok) return {status:'unavailable', items:[], httpStatus:res.status};
      let raw; try { raw = await limitedText(res, 5000000); } catch { return {status:'unavailable', items:[]}; } // 108.6: stop reading past the cap
      if (raw.length > 2500000) return {status:'unavailable', items:[]};
      const data = JSON.parse(raw);
      const list = Array.isArray(data?.items) ? data.items : null;
      return list ? {status:'available', items:list, total:Number(data.total)||list.length} : {status:'unavailable', items:[]};
    } catch { return {status:'unavailable', items:[]}; }
  };
  const read = async (candidate, extra, maxPages) => {
    const first = await page(candidate, 1, extra);
    if (first.status !== 'available' || !(first.total > first.items.length)) return first;
    const more = await Promise.all(Array.from({length:maxPages - 1}, (_, i) => i + 2).filter(n => (n - 1) * 100 < first.total).map(n => page(candidate, n, extra)));
    return {...first, items:[...first.items, ...more.filter(r => r.status === 'available').flatMap(r => r.items)], pages:1 + more.length};
  };
  // 84: the filters the Open Prices API REALLY has (checked in its source, open_prices/api/prices/filters.py): `currency` (exact), `date__gte`, and the nearby
  // trio `lat` + `lon` + `radius_km` (the server keeps only prices at locations within the radius). It has NO country filter: the 83 filter
  // `location__osm_address_country_code` was ignored by the API, so that read was a duplicate of the plain one. Every observation is still re-checked here.
  const since = new Date(Date.now() - FS_PRICE_OLDER_DAYS * 86400000).toISOString().slice(0, 10), cur = fsMarketCurrencies(scope.market || FS_MARKET_DEFAULT)?.[0];
  const recent = `&date__gte=${since}`;
  const focus = recent + (cur ? `&currency=${cur}` : '') + (scope.nearby ? `&lat=${scope.lat}&lon=${scope.lon}&radius_km=${scope.radius}` : '');
  const one = async candidate => {
    const [focused, world] = await Promise.all([read(candidate, focus, 2), read(candidate, recent, 1)]);
    if (focused.status === 'unavailable' && focused.httpStatus >= 400 && focused.httpStatus < 500) { // filters not understood: the plain newest-300 read
      const plain = await read(candidate, '', 3);
      return {...plain, focusedBy:'none'};
    }
    const answered = [focused, world].filter(r => r.status === 'available');
    if (!answered.length) return focused.status === 'rate_limited' || world.status === 'rate_limited' ? {status:'rate_limited', items:[], httpStatus:429} : (focused.httpStatus ? focused : world);
    return {status:'available', items:answered.flatMap(r => r.items), total:Math.max(...answered.map(r => r.total || 0)), focusedBy:focused.status === 'available' ? 'currency' : 'none'};
  };
  const results = await Promise.all(codes.map(one));
  const answered = results.filter(r => r.status === 'available');
  if (!answered.length) return {status:'unavailable', reason:results.some(r=>r.status==='rate_limited')?'rate_limited':(results.find(r=>r.httpStatus)?'http_'+results.find(r=>r.httpStatus).httpStatus:'network'), items:[], inspected:0};
  const seen = new Set(), raw = [];
  for (const r of answered) for (const i of r.items) if (!seen.has(i?.id)) { seen.add(i?.id); raw.push(i); }
  const items = raw.map(i => fsPriceNormalizeOpen(i, code, scope)).filter(Boolean);
  // 78: truthful health. 'ok_with_data' only when at least one usable observation survived validation.
  return {status:items.length?'ok_with_data':'ok_empty', items, inspected:raw.length, total:Math.max(...answered.map(r => r.total || 0))};
}
/** Name, brand and pack size only (for the label and per-kg maths). Never prices. */
/** The pack/identity fields FoodScan reads from a product record (bundled catalogue or Open Food Facts). */
function fsPricePickMeta(p) {
  return {
    name: fsPriceText(p.product_name_el || p.product_name || p.generic_name_el || p.generic_name || '', 120),
    brand: fsPriceText(String(p.brands || '').split(',')[0], 60),
    quantity: fsPriceText(p.quantity || '', 40),
    productAmount: fsPriceNumber(p.product_quantity), productAmountUnit: fsPriceText(p.product_quantity_unit || '', 4),
    nutriScore: /^[a-e]$/i.test(String(p.nutriscore_grade || '')) ? String(p.nutriscore_grade).toUpperCase() : null,
    image: fsPriceSourceURL(p.image_front_small_url || p.image_front_url || ''),
  };
}
/** The validated Open Food Facts product record (identity, quantity, grade). Never a price source. */
async function fsPriceOffRecord(code, request = null) {
  // 101: the product lookup of the same scan has usually just cached this record: reuse it (fresh or saved copy) instead of a
  // second Open Food Facts request, which doubled the load and hit its rate limit.
  try { const cache = globalThis.caches?.default; if (cache && request) { const origin = new URL(request.url).origin, k14 = String(code).padStart(14, '0');
    for (const k of [`${origin}/api/cache/${CACHE_SCHEMA}/product/${k14}`, `${origin}/api/cache/${CACHE_SCHEMA}/stale/product/${k14}`]) {
      const hit = await cache.match(new Request(k)); if (hit?.status === 200) { const b = await hit.json().catch(() => null); if (b?.product) return {...fsPricePickMeta(b.product), source:'open_food_facts', via:'product_cache'}; } } } } catch {}
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_el,brands,quantity,product_quantity,product_quantity_unit,nutriscore_grade,image_front_small_url`, {
    headers:{'Accept':'application/json','User-Agent':`FoodScan/${FS_PRICE_VERSION} (https://food-scan.gearuptofit.com)`}, signal:AbortSignal.timeout(2600)});
  if (!res.ok) return null;
  const p = (await res.json())?.product; return p ? {...fsPricePickMeta(p), source:'open_food_facts'} : null;
}
/** 78: product identity, quantity and grade come ONLY from here: the bundled catalogue, then Open Food Facts.
 *  (v77 read them from a hardcoded price index first, which mislabelled e.g. 5202336082308.) */
async function fsPriceLocalCatalogueMeta(request, env, code, localOnly = false) {
  const key = fsPriceKey(code);
  try {
    const m = await fs60Manifest(request, env, true);
    const bucket = String(Number(key.slice(-6)) % 32).padStart(2, '0');
    const index = await fs60ReadAsset(request, env, `codes-${bucket}.json`);
    if (index.revision === m.revision && index.codes?.[key]) {
      const data = await fs61Rows(request, env, m, [index.codes[key]]);
      const p = data.products.find(x => String(x.code).padStart(14, '0') === key);
      if (p) { const cat = {...fsPricePickMeta(p), source:'catalogue'};
        // The bundled catalogue sometimes omits the pack size; the validated Open Food Facts record may complete it (skipped on list peeks so lists stay fast and local).
        if (!localOnly && !cat.quantity && !cat.productAmount) { const off = await fsPriceOffRecord(code, request).catch(()=>null);
          if (off && (off.quantity || off.productAmount)) Object.assign(cat, {quantity:off.quantity, productAmount:off.productAmount, productAmountUnit:off.productAmountUnit, quantitySource:'open_food_facts'}); }
        return cat; }
    }
  } catch {}
  if (localOnly) return null;
  try { return await fsPriceOffRecord(code, request); } catch { return null; }
}

/* FoodScan 72/73: Greek prices from dated, public sources.
 *  - posokanei.gov.gr price observatory (Ministry of Development): daily national chain prices for ~10,000 products, no
 *    barcodes. A price reaches a barcode only through the link file (ingest/data/ean-posokanei-map-v3.json): links checked
 *    by a person ('h') plus automatic exact matches ('a': same brand, same pack size and unit count, all words and variants
 *    agree, one candidate only, same-week shelf prices consistent; measured 0 errors on the held-out hand-checked links).
 *    The offer says which ('reviewed' / 'auto-exact'). Every other barcode gets nothing from it.
 *  - e-katanalotis: barcode-keyed basket prices. The file has not changed since 16 Jun 2026, so they are history only.
 *  - bazaar-online.gr (v73): the chain's web shop prints the barcode next to the price; online price, dated, linked.
 *  Sources: the dated seed files below (built by ingest/scripts/import.mjs and ingest/scripts/bazaar.py) and, when
 *  configured, the D1 rows written by the daily ingest Worker. The newest dated price per chain wins. Prices are copied,
 *  never computed. */
const FS_GR_SEED_ROOT = '/assets/gr-prices-v72/';
const FS_GR_SOURCES = {
  posokanei:{prefix:'pk:', file:'posokanei-latest.json', store:'posokanei-national', source:'Παρατηρητήριο Τιμών · posokanei.gov.gr', proofType:'GOV_OBSERVATORY',
    url:'https://posokanei.gov.gr/', license:'Public-sector data (Law 4727/2020); daily archive github.com/spyrosavl/posokanei (MIT)'},
  ekatanalotis:{prefix:'ek:', file:'ekatanalotis-latest.json', store:'ekatanalotis', source:'e-katanalotis · Υπουργείο Ανάπτυξης', proofType:'GOV_BASKET',
    url:'https://e-katanalotis.gov.gr/', license:'Public-sector data (Law 4727/2020)'},
  // FoodScan 73: the chain's own web shop, which prints the barcode next to each price. Read politely from public category
  // pages that robots.txt allows (ingest/scripts/bazaar.py), cached, one request at a time. Online price, dated, linked.
  bazaar:{prefix:'bz:', file:'bazaar-eshop-latest.json', store:'eshop', source:'bazaar-online.gr · e-shop', proofType:'RETAILER_WEB', kind:'retailer',
    url:'https://www.bazaar-online.gr/', license:'Publicly displayed retailer price, quoted with link and date', chain:'bazaar', scope:'online', live:'microdata'},
  // FoodScan 74: lidl.gr product pages (robots.txt allows /p/; the sitemap lists them) carry the GTIN and one price in JSON-LD.
  // Lidl prices can differ by region; the site shows its default price, which is what is quoted.
  lidl:{prefix:'li:', file:'lidl-eshop-latest.json', store:'lidl-gr-web', source:'lidl.gr · τιμή ιστοσελίδας (προεπιλεγμένη περιοχή)', proofType:'RETAILER_WEB', kind:'retailer',
    url:'https://www.lidl.gr/', license:'Publicly displayed retailer price, quoted with link and date', chain:'lidl', scope:'online', live:'jsonld',
    // 79: lidl.gr now answers 301 to www.lidl-hellas.gr (same company, same /p/ pages, robots.txt allows /p/); only that hop is followed.
    liveHosts:['www.lidl.gr','www.lidl-hellas.gr']},
  // FoodScan 79: the Kritikos web shop (kritikos-sm.gr; robots.txt: Allow /). Its own product records carry the barcodes and the
  // price in cents. Read off-Workers by ingest/scripts/kritikos-seed.mjs (the shop's CDN may refuse Workers), sharded by barcode.
  // At scan time the product page is re-read once (live check); if that fails the dated seed price is shown with its date.
  kritikos:{prefix:'kr:', file:'kritikos-eshop-latest.json', store:'kritikos-eshop', source:'kritikos-sm.gr · τιμή e-shop', proofType:'RETAILER_WEB', kind:'retailer',
    url:'https://kritikos-sm.gr/', license:'Publicly displayed retailer price, quoted with link and date (price facts only; no shop texts or images)', chain:'kritikos', scope:'online', live:'next',
    // 79: OFF unless the operator sets FS_KRITIKOS=1. The shop's terms (kritikos-sm.gr/pages/oroi-xrhshs/, "Υποχρεώσεις Χρηστών")
    // forbid copying or any use of the site's content beyond the uses the site defines, so it may be switched on only with the
    // chain's written permission. Its seed files are not in the site zip (tools zip: optional/kritikos-seed/).
    optIn:'FS_KRITIKOS'},
};
const FS_GR_RETAILER_WEB = Object.keys(FS_GR_SOURCES).filter(id => FS_GR_SOURCES[id].kind === 'retailer');
/** 79: a source with optIn is read only when the operator has set that variable to '1' (needs the owner's permission). */
const fsGrEnabled = (id, env) => !FS_GR_SOURCES[id]?.optIn || String(env?.[FS_GR_SOURCES[id].optIn] ?? '') === '1';
const fsGrFiles = new Map();
function fsGrSeedFile(request, env, key, file, check) {
  if (!fsGrFiles.has(key)) {
    const task = (async () => {
      const res = await env.ASSETS.fetch(new Request(new URL(FS_GR_SEED_ROOT + file, request.url)));
      if (!res.ok) throw new Error('seed_missing');
      const raw = await limitedText(res, 6 * 1024 * 1024).catch(() => { throw new Error('seed_too_large'); }); if (raw.length > 3 * 1024 * 1024) throw new Error('seed_too_large');
      const data = JSON.parse(raw); if (!check(data)) throw new Error('seed_invalid');
      return data;
    })();
    fsGrFiles.set(key, task); task.catch(() => { if (fsGrFiles.get(key) === task) fsGrFiles.delete(key); });
  }
  return fsGrFiles.get(key);
}
/** 79: one source's seed. A sharded seed (Kritikos, ~19k barcodes) is a small manifest plus 100 shards named by the last two
 *  digits of the 14-digit barcode, so a scan parses ~50 KB instead of megabytes. With a code, the shard is merged in. */
async function fsGrSeedV79(request, env, id, code=null) {
  const def = FS_GR_SOURCES[id]; if (!def || !env?.ASSETS) return null;
  const origin = new URL(request.url).origin;
  try {
    const man = await fsGrSeedLegacy(request, env, id);
    if (!man) return null;
    if (!man.sharded || code === null) return man;
    const shard = fsPriceKey(code).slice(-2), dir = /^[a-z0-9-]+\/$/.test(man.sharded) ? man.sharded : null; if (!dir) return null;
    const part = await fsGrSeedFile(request, env, origin + '|' + id + '|' + shard, dir + shard + '.json',
      d => d?.schema === 2 && d.products && Array.isArray(d.rows) && d.source?.snapshot === man.source.snapshot).catch(e => (e.message === 'seed_missing' ? {products:{}, rows:[]} : null));
    if (!part) return null;
    return {...man, products:part.products, rows:part.rows};
  } catch { return null; }
}
function fsGrSeedLegacyV79(request, env, id) {
  const def = FS_GR_SOURCES[id]; if (!def || !env?.ASSETS) return Promise.resolve(null);
  const key = new URL(request.url).origin + '|' + id;
  if (!fsGrFiles.has(key)) {
    const task = (async () => {
      const res = await env.ASSETS.fetch(new Request(new URL(FS_GR_SEED_ROOT + def.file, request.url)));
      if (!res.ok) throw new Error('seed_missing');
      const raw = await limitedText(res, 6 * 1024 * 1024).catch(() => { throw new Error('seed_too_large'); }); if (raw.length > 3 * 1024 * 1024) throw new Error('seed_too_large');
      const data = JSON.parse(raw); if (![1, 2].includes(data?.schema) || !data.products || !fsPriceISO(data.source?.snapshot)) throw new Error('seed_invalid');
      return data;
    })();
    fsGrFiles.set(key, task); task.catch(() => { if (fsGrFiles.get(key) === task) fsGrFiles.delete(key); });
  }
  return fsGrFiles.get(key).catch(() => null);
}
/** One official chain price -> a FoodScan offer. National chain price (not one branch). */
function fsGrOffer(def, code, chainId, price, date, sale, now=Date.now()) {
  const chain = FS_PRICE_CHAINS.find(c => c[0] === chainId); if (!chain || !date) return null;
  if (!Number.isFinite(price) || price < 0.01 || price > 10000) return null;
  const age = fsPriceAge(date, now); if (age === null || age < 0) return null; // 78: no future dates, ages never capped
  const freshness = fsPriceFreshness(age);
  return {
    id:def.prefix+[date, chain[0], fsPriceKey(code)].join(':'), barcode:code, price:Math.round(price*100)/100, regularPrice:null,
    currency:'EUR', basis:'item', date, ageDays:age, validUntil:null, freshness,
    rankingEligible:freshness === 'current', countryCode:'GR', market:'GR',
    retailer:chain[1], retailerId:chain[0], storeName:chain[1], storeId:'licensed:'+chain[0]+':'+def.store, storeScope:def.scope || 'national', city:'',
    discounted:Boolean(sale), discountType:sale ? 'SALE' : '', offerConditions:'',
    proofType:def.proofType, source:def.source, sourceKind:def.kind || 'official', sourceLicense:def.license, sourceURL:def.url, proofURL:null, latitude:null, longitude:null,
  };
}
/** 79: live check of one Kritikos product page (the seed's own link, never a search). Reads the shop's record for this barcode
 *  from the page's __NEXT_DATA__ and returns today's price. 'unavailable' (network, HTTP error, challenge, timeout) keeps the
 *  dated seed price; 'barcode_not_on_page'/'gone' (the page answers but no longer lists the barcode, or 404) drops it. */
const FS_KR_SIMPLE = new Set(['none','percentage','super','amount','price']);
async function fsGrLiveCheck(def, path, code, now=Date.now()) {
  if (def.live === 'microdata' || def.live === 'jsonld') return fsGrLiveHtml(def, path, code, now);
  try {
    const res = await fetch(def.url.replace(/\/$/, '') + path, {headers:{'Accept':'text/html','User-Agent':`FoodScan/${FS_PRICE_VERSION} (+https://food-scan.gearuptofit.com/how/; one product page per scan)`}, redirect:'manual', signal:AbortSignal.timeout(2500)});
    if (res.status === 404 || res.status === 410) { await res.body?.cancel(); return {status:'gone'}; }
    if (!res.ok) { await res.body?.cancel(); return {status:'unavailable', http:res.status}; }
    let html; try { html = await limitedText(res, 6000000); } catch { return {status:'unavailable'}; } if (html.length > 3000000) return {status:'unavailable'};
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return {status:'unavailable', reason:'no_product_data'};
    let pp = null; try { pp = JSON.parse(m[1])?.props?.pageProps || null; } catch { return {status:'unavailable', reason:'bad_product_data'}; }
    const list = [...['productSelected','product'].map(k => pp?.[k]).filter(x => x && typeof x === 'object'), ...Object.values(pp?.staticProducts || {}).flat()].filter(x => x && typeof x === 'object');
    const key = fsPriceKey(code);
    const rec = list.find(x => Array.isArray(x.barcodes) && x.barcodes.some(b => /^\d{8,14}$/.test(String(b)) && fsPriceKey(String(b)) === key));
    if (!rec) return {status:'barcode_not_on_page'};
    if (rec.enabled === false || rec.archived === true) return {status:'gone'};
    const c = v => Number.isInteger(v) && v >= 1 && v <= 1000000 ? v : null;
    const fin = c(rec.finalPrice), begin = c(rec.beginPrice) ?? c(rec.itemPrice); if (!fin || rec.isWeighed !== false) return {status:'unavailable', reason:'no_item_price'};
    const simple = FS_KR_SIMPLE.has(String(rec.offerType || 'none'));
    const price = (simple ? fin : (begin || fin)) / 100, regular = simple && begin && begin > fin ? begin / 100 : null;
    const date = fsPriceToday(now);
    return {status:'confirmed', offer:{price:Math.round(price*100)/100, regularPrice:regular, discounted:regular !== null, discountType:regular !== null ? 'SALE' : '',
      date, ageDays:0, freshness:'current', rankingEligible:rec.available !== false, available:rec.available !== false,
      extraOffer:simple ? '' : 'offer:' + String(rec.offerType).slice(0, 24), fetchedAt:new Date(now).toISOString(), origin:'live',
      id:def.prefix + [date, def.chain, key].join(':'), ...(fsPricePack(fsPriceText(rec.quantity || '', 60)) ? {shopPack:fsPricePack(fsPriceText(rec.quantity || '', 60))} : {})}};
  } catch { return {status:'unavailable'}; }
}
/** 79: live check of one Bazaar (schema.org microdata) or Lidl (schema.org JSON-LD) product page: the seed's own link, a page
 *  robots.txt allows, one request per scan. The page must name THIS barcode (Bazaar itemprop "model", Lidl gtin13) and print
 *  exactly one EUR price; then that price is today's. Anything else keeps the dated seed price ('unavailable'), except a page that
 *  clearly describes a product under another barcode ('barcode_not_on_page'), which drops it. A 404 is NOT taken as proof the item
 *  is gone (the shop may be refusing the fetch); the dated seed price stays, with its date. */
async function fsGrLiveHtml(def, path, code, now=Date.now()) {
  try {
    const get = u => fetch(u, {headers:{'Accept':'text/html','User-Agent':`FoodScan/${FS_PRICE_VERSION} (+https://food-scan.gearuptofit.com/how/; one product page per scan)`}, redirect:'manual', signal:AbortSignal.timeout(2500)});
    let res = await get(def.url.replace(/\/$/, '') + path);
    if ([301,302,307,308].includes(res.status) && def.liveHosts) { // one hop, only to the shop's own listed host, same /p/ path
      let to = null; try { to = new URL(res.headers.get('location') || '', def.url); } catch {}
      await res.body?.cancel();
      if (!to || to.protocol !== 'https:' || !def.liveHosts.includes(to.hostname) || to.pathname !== path.split('?')[0]) return {status:'unavailable', http:res.status};
      res = await get(to.href);
    }
    if (!res.ok) { await res.body?.cancel(); return {status:'unavailable', http:res.status}; }
    let html; try { html = await limitedText(res, 6000000); } catch { return {status:'unavailable'}; } if (html.length > 3000000) return {status:'unavailable'};
    const key = fsPriceKey(code), same = b => /^\d{8,14}$/.test(String(b || '')) && fsPriceKey(String(b)) === key;
    let codes = [], prices = [], available = true;
    if (def.live === 'microdata') {
      if ((html.match(/itemtype="https?:\/\/schema\.org\/Product"/g) || []).length !== 1) return {status:'unavailable', reason:'no_single_product'};
      codes = [...html.matchAll(/itemprop="(?:model|gtin13|gtin)"\s+content="(\d{8,14})"/g)].map(m => m[1]);
      prices = [...html.matchAll(/itemprop="price"\s+content="(\d{1,4}(?:\.\d{1,2})?)"/g)].map(m => Number(m[1]));
      const cur = html.match(/itemprop="priceCurrency"\s+content="([A-Z]{3})"/); if (cur && cur[1] !== 'EUR') return {status:'unavailable', reason:'currency'};
      if (/itemprop="availability"\s+href="https?:\/\/schema\.org\/(OutOfStock|Discontinued|SoldOut)"/.test(html)) available = false;
    } else {
      const nodes = []; const walk = x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk);
        const t = [].concat(x['@type'] || []); if (t.includes('Product')) nodes.push(x); if (x['@graph']) walk(x['@graph']); };
      for (const m of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) { try { walk(JSON.parse(m[1])); } catch {} }
      if (nodes.length !== 1) return {status:'unavailable', reason:'no_single_product'};
      const n = nodes[0]; codes = ['gtin13','gtin','gtin14','gtin12','gtin8'].flatMap(k => [].concat(n[k] ?? [])).map(String);
      for (const o of [].concat(n.offers || [])) { if (o?.priceCurrency && o.priceCurrency !== 'EUR') continue; const v = Number(o?.price); if (Number.isFinite(v)) prices.push(v);
        if (/OutOfStock|Discontinued|SoldOut/.test(String(o?.availability || ''))) available = false; } // InStoreOnly: the shop's shelf price, still a price
    }
    if (!codes.length) return {status:'unavailable', reason:'no_barcode_on_page'};
    if (!codes.some(same)) return {status:'barcode_not_on_page'};
    const distinct = [...new Set(prices.filter(v => v > 0 && v < 1000).map(v => Math.round(v * 100)))];
    if (distinct.length !== 1) return {status:'unavailable', reason:distinct.length ? 'ambiguous_price' : 'no_price'};
    const date = fsPriceToday(now);
    return {status:'confirmed', offer:{price:distinct[0] / 100, date, ageDays:0, freshness:'current', fetchedAt:new Date(now).toISOString(), origin:'live',
      ...(available ? {} : {available:false, rankingEligible:false}), id:def.prefix + [date, def.chain, key].join(':')}};
  } catch { return {status:'unavailable'}; }
}
/** 101: a stored web-shop price ranks without today's live confirmation only if the crawl that recorded it is younger than
 *  FS_SHOP_SEED_TRUST_HOURS (default 0 = never: only a price the shop's own page confirmed today can be "the cheapest"). */
function fsShopSeedTrusted(o, env, now=Date.now()) {
  const h = Math.max(0, Math.min(48, Number(env?.FS_SHOP_SEED_TRUST_HOURS) || 0)); if (!h) return false;
  const t = Date.parse(o?.fetchedAt || ''); return Number.isFinite(t) && now - t >= 0 && now - t <= h * 3600e3;
}
/** Seed offers for one barcode, plus what the payload needs to name the product and its real pack size. */
async function fsGrSeedOffers(request, env, code, now=Date.now(), opts={}) {
  const key = fsPriceKey(code), out = {items:[], providers:{}, product:null, pack:null}, pending = [], liveJobs = [];
  // 105: the sources' files are read SIDE BY SIDE. They used to be read one after another (manifest, then shard, per source, then the
  // candidates): on a cold worker that was a chain of 8 to 10 requests to the signed price data, 2.3 s measured against 11 subrequests.
  const ids = Object.keys(FS_GR_SOURCES), estTask = opts?.lists ? Promise.resolve(null) : fsEstimateFor(request, env, code).catch(() => null); // 116: a list row offers no candidates
  const namedTask = fsGrEnabled('posokanei', env) ? fsNamedDaily(request, env, code).catch(() => null) : Promise.resolve(null);
  const seeds = await Promise.all(ids.map(id => fsGrEnabled(id, env) ? fsGrSeed(request, env, id, code) : null));
  for (const [n, id] of ids.entries()) {
    if (!fsGrEnabled(id, env)) { out.providers[id] = {status:'disabled', reason:'needs_permission', count:0}; continue; }
    const def = FS_GR_SOURCES[id], seed = seeds[n];
    if (!seed) { out.providers[id] = {status:'unavailable', reason:'seed_missing', count:0}; continue; }
    let p = seed.products[key];
    if (typeof p === 'number') p = Array.isArray(seed.rows) ? seed.rows[p] || null : null; // 79: rows shared by the barcodes of one shop item
    const items = [];
    if (def.kind === 'retailer') {
      // One web-shop price per barcode: {n name, u product path, p price, o previous price, d date, f fetch time}. The barcode is the shop's own.
      const path = typeof p?.u === 'string' && /^\/[a-z0-9\-\/,.]+$/i.test(p.u) && !p.u.includes('..') ? p.u : null;
      const o = p ? fsGrOffer(def, code, def.chain, Number(p.p), fsPriceISO(p.d), Number(p.o) > Number(p.p), now) : null;
      if (o) items.push({...o, regularPrice:Number(p.o) > Number(p.p) ? Math.round(Number(p.o)*100)/100 : null, discountType:Number(p.o) > Number(p.p) ? 'SALE' : '',
        sourceURL:path ? def.url.replace(/\/$/, '') + path : def.url, evidenceURL:def.url, match:'barcode', productName:undefined,
        fetchedAt:fsPriceStamp(p.f || seed.source.fetched_at), origin:'seed',
        // 79: the pack the shop lists for its item (checked against the label in the payload), how many barcodes the shop puts on
        // that item, its stock flag and any offer condition. Weight/volume unit price as the shop prints it, when it has one.
        // 103: a title that carries dimensions (bin bags "34L 52x56cm", a basin "35,5cm/7lt") states a capacity, not a content: no unit price from it
        // The same for an item that IS a container (bin bags "25l", paper cups "250ml 50τμχ", a bin, a flowerpot saucer): the litres are what it holds.
        shopSizePlain:!/\d\s*(?:cm|mm|εκ)(?![\p{L}])|\d\s*[x×]\s*\d+\s*(?:cm|mm)/iu.test(fsPriceText(p.q || p.n || '', 60))
          && !/απορριμ|(?<![\p{L}])(?:καδοσ|καδοι|γλαστρ[α-ω]*|ποτηρ[α-ω]*|φλιτζαν[α-ω]*|κουβασ|κουβαδ[α-ω]*|ταπερ|θερμοσ|παγουρ[α-ω]*|κανατ[α-ω]*|bin bags?|trash bags?|cups?)(?![\p{L}])/u.test(String(p.n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ')),
        shopPack:fsPricePack(fsPriceText(p.q || p.n || '', 60)), shopBarcodes:Number(p.nb) > 1 ? Math.min(99, Number(p.nb)) : 1,
        ...(p.a === 'out_of_stock' ? {available:false, rankingEligible:false} : {}),
        // A multi-buy / gift offer on the item: the price shown is the plain single-item price, so it still ranks; the offer is noted.
        ...(typeof p.c === 'string' && p.c ? {extraOffer:fsPriceText(p.c, 40)} : {})});
      // 79: the live checks of the shops run in parallel (each at most 2.5 s); see fsGrLiveCheck / fsGrLiveHtml.
      const liveOn = def.live && items.length && path && env?.FS_SHOP_LIVE !== '0' && !(id === 'kritikos' && env?.FS_KRITIKOS_LIVE === '0');
      const job = {id, items, done:false};
      const liveT0 = Date.now(); // 109: how long the shop's page took, for Server-Timing (shop;dur)
      if (liveOn) { liveJobs.push(job); pending.push(fsGrLiveCheck(def, path, code, now).then(async r => {
        // 101: one retry, after a short pause, when the shop did not answer (timeout, 5xx, 429, network); never on a clear answer.
        if (r.status === 'unavailable' && !(r.http >= 400 && r.http < 429) && !r.reason) { await new Promise(ok => setTimeout(ok, 250)); r = await fsGrLiveCheck(def, path, code, now); r.retried = true; }
        return r; }).then(r => {
        // 101: a price the shop's page confirmed today ranks (unless the shop says out of stock; pack checks still follow in the payload).
        // v100 kept the stored copy's ranking flag, so a live-confirmed price from an older bundled snapshot was never ranked.
        if (r.status === 'confirmed') Object.assign(items[0], r.offer, {rankingEligible:r.offer.available !== false, available:r.offer.available !== false, liveUnconfirmed:false, lastSeen:false, liveConfirmed:true});
        // 101: the shop's page could not confirm today's price. The stored price stays visible as "last seen (date)" and is
        // NEVER ranked as the cheapest (the review measured 3 of 15 stale shop prices shown as current when the check failed).
        else if (items.length && r.status === 'unavailable' && !fsShopSeedTrusted(items[0], env, now)) Object.assign(items[0], {rankingEligible:false, liveUnconfirmed:true, lastSeen:true});
        else if (r.status === 'barcode_not_on_page' || r.status === 'gone') items.length = 0; // the shop no longer sells it under this barcode
        const pv = out.providers[id]; pv.live = r.status; pv.liveMs = Date.now() - liveT0; if (r.retried) pv.liveRetried = true; if (r.status !== 'confirmed') pv.liveReason = r.reason || (r.http ? 'http_' + r.http : undefined);
        pv.count = items.length; pv.status = items.length ? 'ok_with_data' : 'ok_empty';
        out.items.push(...items); job.done = true;
      })); } else { if (items.length && !fsShopSeedTrusted(items[0], env, now) && items[0].rankingEligible !== false) Object.assign(items[0], {rankingEligible:false, liveUnconfirmed:true, lastSeen:true}); out.items.push(...items); }
      out.providers[id] = {status:items.length?'ok_with_data':'ok_empty', snapshot:seed.source.snapshot, fetchedAt:fsPriceStamp(seed.source.fetched_at), count:items.length, source:new URL(def.url).hostname.replace(/^www\./,''), license:def.license};
      continue; // 78: the shop's product name is never used as the product identity
    }
    // Observatory links carry how the barcode was tied to the observatory product: 'h' reviewed by a person, 'a' automatic exact match.
    const match = id === 'posokanei' ? (p?.m === 'a' ? 'auto-exact' : 'reviewed') : 'barcode';
    if (id === 'posokanei' && p) out.linkMatch = match;
    if (p && Array.isArray(p.p)) for (const [chainId, price, date, sale] of p.p) {
      // posokanei flags a temporary discount; the e-katanalotis flag means a permanent reduction, i.e. the regular price.
      const o = fsGrOffer(def, code, chainId, Number(price), fsPriceISO(date), id === 'posokanei' && sale === 1, now);
      if (o) items.push({...o, match, evidenceURL:fsPriceSourceURL(fsSeedArchive(id, seed.source) || seed.source.feed || '') || def.url, fetchedAt:fsPriceStamp(seed.source.fetched_at), origin:'seed'});
    }
    out.items.push(...items);
    out.providers[id] = {status:items.length?'ok_with_data':'ok_empty', snapshot:seed.source.snapshot, count:items.length, linked:id === 'posokanei' ? Boolean(p) : undefined, license:def.license};
    // 78: the observatory's pack size is kept ONLY to check the link against the validated label; it never sets the quantity.
    if (p && !out.pack && (p.u === 'kg' || p.u === 'l') && p.q > 0.005 && p.q <= 50) out.pack = {amount:Math.round(p.q*10000)/10000, unit:p.u, source:id};
  }
  const est = await estTask;
  if (est) { out.estimate = est.estimate; out.estimateMeta = est.meta; out.estimateName = est.name; out.candidates = est.candidates || []; }
  const named = out.providers.posokanei?.linked ? null : await namedTask; if (named) out.nameLink = named;
  // 116: with today's official chain prices already in hand, a shop's page gets a quarter of a second of this answer; the app asks for the complete one right after.
  const covered = out.items.some(o => o.id.startsWith('pk:') && o.rankingEligible) || Boolean(named?.items?.some(o => o.rankingEligible));
  const all = Promise.all(pending), budget = (Number(opts?.liveBudgetMs) || 0) * (covered ? 0.25 : 1);
  if (!(budget > 0) || !pending.length) { await all; return out; }
  /* 105: a shop's own product page can take seconds (Bazaar: 2.5 s time-out, then a retry that answered: 4.9 s measured on the live site),
   * and the whole price answer used to wait for it, although the observatory, e-katanalotis and Open Prices were ready in a fraction of
   * a second. With a budget the caller gets, when the budget runs out, a SNAPSHOT in which a shop price still being checked is exactly
   * what an unconfirmed one is (shown as "last seen", never ranked) and marked `livePending`; `settle()` resolves to the complete answer
   * once every shop has answered. The live checks themselves are unchanged: same request, same retry, same rules. */
  let timer; const late = await Promise.race([all.then(() => false), new Promise(ok => { timer = setTimeout(() => ok(true), budget); })]); clearTimeout(timer);
  if (!late) return out;
  const waiting = liveJobs.filter(j => !j.done);
  if (!waiting.length) { await all; return out; }
  all.catch(() => {});
  return {...out,
    items:[...out.items, ...waiting.flatMap(j => j.items.map(o => ({...o, rankingEligible:false, liveUnconfirmed:true, lastSeen:true, livePending:true})))],
    providers:{...out.providers, ...Object.fromEntries(waiting.map(j => [j.id, {...out.providers[j.id], live:'pending'}]))},
    livePending:waiting.map(j => j.id), settle:() => all.then(() => out)};
}
/** 78: truthful provider health. Every provider reports exactly one of:
 *  ok_with_data (answered, and at least one usable observation for this barcode), ok_empty (answered, nothing usable),
 *  unavailable (did not answer: network, HTTP error, rate limit, missing file) or disabled (not configured on this deployment). */
const FS_PROVIDER_STATES = ['ok_with_data','ok_empty','unavailable','disabled'];
function fsProvider(p, extra={}) {
  const status = FS_PROVIDER_STATES.includes(p?.status) ? p.status : 'unavailable';
  const {items, ...rest} = p || {};
  return {...rest, ...extra, status, ...(p?.status && p.status !== status ? {reason:p.reason || p.status} : {})};
}
/** Per-source licence and provenance, shown with every price. Only these sources can rank. */
const FS_PRICE_LICENSES = {
  'op:':'ODbL (Open Prices, Open Food Facts)',
  'pk:':FS_GR_SOURCES.posokanei.license, 'ek:':FS_GR_SOURCES.ekatanalotis.license,
  'bz:':FS_GR_SOURCES.bazaar.license, 'li:':FS_GR_SOURCES.lidl.license, 'kr:':FS_GR_SOURCES.kritikos.license,
};
const fsPriceLicenseOf = o => {
  if (o.countryCode && o.countryCode !== 'GR' && o.sourceLicense) return o.sourceLicense;
  const pre = String(o.id||'').slice(0,3);
  return pre === 'lf:' ? (o.sourceLicense || 'Licensed retailer feed') : (FS_PRICE_LICENSES[pre] || o.sourceLicense || '');
};
/* 83: integrity checks that need the whole set of observations of one barcode in one market. */
const fsPriceMedian = xs => { const a = xs.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
/** (1) A price in another currency than the market's never ranks (countries without a known currency use the most common currency of their
 *  own observations). (2) A community observation far from what at least 3 OTHER stores recorded for the same barcode, currency and pack
 *  basis (below half or above 2.5x their median) is a probable typing or unit mistake: shown, flagged "suspect", never ranked, never counted.
 *  A discounted price whose crossed-out regular price is in the normal band is a real promotion and stays. (3) "Typical": the median of
 *  the non-suspect, unconditional shelf prices of the last 90 days, one per store, when at least 3 stores recorded one. It is a statistic
 *  of this barcode's own recorded prices, never an estimate from other products. */
/** Single comparability condition shared across best price, range, typical median, count, and peer-outlier checks. */
function fsPriceComparable(o, { allowConditional = false } = {}) {
  if (!o || o.otherCurrency || o.packMismatch || o.packUnconfirmed || o.conflictingEvidence || o.available === false) return false;
  if (o.basis !== 'item' || o.freshness === 'historical' || o.freshness === 'expired') return false;
  if (!allowConditional && (o.offerConditions || (o.discountType && FS_PRICE_RESTRICTED_PROMOS.includes(o.discountType)))) return false;
  return true;
}
function fsPriceFlagSuspects(items) {
  const live = items.filter(o => fsPriceComparable(o, { allowConditional: true }));
  return items.map(o => {
    // 102.1: every source is checked, not only community prices: a web shop listing another pack under this barcode (Lidl's e-shop had a
    // 194 g coffee at €14.85 while the official observatory recorded €4.76 at Lidl and four other chains) was shown with a €74.25/kg unit price.
    // 103: an old price is checked against what the other stores record today as well (a €0.40 entry for a 6 x 1.5 l pack that sells at €2.40-3.48
    // was listed as an older price at €0.04 per litre); prices do not halve or grow 2.5-fold in a few months.
    if (o.otherCurrency || o.packMismatch || o.packUnconfirmed || o.conflictingEvidence || o.basis !== 'item') return o;
    const peers = live.filter(x => x.storeId !== o.storeId && x.currency === o.currency).map(x => x.price);
    if (peers.length < 3) return o;
    const med = fsPriceMedian(peers);
    const promo = o.discounted && o.regularPrice && o.regularPrice >= med * 0.7 && o.regularPrice <= med * 2.5;
    return (o.price < med * 0.5 && !promo) || o.price > med * 2.5 ? {...o, rankingEligible:false, suspect:true, peerMedian:Math.round(med * 100) / 100} : o;
  });
}
function fsPriceMarketGuard(local, home) {
  const known = fsMarketCurrencies(home);
  let currency = known ? known[0] : null;
  if (!known) { const n = {}; for (const o of local) if (o.freshness !== 'historical') n[o.currency] = (n[o.currency] || 0) + 1; currency = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null; }
  const sameCurrency = o => known ? known.includes(o.currency) : o.currency === currency;
  const base = local.map(o => sameCurrency(o) ? o : {...o, rankingEligible:false, otherCurrency:true});
  const guarded = fsPriceFlagSuspects(base);
  const pool = guarded.filter(o => !o.suspect && fsPriceComparable(o));
  const typical = pool.length >= 3 ? (() => { const prices = pool.map(o => o.price);
    return {price:Math.round(fsPriceMedian(prices) * 100) / 100, low:Math.min(...prices), high:Math.max(...prices), n:pool.length, retailers:new Set(pool.map(o => o.retailerId)).size,
      windowDays:FS_PRICE_OLDER_DAYS, currency, newest:pool.map(o => o.date).sort().at(-1)}; })() : null;
  return {offers:guarded, currency, typical};
}
/** The whole answer, built from evidence only. Exported shape is shared with prices/price-core-v79.mjs. */
function fsPriceBuildPayload({code, scope, meta, open, licensed, official={items:[],providers:{},pack:null}, web={status:'disabled',items:[]}, now=Date.now()}) {
  const home = scope.market || FS_MARKET_DEFAULT;
  // D1 observatory rows carry no link method; the seed's link file says how this barcode was tied to the observatory product.
  const off = FS_GR_RETAILER_WEB.filter(id => official.providers?.[id]?.status === 'disabled').map(id => FS_GR_SOURCES[id].prefix);
  const lic = licensed.items.filter(o => !off.some(pre => String(o.id||'').startsWith(pre))) // 79: a disabled source never shows, even from D1
    .map(o => o.id?.startsWith('pk:') ? {...o, match:official.linkMatch || o.match} : o);
  const all = [...official.items, ...lic, ...(web.items||[]), ...open.items];
  // 78: product identity, quantity and grade come ONLY from the validated catalogue / Open Food Facts record.
  // Open Prices embeds the Open Food Facts product record, so it is accepted as a fallback and labelled as such.
  const sample = open.items.find(o => o.productName || o.productQuantity || o.productAmount) || {};
  const labelPack = fsPricePack(meta?.quantity || sample.productQuantity, meta?.productAmount ?? sample.productAmount, meta?.productAmountUnit || sample.productAmountUnit);
  // 79: the barcode identifies the item, the label size comes from a crowd-sourced record. When at least two independent shops
  // list THIS exact barcode (one barcode per shop item) with the same size and the label says otherwise, the label record is the
  // odd one out: the shops' size is used, and the response says so (packCheck.resolvedBy). One shop alone never overrides it.
  const differs = (a, b) => a.unit !== b.unit || Math.abs(a.amount - b.amount) / a.amount > 0.05;
  const shopPacks = []; for (const o of all) if (o.shopPack && o.shopBarcodes === 1 && o.market === 'GR') { const src = o.id.split(':')[0]; if (!shopPacks.some(x => x.src === src)) shopPacks.push({src, pack:o.shopPack}); }
  // 79: the observatory's own product record (linked by this barcode, reviewed or exact auto-match) is an independent second
  // source: one shop + the observatory agreeing on the size also outvote a crowd-sourced label (e.g. a 410 g cereal labelled 30 g).
  if (shopPacks.length && official.pack?.source === 'posokanei' && !official.named) shopPacks.push({src:'pk', pack:{amount:official.pack.amount, unit:official.pack.unit}});
  const agreed = shopPacks.length >= 2 && shopPacks.every(x => !differs(shopPacks[0].pack, x.pack)) ? shopPacks[0].pack : null;
  const resolvedBy = agreed && (!labelPack || differs(labelPack, agreed)) ? shopPacks.map(x => x.src) : null;
  // The observatory links a barcode to its own product by name; if its pack size disagrees with the label, the link is
  // suspect: its prices are shown with a warning and never rank.
  const obsPack = official.pack || null;
  // 103: a label size under 50 g/ml that no shop and no observatory record confirms, and that would put EVERY recorded price above 150 per kg or
  // litre, is a portion typed as the pack (a box of 12 stock cubes recorded as "10 g" gave €269/kg). No unit price is derived from it.
  const homeItems = all.filter(o => o.market === home && o.basis === 'item' && o.price > 0);
  const labelUnverified = Boolean(labelPack && !resolvedBy && !obsPack && labelPack.amount < 0.05 && homeItems.length && homeItems.every(o => o.price / labelPack.amount > 150));
  const pack = resolvedBy ? {amount:agreed.amount, unit:agreed.unit} : labelUnverified ? null : labelPack;
  const packMismatch = Boolean(pack && obsPack && (pack.unit !== obsPack.unit || Math.abs(pack.amount - obsPack.amount) / pack.amount > 0.05));
  // 78: the observatory row is for a different pack than this barcode's label: keep it visible as evidence, never rank it,
  // and give its unit price for the pack actually observed (so it is never compared as if it were this product).
  const checkLink = o => {
    if (packMismatch && /^(?:pk|ek):/.test(o.id)) return {...o, rankingEligible:false, packMismatch:true, observedPack:{amount:obsPack.amount, unit:obsPack.unit}};
    // 79: a web-shop price is checked against the label too. The shop's own item size differs from this barcode's label (shops
    // list old/new or multipack barcodes on one item): "same product, other size", never ranked, unit price for the shop's size.
    if (o.shopPack && pack && differs(pack, o.shopPack)) return {...o, rankingEligible:false, packMismatch:true, observedPack:o.shopPack};
    // The shop puts several barcodes on this item and the size cannot be checked: shown, never ranked.
    if (o.shopBarcodes > 1 && !(o.shopPack && pack)) return {...o, rankingEligible:false, packUnconfirmed:true};
    return o;
  };
  // 79: every offer says which tier it is in; only 'current' can be the cheapest.
  const tierOf = o => o.rankingEligible && fsPriceComparable(o) ? 'current' : o.conflictingEvidence ? 'conflicting' : o.packMismatch ? 'otherSize' : o.packUnconfirmed ? 'packUnconfirmed' : o.available === false ? 'outOfStock'
    : o.suspect ? 'suspect' : o.otherCurrency ? 'otherCurrency' : o.liveUnconfirmed ? 'lastSeen' : o.freshness !== 'current' ? 'older' : 'notRanked';
  // 83: "local" = this shopper's market (Greece: the official and shop sources plus Open Prices; elsewhere: Open Prices). Everything else is "elsewhere".
  const guard = fsPriceMarketGuard(fsPriceDeduplicate(all.filter(o => o.market === home).map(checkLink)), home);
  const greek = guard.offers.slice().sort(fsPriceOrder);
  // 83: other countries: a probable typing mistake there is dropped (grouped per country and currency), and the rest is listed newest first
  const abroad = (() => { const groups = new Map(); for (const o of fsPriceDeduplicate(all.filter(o => o.market !== home))) { const k = o.market + '|' + o.currency; (groups.get(k) || groups.set(k, []).get(k)).push(o); }
    return [...groups.values()].flatMap(g => fsPriceFlagSuspects(g)).filter(o => !o.suspect); })();
  const elsewhere = abroad.filter(o => o.freshness !== 'historical').sort((a,b)=>b.date.localeCompare(a.date)).slice(0, 12)
    .map(o => ({...o, rankingEligible:false}));
  // 103: when the record has no pack size at all, a shop's price still gets a unit price from the size in that shop's own listing of this barcode
  // (one barcode on the item). It describes that shop's item only: `shopSize` says so, and nothing is assumed for the other stores.
  // The result must be a plausible food price (0.08 to 150 per kg or litre): outside it the "size" was a count, a capacity or a portion.
  const ownSize = o => { if (pack || o.packMismatch || !o.shopPack || o.shopBarcodes !== 1 || o.shopSizePlain === false || o.basis !== 'item') return null; const u = o.price / o.shopPack.amount; return u >= 0.08 && u <= 150 ? o.shopPack : null; };
  const strip = o => { const {productName, productQuantity, productAmount, productAmountUnit, market, shopPack, shopSizePlain, ...rest} = o, own = ownSize(o); return {...rest, tier:tierOf(o), sourceLicense:fsPriceLicenseOf(o), ...(own ? {shopSize:{amount:own.amount, unit:own.unit}} : {}), ...(o.packMismatch && o.observedPack ? fsPriceUnit(o, o.observedPack) : fsPriceUnit(o, pack || own))}; };
  const offers = greek.slice(0, 60).map(strip), others = elsewhere.map(strip);
  const eligible = offers.filter(o => o.rankingEligible && !o.suspect && fsPriceComparable(o));
  const best = eligible.slice().sort((a,b)=>a.price-b.price || b.date.localeCompare(a.date))[0] || null;
  const latest = offers.filter(o => !o.suspect && !o.otherCurrency && !o.packMismatch && !o.packUnconfirmed && !o.conflictingEvidence && o.basis === 'item' && o.freshness !== 'expired').sort((a,b)=>b.date.localeCompare(a.date))[0] || null;
  // 78: cheapest per chain, keeping every branch: each chain's cheapest current offer plus how many branches/sources it has.
  const perChain = {};
  for (const o of eligible) { if (!o.retailerId || o.retailerId === 'other') continue;
    const c = perChain[o.retailerId] || (perChain[o.retailerId] = {retailerId:o.retailerId, retailer:o.retailer, bestOfferId:o.id, storeId:o.storeId, price:o.price, observations:0, storeIds:[]});
    c.observations++; if (!c.storeIds.includes(o.storeId)) c.storeIds.push(o.storeId); if (o.price < c.price) Object.assign(c, {bestOfferId:o.id, storeId:o.storeId, price:o.price}); }
  const greekMarket = home === 'GR';
  const providers = {
    openPrices:fsProvider(open, {inspected:open.inspected||0, greek:open.items.filter(o=>o.market===home).length, local:open.items.filter(o=>o.market===home).length, elsewhere:open.items.filter(o=>o.market!==home).length, license:FS_PRICE_LICENSES['op:']}),
    liveDatabase:fsProvider(licensed, {count:licensed.items.length}),
    webSearch:fsProvider(web, {count:(web.items||[]).length, checkedAt:web.checkedAt||null, cached:Boolean(web.cached)}),
    // 83: the Greek official and web-shop sources exist only for the Greek market; elsewhere they are not part of the answer at all (no "unavailable" noise).
    ...(greekMarket ? {
      observatory:fsProvider(official.providers.posokanei, {source:'posokanei.gov.gr', d1:licensed.items.filter(o=>o.id.startsWith('pk:')).length, packMismatch}),
      ekatanalotis:fsProvider(official.providers.ekatanalotis, {source:'e-katanalotis.gov.gr', historical:true}),
      ...Object.fromEntries(FS_GR_RETAILER_WEB.map(id=>[id, fsProvider(official.providers[id], {d1:licensed.items.filter(o=>o.id.startsWith(FS_GR_SOURCES[id].prefix)).length})])),
    } : {}),
    ...(home === 'HU' && official.providers?.arfigyelo ? { arfigyelo:fsProvider(official.providers.arfigyelo, {source:'arfigyelo.gvh.hu'}) } : {}),
    ...(!greekMarket && official.providers?.intlFeed ? { intlFeed:fsProvider(official.providers.intlFeed) } : {}),
  };
  const active = Object.values(providers).filter(p => p.status !== 'disabled');
  const down = active.filter(p => p.status === 'unavailable').length;
  // All providers down: the result is NOT available (never "no data"). Some down and nothing found: incomplete.
  // 80: an estimate is offered only when no recorded price of this exact barcode can lead the card (a current, older, not-ranked or out-of-stock one)
  const leadable = offers.some(o => ['current', 'older', 'notRanked', 'outOfStock'].includes(o.tier));
  // 81: no price is ever estimated. A range from "similar products" read as this product's price and was often far off
  // (EUR 5.40-22.33/kg). When this barcode has no recorded price, up to 3 CLOSE products (same-brand class A/B matches, >= 55 %
  // similar) are listed as `related`: each with its OWN recorded price, name, source and date, and never as this product's price.
  const near = !leadable ? (official.estimate || null) : null;
  const related = near && ['A', 'B'].includes(near.cls) ? (near.examples || []).filter(x => x && x.name && x.price > 0 && x.similarity >= 55).slice(0, 3) : [];
  const estimate = null;
  // 82: same-brand observatory products the shopper may confirm as this one (only while this barcode has no CURRENT price;
  // an old price, e.g. e-katanalotis from June, is still shown first, with its age)
  const candidates = !offers.some(o => o.tier === 'current') && !official.confirmed && !official.community ? (official.candidates || []).slice(0, 4) : [];
  const status = offers.length || others.length ? 'observations_available' : !active.length || down === active.length ? 'temporarily_unavailable' : down ? 'incomplete' : 'no_data';
  return {
    version:FS_PRICE_VERSION, barcode:code, country:home, currency:guard.currency, scope:scope.nearby?'nearby':(greekMarket?'greece':'market'), checkedAt:new Date(now).toISOString(),
    market:{code:home, currency:guard.currency, currencies:fsMarketCurrencies(home), source:scope.marketSource || 'default'},
    status, transport:'pages_worker',
    product: meta ? {name:meta.name, brand:meta.brand, quantity:meta.quantity, nutriScore:meta.nutriScore, image:meta.image, source:meta.source} :
      (sample.productName ? {name:sample.productName, brand:'', quantity:sample.productQuantity||'', nutriScore:null, image:'', source:'open_food_facts_via_open_prices'} : null),
    productName: meta ? [meta.name, meta.brand && !meta.name.toLowerCase().includes(meta.brand.toLowerCase()) ? meta.brand : '', meta.quantity].filter(Boolean).join(' · ') : (sample.productName || official.estimateName || ''),
    pack, ...(labelUnverified ? {packWithheld:{label:labelPack, reason:'label_size_unverified'}} : {}), packCheck: obsPack || resolvedBy ? {label:labelPack, ...(obsPack ? {observatory:{amount:obsPack.amount, unit:obsPack.unit}, consistent:!packMismatch} : {}), ...(resolvedBy ? {resolvedBy, shops:{amount:agreed.amount, unit:agreed.unit}} : {})} : null,
    offers, elsewhere:others, estimate, related, candidates, confirmed:official.confirmed || null, community:official.community || null, named:official.named || null, data:official.estimateMeta || null, providers,
    providerSummary:{active:active.length, unavailable:down, disabled:Object.values(providers).length-active.length},
    summary:{bestOfferId:best?.id||null, lowestCurrentPrice:best?.price??null, currentOffers:eligible.length,
      retailers:new Set(eligible.map(o=>o.retailer)).size, stores:new Set(eligible.map(o=>o.storeId)).size, perChain:Object.values(perChain).sort((a,b)=>a.price-b.price),
      latestGreekOfferId:latest?.id||null, latestGreekDate:latest?.date||null, latestOfferId:latest?.id||null, latestDate:latest?.date||null,
      typical:guard.typical, suspect:offers.filter(o => o.suspect).length,
      tiers:Object.fromEntries(['current','conflicting','otherSize','packUnconfirmed','older','outOfStock','notRanked','suspect','otherCurrency'].map(t => [t, offers.filter(o => o.tier === t).length]))},
    limitations:greekMarket ? [
      `Only real, dated prices are shown, each with its own source and licence: the Ministry of Development price observatory (posokanei.gov.gr, national chain prices), e-katanalotis (history only), Open Prices (community receipts and shelf photos, ODbL), the chains' own web shops (${FS_GR_RETAILER_WEB.filter(id => official.providers?.[id]?.status !== 'disabled').map(id => new URL(FS_GR_SOURCES[id].url).hostname.replace(/^www\./, '')).join(', ')}) and licensed retailer feeds when configured. No price is ever estimated (81). When a barcode has no recorded price, "related" may list up to 3 close products (same brand, similar name and size) with THEIR OWN recorded price, source and date; they are never presented as this product's price.`,
      'Only observations from the last 7 days (30 days for an Open Prices receipt or shelf photo; a web-shop price only when the shop\'s own page confirms it at scan time), with no expired promotion and a dated proof, can be "the cheapest". Older prices are still shown, as the last recorded price, with their age. Future-dated observations are rejected.',
      'The observatory publishes no barcodes. Its prices appear only for barcodes linked to its products by a reviewed link, an automatic exact match, or (81) a price-anchored match (a chain web shop and the observatory report the same chain\'s regular price to the cent, same brand and size, one product only), or (116) a name match (same brand, same pack size, every telling word of the two names agrees and no other product fits; the answer names the observatory\'s product so it can be checked, and "not this product" switches it off); each price says which. If its pack size disagrees with the label, its prices never rank.',
      'Web-shop prices found by FoodScan\'s web search (84) come from shops\' own product pages in your country. An AI model reads the page, then every price is checked: it must appear on that page, in your currency, for this barcode or the exact same name, brand and size. Each shows the shop, the link and when it was read.',
      'Lidl prices can vary by region; lidl.gr shows its default (national) price. Web-shop prices are the shop\'s online price; shelf prices in stores may differ.',
      'A web-shop price is checked against the label size. If the shop sells this barcode as another size it is shown as "same product, other size" with its own unit price, and never ranks. Prices older than 7 days are shown as "older price" with their date and age.',
      'A store with no observation shows "Not available". Shelf prices change and offers expire: check the price in store or at checkout.',
    ] : [
      'Only real, dated prices are shown, each with its own source, store and date. They come from Open Prices (community receipts and shelf photos of Open Food Facts contributors, ODbL). No price is ever converted from another currency, estimated or guessed.',
      'Only prices recorded in the last 30 days, in this country\'s currency, with a dated receipt or shelf-photo proof and no loyalty-card or multi-buy condition can be "the cheapest". Older prices stay visible as the last recorded price, with their age. Future-dated observations are rejected.',
      'A price far from what at least three other stores recorded for the same barcode (below half or above 2.5 times their median) is shown as unusual and is never ranked or counted. The typical price is the median of the unconditional prices of the last 90 days, when at least three stores recorded one.',
      'Shop prices found by web search come from shops\' own product pages in this country. Each price was read from the page, checked to appear there in this country\'s currency, and only an exact barcode or exact name, brand and size match in stock can be the cheapest. Each shows the shop, a link and when it was read.',
      'Prices recorded in other countries are listed separately with their own currency; they are reference only, not prices in your country.',
      'Community coverage differs by country and product. A store with no observation shows "Not available". Shelf prices change and offers expire: check the price in store or at checkout.',
    ],
  };
}
/** GET /api/prices/health: is the automatic price refresh working? Read-only. From D1 (cron Worker runs, crawl cursors, row
 *  counts, price changes) when bound; otherwise the dates of the bundled seed files. 'stale' when a source has not succeeded
 *  within its expected interval. */
const FS_PRICE_HEALTH_LIMITS = {posokanei:{hours:50, cadence:'daily'}, ekatanalotis:{hours:24*45, cadence:'when the ministry publishes (historical)'}, bazaar:{hours:12, cadence:'hourly slices'}, lidl:{hours:12, cadence:'hourly slices'},
  kritikos:{hours:24*8, cadence:'weekly off-Workers crawl (ingest/scripts/kritikos-seed.mjs) + one live product-page check per scan'}};
async function fsPriceHealthV79(request, env, now=Date.now()) {
  const out = {version:FS_PRICE_VERSION, release:VERSION, checkedAt:new Date(now).toISOString(), currentDays:FS_PRICE_CURRENT_DAYS, mode:'seed', sources:{}};
  for (const id of Object.keys(FS_GR_SOURCES)) {
    if (!fsGrEnabled(id, env)) { out.sources[id] = {label:FS_GR_SOURCES[id].source, state:'disabled', reason:`needs the shop's permission; set ${FS_GR_SOURCES[id].optIn}=1 only when granted`}; continue; }
    const seed = await fsGrSeed(request, env, id);
    out.sources[id] = {label:FS_GR_SOURCES[id].source, cadence:FS_PRICE_HEALTH_LIMITS[id]?.cadence || '', seed:seed ? {snapshot:seed.source.snapshot, fetchedAt:fsPriceStamp(seed.source.fetched_at), products:seed.sharded ? Number(seed.source.counts?.products) || 0 : Object.keys(seed.products).length,
      ageDays:fsPriceAge(seed.source.snapshot, now)} : null};
  }
  const db = env?.FOODSCAN_PRICES_DB;
  if (db) {
    try {
      const since7 = new Date(now - 7*86400000).toISOString();
      const [runs, okRuns, counts, crawl, changes, first] = await Promise.all([
        db.prepare('SELECT r.source_id, r.status, r.run_at, r.snapshot_date, r.rows FROM foodscan_price_ingest_runs r JOIN (SELECT source_id, MAX(run_at) m FROM foodscan_price_ingest_runs GROUP BY source_id) x ON x.source_id = r.source_id AND x.m = r.run_at').all(),
        db.prepare("SELECT source_id, MAX(run_at) last_ok FROM foodscan_price_ingest_runs WHERE status IN ('ok','cycle_done','unchanged') GROUP BY source_id").all(),
        db.prepare('SELECT source_id, COUNT(*) offers, COUNT(DISTINCT barcode) barcodes, MAX(observed_at) newest, MAX(updated_at) last_write FROM foodscan_price_offers GROUP BY source_id').all(),
        db.prepare('SELECT source_id, json_array_length(targets) targets, position, cycle, cycle_started_at, last_cycle_done_at, last_run_at, last_ok_at, last_status, pages_ok, pages_failed, consecutive_failures FROM foodscan_crawl_state').all().catch(() => ({results:[]})),
        db.prepare('SELECT source_id, COUNT(*) n FROM foodscan_price_changes WHERE detected_at >= ? GROUP BY source_id').bind(since7).all().catch(() => ({results:[]})),
        db.prepare('SELECT MIN(run_at) first_run FROM foodscan_price_ingest_runs').first().catch(() => null),
      ]);
      // a fresh deployment: sources that have not had their first scheduled run yet (daily ones wait up to 24 h) are 'awaiting_first_run', not failures
      const young = !first?.first_run || now - Date.parse(first.first_run) < 26*3600000;
      const by = (r, k='source_id') => Object.fromEntries((r?.results || []).map(x => [x[k], x]));
      const R = by(runs), O = by(okRuns), C = by(counts), S = by(crawl), X = by(changes);
      // 108: the database is also bound for shared confirmations; with no ingest run ever recorded no cron Worker feeds it, so the
      // prices come from the dated files (signed daily data or the bundled copy) and the seed states below are the true ones.
      if (first?.first_run) out.mode = 'live'; else out.database = 'bound_no_ingest';
      if (out.mode === 'live') for (const id of Object.keys(out.sources)) {
        if (out.sources[id].state === 'disabled') continue;
        const lastOk = O[id]?.last_ok || null, hours = lastOk ? (now - Date.parse(lastOk)) / 3600000 : null, lim = FS_PRICE_HEALTH_LIMITS[id]?.hours ?? 48;
        out.sources[id].live = {lastRun:R[id] ? {status:R[id].status, at:R[id].run_at, snapshot:R[id].snapshot_date, rows:R[id].rows} : null, lastOk,
          hoursSinceOk:hours === null ? null : Math.round(hours*10)/10, offers:C[id]?.offers || 0, barcodes:C[id]?.barcodes || 0, newestObservation:C[id]?.newest || null, lastWrite:C[id]?.last_write || null,
          crawl:S[id] ? {targets:S[id].targets, position:S[id].position, cycle:S[id].cycle, progress:S[id].targets ? Math.round(1000*S[id].position/S[id].targets)/10 : null,
            lastCycleDoneAt:S[id].last_cycle_done_at, lastStatus:S[id].last_status, consecutiveFailures:S[id].consecutive_failures} : null,
          priceChanges7d:X[id]?.n || 0};
        // 101: 'upstream_unchanged' = the updater ran but the publisher has nothing newer (e-katanalotis file unchanged since 16 Jun 2026)
        out.sources[id].state = !lastOk ? (R[id]?.status === 'stale' ? 'upstream_unchanged' : R[id] ? 'failing' : young ? 'awaiting_first_run' : 'never_ran') : hours > lim ? 'stale' : (S[id]?.consecutive_failures || 0) >= 3 ? 'failing' : 'ok';
      }
    } catch { out.mode = 'seed'; out.database = 'not_ready'; }
  }
  if (out.mode === 'seed') for (const id of Object.keys(out.sources)) {
    if (out.sources[id].state === 'disabled') continue;
    const s = out.sources[id].seed; out.sources[id].state = !s ? 'missing' : s.ageDays <= FS_PRICE_CURRENT_DAYS ? 'seed_current' : 'seed_older';
  }
  for (const id of Object.keys(out.sources)) out.sources[id].license = FS_GR_SOURCES[id]?.license || null; // 78: per-source licence, never a blanket ODbL
  out.openPrices = {checked:'daily snapshot of the official dumps (prices-data/op/, falls back to the full live read) + live API for prices created after the snapshot', license:FS_PRICE_LICENSES['op:']};
  const states = Object.values(out.sources).map(s => s.state).filter(s => s !== 'disabled');
  out.status = states.every(s => s === 'ok') ? 'ok' : out.mode === 'live' ? (states.every(s => s === 'ok' || s === 'awaiting_first_run') ? 'starting' : states.some(s => s === 'ok') ? 'degraded' : 'down') : 'seed_only';
  out.note = out.mode === 'live' ? 'Live: prices are refreshed by the foodscan-price-ingest cron Worker and read from D1 on every request.'
    : 'No live database is bound: prices come from the bundled seed files (dated). Run scripts/deploy-prices.sh to switch on automatic refresh.';
  return fsPriceJson(out, out.status === 'down' ? 503 : 200);
}
/* ===== FoodScan 80: labelled estimates + live data refresh =====
 * 1. ESTIMATES. /assets/gr-est-v80/e-NN.json (64 files by barcode) holds, only for barcodes that have NO recorded price, an estimate
 *    from comparable products with a recorded price. It is returned as `estimate`, a separate object: never an offer, never ranked.
 *    Its range is the measured error of the method (leave-one-out, checked on held-out data); see manifest.json in the same folder.
 * 2. REFRESH WITHOUT REDEPLOYING. The daily refresh job (.github/workflows/refresh-prices.yml) publishes newer copies of the seed
 *    files (seeds/*.json) and the estimate shards to the `prices-data` branch. When FS_V80_REMOTE (or FOODSCAN_PRICE_DATA_URL) is
 *    reachable, the NEWER of the bundled and the remote copy is used; a missing, older, invalid or unreachable remote copy is ignored.
 *    FOODSCAN_PRICE_DATA_URL=off switches it off. Every observation keeps its own date. */
const FS_V80_REMOTE = 'https://raw.githubusercontent.com/douphealth/foodscan/prices-data';
/* ===== FoodScan 101: signed manifest for the remote price data =====
 * v100 let any newer file on the prices-data branch replace the bundled data, with no integrity check: whoever could push to that
 * branch controlled every price. Now a remote file is used ONLY when
 *   1. FOODSCAN_PRICE_DATA_PUBKEY (base64 of a raw 32-byte Ed25519 public key) is set on the deployment, and
 *   2. <base>/integrity.json carries `signed` (a JSON text: {v:1, built, files:{"<path>":"<sha256 hex>"}}) and `sig` (base64 Ed25519
 *      signature of the UTF-8 bytes of `signed`) that verify with that key, `built` is not in the future and at most
 *      FS_REMOTE_MAX_AGE_DAYS old, and
 *   3. the SHA-256 of the downloaded file equals the hash listed for its path.
 * Anything else (no key, no manifest, bad signature, stale manifest, unlisted file, hash mismatch) uses the BUNDLED copy.
 * Regenerate with `node scripts/sign-price-data.mjs sign <prices-data checkout> --key <private.pem>` (see RELEASE-101.0.0.md). */
const FS_REMOTE_MAX_AGE_DAYS = 10, FS_REMOTE_MANIFEST_TTL = 10 * 60 * 1000;
const fsRemoteState = {status:'not_checked', built:null, files:0, mismatches:0, checkedAt:null, reason:null};
let fsRemoteManifestEntry = null;
const fsB64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const fsHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function fsRemoteManifestLoad(env, base) {
  const fail = (status, reason) => { Object.assign(fsRemoteState, {status, reason:reason || null, built:null, files:0, checkedAt:new Date().toISOString()}); return null; };
  const pub = String(env?.FOODSCAN_PRICE_DATA_PUBKEY || '').trim();
  if (!pub) return fail('disabled_no_key', 'FOODSCAN_PRICE_DATA_PUBKEY is not set: only the bundled price data is used');
  let res; try { res = await fetch(base + '/integrity.json', {signal:AbortSignal.timeout(1500), headers:{'Accept':'application/json'}, cf:{cacheEverything:true, cacheTtlByStatus:{'200-299':300, '404':60, '500-599':0}}}); } catch { return fail('unreachable'); }
  if (!res.ok) return fail(res.status === 404 ? 'no_manifest' : 'unreachable', 'http_' + res.status);
  let m; try { let raw; try { raw = await limitedText(res, 1024 * 1024); } catch { return fail('invalid', 'too_large'); } if (raw.length > 512 * 1024) return fail('invalid', 'too_large'); m = JSON.parse(raw); } catch { return fail('invalid', 'json'); }
  if (typeof m?.signed !== 'string' || typeof m?.sig !== 'string') return fail('invalid', 'unsigned');
  let ok = false;
  try {
    const key = await crypto.subtle.importKey('raw', fsB64(pub), {name:'Ed25519'}, false, ['verify']);
    ok = await crypto.subtle.verify({name:'Ed25519'}, key, fsB64(m.sig), new TextEncoder().encode(m.signed));
  } catch { return fail('invalid', 'key_or_signature_format'); }
  if (!ok) return fail('bad_signature');
  let body; try { body = JSON.parse(m.signed); } catch { return fail('invalid', 'signed_json'); }
  const built = Date.parse(body?.built || '');
  if (body?.v !== 1 || !body.files || typeof body.files !== 'object' || !Number.isFinite(built)) return fail('invalid', 'fields');
  if (built > Date.now() + 3600e3) return fail('invalid', 'built_in_future');
  if (Date.now() - built > FS_REMOTE_MAX_AGE_DAYS * 864e5) return fail('stale', 'manifest older than ' + FS_REMOTE_MAX_AGE_DAYS + ' days');
  const files = Object.fromEntries(Object.entries(body.files).filter(([k, v]) => /^[a-z0-9][a-z0-9\-_/.]*\.json$/i.test(k) && !k.includes('..') && /^[0-9a-f]{64}$/.test(String(v))));
  Object.assign(fsRemoteState, {status:'ok', reason:null, built:body.built, files:Object.keys(files).length, checkedAt:new Date().toISOString()});
  return {base, built:body.built, files};
}
function fsRemoteManifest(env) {
  const base = fsV80Base(env); if (!base) { fsRemoteState.status = 'off'; return Promise.resolve(null); }
  const keyed = base + '|' + String(env?.FOODSCAN_PRICE_DATA_PUBKEY || '');
  if (fsRemoteManifestEntry && fsRemoteManifestEntry.key === keyed && Date.now() - fsRemoteManifestEntry.at < FS_REMOTE_MANIFEST_TTL) return fsRemoteManifestEntry.task;
  const task = fsRemoteManifestLoad(env, base).catch(() => null);
  const entry = fsRemoteManifestEntry = {key:keyed, at:Date.now(), task, ready:false};
  task.then(() => { entry.ready = true; });
  return task;
}
/** One remote JSON file, used only if the signed manifest lists it and its SHA-256 matches. null otherwise (=> bundled copy).
 *  105: while the signed manifest is still loading (a cold worker), the file is asked for AT THE SAME TIME instead of after it, which
 *  takes one request out of every cold chain. Nothing about trust changes: the bytes are used only once the manifest has verified and
 *  lists exactly this file's SHA-256; a file the manifest does not list is dropped unread. */
async function fsRemoteJSON(env, name, maxBytes = 4 * 1024 * 1024, ttl = 1800) {
  const get = (base, hash = '') => fetch(base + '/' + name + (hash ? '?v=' + hash.slice(0, 12) : ''), {signal:AbortSignal.timeout(1500), headers:{'Accept':'application/json'}, cf:{cacheEverything:true, cacheTtlByStatus:{'200-299':ttl, '404':60, '500-599':0}}});
  const drop = task => { task?.then(r => r?.body?.cancel()).catch(() => {}); return null; };
  const base = fsV80Base(env), mTask = fsRemoteManifest(env);
  const early = base && String(env?.FOODSCAN_PRICE_DATA_PUBKEY || '').trim() && !fsRemoteManifestEntry?.ready && /^[a-z0-9][a-z0-9\-_/.]*\.json$/i.test(name) && !name.includes('..')
    ? get(base).catch(() => null) : null;
  const m = await mTask; if (!m) return drop(early);
  const want = m.files[name]; if (!want) return drop(early);
  const check = async r => { if (!r?.ok) { await r?.body?.cancel(); return {ok:false, mismatch:false}; } const b = await fsLimitedBytes(r, maxBytes); if (!b) return {ok:false, mismatch:false};
    if (fsHex(await crypto.subtle.digest('SHA-256', b)) !== want) return {ok:false, mismatch:true}; return {ok:true, data:JSON.parse(new TextDecoder().decode(b))}; };
  if (early && m.base === base) { const a = await check(await early); if (a.ok) return a.data; }
  const b = await check(await get(m.base, want).catch(() => null));
  if (b.ok) return b.data;
  if (b.mismatch) fsRemoteState.mismatches++;
  return null;
}
const FS_V80_TTL = 30 * 60 * 1000;
const FS_EST_SHARDS = 64;
const fsV80Base = env => { const v = env?.FOODSCAN_PRICE_DATA_URL; if (v === 'off') return ''; return typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v) ? v.replace(/\/+$/, '') : FS_V80_REMOTE; };
const fsV80Cache = new Map();
function fsV80Cached(key, load) {
  const hit = fsV80Cache.get(key);
  if (hit && Date.now() - hit.at < FS_V80_TTL) return hit.task;
  const task = load(); const entry = {at:Date.now(), task}; fsV80Cache.set(key, entry);
  task.catch(() => { if (fsV80Cache.get(key) === entry) fsV80Cache.delete(key); });
  if (fsV80Cache.size > 200) for (const [k, v] of fsV80Cache) { if (Date.now() - v.at > FS_V80_TTL) fsV80Cache.delete(k); }
  return task;
}
/** Bundled copy and (optionally) remote copy, in parallel; the newer by `stamp` wins. */
async function fsV80Read(request, env, bundledPath, remoteName, validate, stamp, accept = () => true) {
  const own = async () => {
    const res = await env.ASSETS.fetch(new Request(new URL(bundledPath, request.url)));
    if (!res.ok) throw new Error('missing');
    const raw = await limitedText(res, 8 * 1024 * 1024).catch(() => { throw new Error('too_large'); }); if (raw.length > 4 * 1024 * 1024) throw new Error('too_large');
    const data = JSON.parse(raw); if (!validate(data)) throw new Error('invalid'); return data;
  };
  const remote = async () => { // 101: signed manifest + SHA-256 per file (fsRemoteJSON)
    const data = await fsRemoteJSON(env, remoteName, 4 * 1024 * 1024); return data && validate(data) ? data : null;
  };
  const [a, b] = await Promise.all([own().catch(() => null), remote().catch(() => null)]);
  if (!a && !b) throw new Error('unavailable');
  if (a && b) return (stamp(b) || 0) > (stamp(a) || 0) && accept(b, a) ? Object.assign(b, {origin:'remote'}) : Object.assign(a, {origin:'bundled'});
  return b ? Object.assign(b, {origin:'remote'}) : Object.assign(a, {origin:'bundled'});
}
/* 101: NO ESTIMATES. The v80 estimator shards (gr-est-v80, ~11,700 "≈ €x–€y" ranges with a 12–18 % typical error) are no longer shipped
 * or read for prices. What is kept, in /assets/gr-cand-v101/c-N.json (8 files), is only:
 *   k - the "Is this your product?" observatory candidates (never shown as this barcode's price), and
 *   r - for close same-brand matches (class A/B), up to 3 OTHER products with THEIR OWN recorded prices, listed as "not this product".
 * A remote e-NN.json (old layout, signed + hashed) may refresh the candidates; any estimate it still carries is ignored. */
const FS_CAND_ROOT = '/assets/gr-cand-v101/';
const fsEstShardId = code => String(Number(String(code).padStart(14, '0').slice(-6)) % FS_EST_SHARDS).padStart(2, '0');
const fsCandBundledId = code => String(Number(String(code).padStart(14, '0').slice(-6)) % 8);
const fsEstShard = (request, env, code) => fsV80Cached(new URL(request.url).origin + '|cand-' + fsEstShardId(code), async () => {
  const own = await env.ASSETS.fetch(new Request(new URL(FS_CAND_ROOT + 'c-' + fsCandBundledId(code) + '.json', request.url))).then(r => r.ok ? r.json() : null).catch(() => null);
  const ownOk = own && own.v === 101 && own.items && typeof own.items === 'object' ? own : null;
  const remote = await fsRemoteJSON(env, 'e-' + fsEstShardId(code) + '.json', 4 * 1024 * 1024).catch(() => null);
  const remoteOk = remote && remote.v === 80 && remote.items && typeof remote.items === 'object' && Object.values(remote.items).some(x => Array.isArray(x?.k) && x.k.length) ? remote : null;
  if (remoteOk && (!ownOk || Date.parse(remoteOk.built) > Date.parse(ownOk.built))) return Object.assign(remoteOk, {origin:'remote'});
  if (ownOk) return Object.assign(ownOk, {origin:'bundled'});
  throw new Error('unavailable');
});
async function fsEstimateFor(request, env, code) {
  const shard = await fsEstShard(request, env, code);
  const e = shard.items[fsPriceKey(code)]; if (!e) return null;
  const candidates = fsObsCandidates(e.k);
  const rel = e.r || (e.e && ['A', 'B'].includes(e.e.c) ? {c:e.e.c, x:e.e.x} : null);
  const label = s => /^pk\d+$/.test(s) ? 'Παρατηρητήριο Τιμών' : s === 'bz' ? 'bazaar-online.gr' : s === 'li' ? 'lidl.gr' : '';
  const near = rel && Array.isArray(rel.x) ? {cls:rel.c, examples:rel.x.slice(0, 3).map(x => ({name:fsPriceText(x[0], 90), price:Number(x[1]), source:label(String(x[2])), date:fsPriceISO(x[3]), similarity:Number(x[4]) || 0}))} : null;
  if (!near && !candidates.length) return null;
  return {estimate:near, candidates, name:fsPriceText(e.n || '', 120), meta:{builtAt:shard.built || null, origin:shard.origin || 'bundled'}};
}
/* 82: "Is this your product?" The observatory (posokanei.gov.gr) prices ~10,000 products in every chain but publishes no barcodes.
 * For a barcode with no recorded price, the daily build lists up to 4 same-brand observatory products that no barcode is linked to
 * (`k` in the estimate shard). They are CANDIDATES only: their prices are never shown as this barcode's price. When the shopper,
 * holding the pack, confirms one (?pk=<observatory id>), that product's own dated chain prices are returned, labelled
 * match:'user-confirmed', and the observatory's pack size is checked against the label (a different size is shown, never ranked). */
const FS_OBS_ROOT = '/assets/gr-obs-v82/';
const FS_OBS_SHARDS = 64;
const fsObsId = v => /^[0-9a-f]{32}$/.test(String(v || '')) ? String(v) : '';
const fsObsShardId = id => String(parseInt(id.slice(0, 6), 16) % FS_OBS_SHARDS).padStart(2, '0');
// 101: bundled copy packed in 8 files (p-N.json); the remote copy keeps its 64 (o-NN.json)
const fsObsBundledId = id => String(parseInt(id.slice(0, 6), 16) % 8);
const fsObsShard = (request, env, id) => fsV80Cached(new URL(request.url).origin + '|o-' + fsObsShardId(id), () =>
  fsV80Read(request, env, FS_OBS_ROOT + 'p-' + fsObsBundledId(id) + '.json', 'o-' + fsObsShardId(id) + '.json', d => d && d.v === 82 && d.items && typeof d.items === 'object', d => Date.parse(d.built),
    // 113: a newer copy with (nearly) nothing in it never replaces a full one: the published files were empty from 19 Dec 2026 and "Is this your product?" found no price.
    // The bundled file holds 8 of the remote's shards, so an eighth of its size is what a complete remote file has; under a third of that it is a fault.
    (b, a) => Object.keys(b.items).length >= Object.keys(a.items).length / 24));
function fsObsCandidates(k) {
  if (!Array.isArray(k)) return [];
  return k.slice(0, 4).map(x => Array.isArray(x) && fsObsId(x[0]) ? {id:x[0], name:fsPriceText(x[1], 90), chains:Math.max(0, Math.min(20, Number(x[2]) || 0)), date:fsPriceISO(x[3]), similarity:Math.max(0, Math.min(100, Number(x[4]) || 0)),
    pack:Array.isArray(x[5]) && ['kg', 'l', 'pcs'].includes(x[5][0]) && Number(x[5][1]) > 0 ? {unit:x[5][0], amount:Number(x[5][1])} : null,
    // 116: the candidate's own lowest chain price (shown as ITS price, never as this barcode's), and whether the name match calls it the likely one
    ...(Number(x[6]) > 0 && Number(x[6]) < 10000 && fsPriceAge(fsPriceISO(x[3])) <= 30 ? {price:Math.round(Number(x[6]) * 100) / 100, retailer:(FS_PRICE_CHAINS.find(c => c[0] === x[7]) || [])[1] || ''} : {}), ...(x[8] === 1 ? {likely:true} : {})} : null).filter(x => x && x.name);
}
async function fsObsConfirmed(request, env, code, id, now=Date.now()) {
  const shard = await fsObsShard(request, env, id); const p = shard.items[id];
  if (!p || !Array.isArray(p.p)) return {id, name:'', items:[], pack:null, found:false};
  const def = FS_GR_SOURCES.posokanei, items = [];
  for (const [chainId, price, date, sale] of p.p.slice(0, 20)) {
    const o = fsGrOffer(def, code, chainId, Number(price), fsPriceISO(date), sale === 1, now);
    if (o) items.push({...o, match:'user-confirmed', evidenceURL:def.url, fetchedAt:fsPriceStamp(shard.built), origin:shard.origin || 'bundled'});
  }
  const pack = Array.isArray(p.q) && (p.q[0] === 'kg' || p.q[0] === 'l') && p.q[1] > 0.005 && p.q[1] <= 50 ? {amount:Math.round(p.q[1]*10000)/10000, unit:p.q[0], source:'posokanei'} : null;
  return {id, name:fsPriceText(p.n || '', 120), items, pack, found:true};
}
/* 116: NAME LINKS. The observatory prices ~10,000 products in 10 chains every day but prints no barcode, and only ~1,450 barcodes were tied to it.
 * The daily job now ties a barcode to an observatory product when its own names (Open Food Facts, the web shops) say the same brand, the same pack size
 * and the same telling words, and no other product fits (price-refresh/refresh/src/namelink.mjs; /assets/gr-link-v116/, signed remote copy).
 *   g:'s'  sure:  that product's own dated chain prices answer the scan, match:'auto-name', with the observatory's name shown beside them.
 *   k      to ask about: up to 4 products with their own lowest price; [8] = 1 marks the likely one.
 * A barcode the daily files have never seen (a foreign Coca-Cola, a new product) is matched at scan time by the SAME code (fsNames, src/worker/namelink.js)
 * from its Open Food Facts name: the index of brands, then the small files of at most 3 brands.
 * It never overrides a reviewed/exact link, the shopper's own choice or a shared confirmation; a shop price of this very barcode that is far away refuses it;
 * ?no=<observatory id> ("not this product", kept on the device) switches it off there, and FS_NAME_REFUSE independent refusals switch it off for everyone. */
const FS_LINK_ROOT = '/assets/gr-link-v116/', FS_NAME_REFUSE = 3;
const fsLinkFile = (request, env, file, size) => fsV80Cached(new URL(request.url).origin + '|link|' + file, () =>
  fsV80Read(request, env, FS_LINK_ROOT + file + '.json', file + '.json', d => d && d.v === 116 && size(d) >= 0, d => Date.parse(d.built), (b, a) => size(b) >= size(a) / 3)); // a near-empty newer file never replaces a full one
const fsLinkCount = d => d.items && typeof d.items === 'object' ? Object.keys(d.items).length : -1, fsLinkKeys = d => Array.isArray(d.keys) && d.df && d.n > 0 ? d.keys.length : -1;
/** One item of the daily files (or of a match made now) as offers or as candidates. */
function fsNamedItem(x, code, shard, now=Date.now()) {
  if (x?.g !== 's') { const candidates = fsObsCandidates(x?.k); return candidates.length ? {id:'', items:[], candidates} : null; }
  const id = fsObsId(x.i), def = FS_GR_SOURCES.posokanei; if (!id || !Array.isArray(x.p)) return null;
  const items = []; for (const [chainId, price, date, sale] of x.p.slice(0, 20)) { const o = fsGrOffer(def, code, chainId, Number(price), fsPriceISO(date), sale === 1, now);
    if (o) items.push({...o, match:'auto-name', evidenceURL:def.url, fetchedAt:fsPriceStamp(shard.built), origin:shard.origin || 'bundled'}); }
  if (!items.length) return null;
  const q = Array.isArray(x.q) ? x.q : null, low = items.slice().sort((a, b) => a.price - b.price)[0];
  return {id, name:fsPriceText(x.n || '', 120), items, pack:q && (q[0] === 'kg' || q[0] === 'l') && q[1] > 0.005 && q[1] <= 50 ? {amount:Math.round(q[1]*10000)/10000, unit:q[0], source:'posokanei'} : null,
    candidates:fsObsCandidates([[id, x.n, new Set(items.map(o => o.retailerId)).size, low.date, 100, q, low.price, low.retailerId, 1]])};
}
async function fsNamedDaily(request, env, code) { const shard = await fsLinkFile(request, env, 'n-' + fsEstShardId(code), fsLinkCount), x = shard.items[fsPriceKey(code)]; return x ? fsNamedItem(x, code, shard) : null; }
/** The same match made now, for a barcode no daily file knows. metaTask: its catalogue or Open Food Facts record. */
async function fsNamedNow(request, env, code, metaTask) {
  const key = fsPriceKey(code), seed = await fsGrSeed(request, env, 'posokanei', code).catch(() => null);
  if (!fsGrEnabled('posokanei', env) || (seed?.products?.[key] ?? null) !== null || await fsNamedDaily(request, env, code).catch(() => null)) return null;
  const [meta, index] = await Promise.all([metaTask, fsLinkFile(request, env, 'b-index', fsLinkKeys)]); if (!meta?.name && !meta?.brand) return null;
  const rec = {code:key, names:[{t:fsPriceText(meta.name || meta.brand, 160), src:'off'}], brand:fsPriceText(meta.brand || '', 120), quantity:fsPriceText(meta.quantity || '', 40) || (meta.productAmount && meta.productAmountUnit ? meta.productAmount + ' ' + meta.productAmountUnit : ''), price:null};
  const brands = fsNames.brandsIn(index, rec, 3); if (!brands.length) return null;
  const files = await Promise.all([...new Set(brands.map(fsNames.nameShard))].map(i => fsLinkFile(request, env, 'b-' + String(i).padStart(3, '0'), fsLinkCount)));
  const cat = fsNames.fromRows(index, files.flatMap(f => f.items.filter(r => brands.includes(r[2])))), r = fsNames.link(cat, rec, fsNames.firmsOf(index)); if (!r.id) return null;
  const row = e => { const low = e.prices.slice().sort((a, b) => a[1] - b[1])[0]; return low && [e.id, e.name, new Set(e.prices.map(p => p[0])).size, low[2], 0, e.pack, low[1], low[0]]; };
  if (r.grade === 's') { const e = cat.byId.get(r.id); return fsNamedItem({g:'s', i:e.id, n:e.name, q:e.pack, p:e.prices}, code, files[0]); }
  return fsNamedItem({k:r.top.map((t, i) => { const a = row(cat.byId.get(t.id)); if (a) { a[4] = Math.round(t.score * 100); a[8] = !i && r.grade === 'l' && t.id === r.id ? 1 : 0; } return a; }).filter(Boolean)}, code, files[0]);
}
/** Gives the answer its name link, after the stronger links have spoken. `no`: the product this shopper refused; `refused`: Set of "barcode|id" refused by several. */
function fsNamedUse(official, key, named, no='', refused=new Set()) {
  const ok = c => c.id !== no && !refused.has(key + '|' + c.id);
  if (no && official.candidates) official.candidates = official.candidates.filter(ok);
  if (!named || official.providers?.posokanei?.linked || official.confirmed || official.community) return;
  // A shop prints THIS barcode beside its price: a product that costs half or nearly twice as much in every chain is another product.
  const own = official.items.filter(o => /^(?:bz|li|kr):/.test(o.id) && o.freshness !== 'historical' && o.available !== false).map(o => o.regularPrice || o.price), mid = named.items.length ? fsPriceMedian(named.items.map(o => o.price)) : 0;
  const far = own.length > 0 && mid > 0 && own.every(p => mid / p > 1.8 || mid / p < 0.55);
  if (named.id && ok(named) && !far) { official.items.push(...named.items); official.linkMatch = 'auto-name'; if (named.pack && !official.pack) official.pack = named.pack; official.named = {id:named.id, name:named.name, offers:named.items.length}; if (official.providers.posokanei) Object.assign(official.providers.posokanei, {named:true, status:'ok_with_data', count:named.items.length}); return; }
  const list = named.candidates.filter(ok); if (far) for (const c of list) delete c.likely;
  if (list.length) official.candidates = list;
}
/** Name links that several shoppers refused ("not this product"), for these barcodes. One query. */
async function fsNamedRefused(env, codes) {
  const db = env?.FOODSCAN_PRICES_DB, keys = [...new Set(codes.map(fsPriceKey))], out = new Set(); if (!db || !keys.length) return out;
  try { const r = await db.prepare(`SELECT ean, pk_id FROM foodscan_obs_votes WHERE ean IN (${keys.map(() => '?').join(',')}) GROUP BY ean, pk_id HAVING SUM(CASE WHEN vote=-1 THEN 1 ELSE 0 END) - SUM(CASE WHEN vote=1 THEN 1 ELSE 0 END) >= ?`).bind(...keys, FS_NAME_REFUSE).all();
    for (const x of r.results || []) out.add(x.ean + '|' + x.pk_id); } catch {}
  return out;
}
/** Every observatory product FoodScan may have shown for this barcode (only these can be confirmed or refused). */
async function fsOffered(request, env, code) {
  const [est, daily] = await Promise.all([fsEstimateFor(request, env, code).catch(() => null), fsNamedDaily(request, env, code).catch(() => null)]);
  const named = daily || await fsNamedNow(request, env, code, fsPriceLocalCatalogueMeta(request, env, code).catch(() => null)).catch(() => null);
  return {name:est?.name || '', candidates:[...(named?.candidates || []), ...(est?.candidates || [])]};
}
/* 91: SHARED shopper confirmations. A confirmation used to stay on the shopper's device (?pk=). Now each "This is it" is also a vote
 * (POST /api/prices/confirm, stored in FOODSCAN_PRICES_DB). A barcode is linked to an observatory product for EVERYONE when:
 *  - the product is one of the candidates FoodScan itself offered for that barcode (same brand, unlinked, from the daily build),
 *  - the barcode has no observatory link of its own, and the observatory pack size matches the label (when both are known),
 *  - at least FS_CONFIRM_MIN (101: default 5, at least 5, at most 20) different voters confirmed it, and (101) an admin approved it; a voter is a salted hash of the network (/24 IPv4,
 *    /48 IPv6), so one household counts once; each voter has at most FS_CONFIRM_DAILY votes a day,
 *  - disputes ("Not this product") stay under half of the confirmations, and no other product of that barcode has as many confirmations.
 * The linked product's own dated chain prices then appear for that barcode on the product page and in lists, labelled
 * match:'community-confirmed', and go through every check of the payload (a pack-size mismatch never ranks). */
const FS_CONFIRM_DAILY = 30;
// 101 (fix 10): at least 5 independent confirmations (v100: 2), a matching pack size, and an admin review before a link is shared.
const fsConfirmMin = env => Math.max(5, Math.min(20, Math.round(Number(env?.FS_CONFIRM_MIN)) || 5));
const fsConfirmReview = env => String(env?.FS_CONFIRM_REVIEW ?? '1') !== '0';
async function fsVoter(request, env) {
  const ip = String(request.headers.get('CF-Connecting-IP') || '');
  const net = ip.includes(':') ? ip.split(':').slice(0, 3).join(':') : ip.split('.').slice(0, 3).join('.');
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(env?.FS_CONFIRM_SALT || 'foodscan-confirm-v91') + '|' + net));
  return [...new Uint8Array(d)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Active shared links of these barcodes: Map(key14 -> {pk_id, confirmations}). One query. */
async function fsCommunityLinks(env, codes) {
  const db = env?.FOODSCAN_PRICES_DB, keys = [...new Set(codes.map(fsPriceKey))], out = new Map();
  if (!db || !keys.length) return out;
  // 101: links shared before 101 with fewer confirmations than the new minimum are no longer used.
  try { const r = await db.prepare(`SELECT ean, pk_id, confirmations FROM foodscan_obs_links WHERE status='active' AND confirmations >= ? AND ean IN (${keys.map(() => '?').join(',')})`).bind(fsConfirmMin(env), ...keys).all();
    for (const x of r.results || []) if (fsObsId(x.pk_id)) out.set(x.ean, {pk_id:x.pk_id, confirmations:Number(x.confirmations) || 0}); } catch {}
  return out;
}
async function fsCommunityOffers(request, env, code, link) {
  const c = await fsObsConfirmed(request, env, code, link.pk_id);
  return {...c, items:c.items.map(o => ({...o, match:'community-confirmed'})), confirmations:link.confirmations};
}
/** 101: GET /api/prices/links/review lists links waiting for review; POST {barcode, approve:true|false} approves or rejects one.
 *  Both need Authorization: Bearer <FOODSCAN_PRICES_ADMIN_TOKEN>. */
async function fsPriceLinkReview(request, env) {
  if (!(await fsPriceAdminOk(request, env))) return fsPriceJson({error:'unauthorized'}, 401);
  const db = env?.FOODSCAN_PRICES_DB; if (!db) return fsPriceJson({error:'not_configured'}, 503);
  try {
    if (request.method === 'GET') { const r = await db.prepare("SELECT ean, pk_id, confirmations, disputes, updated_at FROM foodscan_obs_links WHERE status='pending_review' ORDER BY updated_at DESC LIMIT 200").all();
      return fsPriceJson({pending:r.results || [], min:fsConfirmMin(env)}); }
    if (request.method !== 'POST') return fsPriceJson({error:'method_not_allowed'}, 405, {Allow:'GET, POST'});
    let body = null; try { body = JSON.parse(await boundedRequest(request, 4096)); } catch {} // 108.6: capped read
    const code = String(body?.barcode || ''); if (!fsPriceValidBarcode(code) || typeof body?.approve !== 'boolean') return fsPriceJson({error:'invalid_query', message:'Send {barcode, approve: true | false}.'}, 400);
    const key = fsPriceKey(code), cur = await db.prepare('SELECT status, confirmations FROM foodscan_obs_links WHERE ean=?').bind(key).first();
    if (!cur || cur.status !== 'pending_review') return fsPriceJson({error:'not_pending', status:cur?.status || null}, 409);
    if (body.approve && Number(cur.confirmations) < fsConfirmMin(env)) return fsPriceJson({error:'below_minimum'}, 409);
    // 101.1: only columns the deployed schema has (the 101.0 statement wrote reviewed_by/reviewed_at, which no database had: every approval failed with a 503). `updated_at` is the review time.
    await db.prepare('UPDATE foodscan_obs_links SET status=?, updated_at=? WHERE ean=?').bind(body.approve ? 'active' : 'rejected', Date.now(), key).run();
    return fsPriceJson({barcode:code, status:body.approve ? 'active' : 'rejected'});
  } catch { return fsPriceJson({error:'temporarily_unavailable'}, 503); }
}
async function fsPriceConfirm(request, env) {
  if (request.method !== 'POST') return fsPriceJson({error:'method_not_allowed'}, 405, {Allow:'POST'});
  const db = env?.FOODSCAN_PRICES_DB;
  if (!db) return fsPriceJson({error:'not_configured', message:'Shared confirmations need the FOODSCAN_PRICES_DB database (see SETUP.md). Your choice still works on this device.'}, 503);
  let body = null; try { body = JSON.parse(await boundedRequest(request, 4096)); } catch {} // 108.6: capped read
  const code = String(body?.barcode || ''), pk = fsObsId(body?.pk), vote = [1, 0, -1].includes(body?.vote) ? body.vote : null;
  if (!fsPriceValidBarcode(code) || !pk || vote === null) return fsPriceJson({error:'invalid_query', message:'Send {barcode, pk, vote: 1 | 0 | -1}.'}, 400);
  const key = fsPriceKey(code), voter = await fsVoter(request, env), now = Date.now();
  try {
    const used = await db.prepare('SELECT COUNT(*) AS n FROM foodscan_obs_votes WHERE voter=? AND created_at>?').bind(voter, now - 864e5).first();
    if ((Number(used?.n) || 0) >= FS_CONFIRM_DAILY && vote !== 0) return fsPriceJson({error:'rate_limited', message:'Too many confirmations today from this network.'}, 429, {'Retry-After':'3600'});
    const seed = await fsGrSeed(request, env, 'posokanei', code).catch(() => null);
    if (seed?.products?.[key] !== undefined && seed?.products?.[key] !== null) return fsPriceJson({error:'already_linked', message:'This barcode already has an observatory link of its own.'}, 409);
    const current = await db.prepare("SELECT pk_id FROM foodscan_obs_links WHERE ean=? AND status='active'").bind(key).first();
    if (vote === 1) {
      const est = await fsOffered(request, env, code), cand = est.candidates.find(c => c.id === pk);
      if (!cand) return fsPriceJson({error:'not_a_candidate', message:'Only a product FoodScan offered for this barcode can be confirmed.'}, 422);
      // the label size: the catalogue's, else the size written in the barcode's own record name (e.g. "... 24/330G"); with neither, no vote is shared
      const meta = await fsPriceLocalCatalogueMeta(request, env, code).catch(() => null), label = fsPricePack(meta?.quantity, meta?.productAmount, meta?.productAmountUnit) || fsPricePack(est?.name || '');
      if (!label || !cand.pack) return fsPriceJson({error:'pack_unknown', message:'The pack size of this barcode or of that product is not known, so the choice stays on this device.'}, 422);
      if ((label.unit !== cand.pack.unit || Math.abs(label.amount - cand.pack.amount) / label.amount > 0.05)) return fsPriceJson({error:'pack_mismatch', message:'That product is sold in another pack size than this barcode.'}, 422);
    } else if (vote === -1 && current?.pk_id !== pk) {
      const est = await fsOffered(request, env, code);
      if (!est.candidates.some(c => c.id === pk)) return fsPriceJson({error:'not_a_candidate', message:'Only a product shown for this barcode can be disputed.'}, 422);
    }
    if (vote === 0) await db.prepare('DELETE FROM foodscan_obs_votes WHERE ean=? AND pk_id=? AND voter=?').bind(key, pk, voter).run();
    else await db.prepare('INSERT INTO foodscan_obs_votes(ean, pk_id, voter, vote, created_at) VALUES (?,?,?,?,?) ON CONFLICT(ean, pk_id, voter) DO UPDATE SET vote=excluded.vote, created_at=excluded.created_at').bind(key, pk, voter, vote, now).run();
    const rows = ((await db.prepare('SELECT pk_id, SUM(CASE WHEN vote=1 THEN 1 ELSE 0 END) AS yes, SUM(CASE WHEN vote=-1 THEN 1 ELSE 0 END) AS no FROM foodscan_obs_votes WHERE ean=? GROUP BY pk_id').bind(key).all()).results || [])
      .map(r => ({pk_id:r.pk_id, yes:Number(r.yes) || 0, no:Number(r.no) || 0})).sort((a, b) => b.yes - a.yes);
    const min = fsConfirmMin(env), best = rows[0] || null, tie = best && rows.filter(r => r.yes === best.yes).length > 1;
    const active = Boolean(best && best.yes >= min && best.no * 2 < best.yes && !tie);
    // 101: reaching the threshold puts the link in 'pending_review'; an admin approval makes it 'active'. An approved link that
    // later loses its majority, or another product overtaking it, sends it back to review.
    const prev = await db.prepare('SELECT pk_id, status FROM foodscan_obs_links WHERE ean=?').bind(key).first().catch(() => null);
    const keepApproved = active && prev?.status === 'active' && prev.pk_id === best.pk_id;
    const status = !active ? 'inactive' : (fsConfirmReview(env) && !keepApproved ? 'pending_review' : 'active');
    if (active) await db.prepare("INSERT INTO foodscan_obs_links(ean, pk_id, confirmations, disputes, status, updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(ean) DO UPDATE SET pk_id=excluded.pk_id, confirmations=excluded.confirmations, disputes=excluded.disputes, status=excluded.status, updated_at=excluded.updated_at").bind(key, best.pk_id, best.yes, best.no, status, now).run();
    else await db.prepare("UPDATE foodscan_obs_links SET status='inactive', updated_at=? WHERE ean=?").bind(now, key).run();
    const mine = rows.find(r => r.pk_id === pk) || {yes:0, no:0};
    return fsPriceJson({barcode:code, pk, status:active && best.pk_id === pk ? (status === 'active' ? 'shared' : 'pending_review') : 'pending', confirmations:mine.yes, disputes:mine.no, needed:min, review:fsConfirmReview(env)});
  } catch { return fsPriceJson({error:'temporarily_unavailable', message:'Please try again shortly.'}, 503); }
}
/** The four source seeds (observatory, e-katanalotis, Bazaar, Lidl) are SHARDED (see tools/lib/shard-seeds.mjs): the manifest is ~2 KB, a
 *  lookup reads one ~9 KB shard per source. That is ~1 ms of parsing instead of ~18 ms for the monolithic files, which is more than the
 *  Workers Free plan's ~10 ms CPU budget on a cold start. This loads the MANIFEST: the bundled one, or a NEWER remote one that kept at
 *  least 90 % of the bundled products (a truncated crawl never replaces a good file). A monolithic remote file still works (older job). */
function fsGrSeedLegacy(request, env, id) {
  const def = FS_GR_SOURCES[id]; if (!def || !env?.ASSETS) return Promise.resolve(null);
  return fsV80Cached(new URL(request.url).origin + '|seed|' + id, async () => {
    const valid = d => [1, 2].includes(d?.schema) && d.products && typeof d.products === 'object' && fsPriceISO(d.source?.snapshot);
    const count = d => d.sharded ? Number(d.source?.counts?.products) || 0 : Object.keys(d.products).length;
    const stamp = d => Date.parse(d.source?.fetched_at || d.source?.snapshot) || 0;
    const own = async () => {
      const res = await env.ASSETS.fetch(new Request(new URL(FS_GR_SEED_ROOT + def.file, request.url)));
      if (!res.ok) throw new Error('seed_missing');
      const raw = await limitedText(res, 8 * 1024 * 1024).catch(() => { throw new Error('seed_too_large'); }); if (raw.length > 4 * 1024 * 1024) throw new Error('seed_too_large');
      const data = JSON.parse(raw); if (!valid(data)) throw new Error('seed_invalid'); return data;
    };
    const remote = async () => { // 101: signed manifest + SHA-256 per file
      const data = await fsRemoteJSON(env, 'seeds/' + def.file, 4 * 1024 * 1024); return data && valid(data) ? data : null;
    };
    const [a, b] = await Promise.all([own().catch(() => null), remote().catch(() => null)]);
    if (!a && !b) throw new Error('unavailable');
    if (a && b && stamp(b) > stamp(a) && count(b) >= count(a) * 0.9) return {...b, origin:'remote', alt:a};
    return a ? {...a, origin:'bundled'} : {...b, origin:'remote'};
  }).catch(() => null);
}
/** One source's seed for one barcode: the manifest merged with that barcode's shard (bundled, or remote when the remote manifest won;
 *  if the remote shard cannot be read the consistent bundled set is used instead). With no code (health) the manifest alone. */
async function fsGrSeed(request, env, id, code=null) {
  const def = FS_GR_SOURCES[id]; if (!def || !env?.ASSETS) return null;
  try {
    let man = await fsGrSeedLegacy(request, env, id); if (!man) return null;
    if (!man.sharded || code === null) return man;
    // 101: the bundled shards are packed 10 per source (d0..d9, last digit of the key); the remote copies keep 100 (00..99).
    const origin = new URL(request.url).origin, key14 = fsPriceKey(code), remoteId = key14.slice(-2), bundledId = 'd' + key14.slice(-1);
    const read = m => {
      const dir = /^[a-z0-9-]+\/$/.test(m.sharded) ? m.sharded : null; if (!dir) return Promise.resolve(null);
      const shardId = m.origin === 'remote' ? remoteId : bundledId;
      const name = dir + shardId + '.json', ok = d => d?.schema === 2 && d.products && Array.isArray(d.rows) && d.source?.snapshot === m.source.snapshot;
      return fsV80Cached(origin + '|seedshard|' + id + '|' + m.origin + '|' + m.source.snapshot + '|' + shardId, async () => {
        if (m.origin === 'remote') {
          const d = await fsRemoteJSON(env, 'seeds/' + name, 1024 * 1024); if (!d) throw new Error('remote_shard');
          if (!ok(d)) throw new Error('seed_invalid'); return d;
        }
        const res = await env.ASSETS.fetch(new Request(new URL(FS_GR_SEED_ROOT + name, request.url)));
        if (res.status === 404) return {products:{}, rows:[]};
        if (!res.ok) throw new Error('seed_missing');
        const raw = await limitedText(res, 2 * 1024 * 1024).catch(() => { throw new Error('shard_too_large'); }); if (raw.length > 1024 * 1024) throw new Error('shard_too_large');
        const d = JSON.parse(raw); if (!ok(d)) throw new Error('seed_invalid'); return d;
      }).catch(() => null);
    };
    let part = await read(man);
    if (!part && man.origin === 'remote' && man.alt?.sharded) { man = {...man.alt, origin:'bundled'}; part = await read(man); }
    if (!part) return null;
    return {...man, products:part.products, rows:part.rows};
  } catch { return null; }
}
/** GET /api/prices/health: the v79 report plus the estimator and the data origin. */
async function fsPriceHealth(request, env, now=Date.now()) {
  const res = await fsPriceHealthV79(request, env, now); let body; try { body = await res.clone().json(); } catch { return res; }
  body.estimator = {status:'removed', note:'101: no price is estimated; estimates are neither shipped nor shown.'};
  await fsRemoteManifest(env).catch(() => null);
  // 108: name the real origin when no ingest Worker runs (the old note sent readers to a deploy script that is not in use)
  if (body.mode === 'seed') body.note = fsRemoteState?.status === 'ok'
    ? `Prices come from the signed daily refresh (prices-data, built ${fsRemoteState.built || 'unknown'}), each source with its own date; a source older than ${FS_PRICE_CURRENT_DAYS} days is shown as older, never as current.`
    : 'Prices come from the dated files bundled with this release; the signed daily refresh is not in use right now.';
  body.remote = {url:fsV80Base(env) || null, integrity:{...fsRemoteState, maxAgeDays:FS_REMOTE_MAX_AGE_DAYS, keyConfigured:Boolean(String(env?.FOODSCAN_PRICE_DATA_PUBKEY || '').trim())},
    note:'101: a remote file replaces the bundled copy only when the signed manifest (integrity.json, Ed25519) lists it with a matching SHA-256 and it is newer; otherwise the bundled copy is used.'};
  return fsPriceJson(body, res.status);
}
/* ===== end FoodScan 80 ===== */


/* ===== FoodScan 84: AI web price search (host-provided env.FS_WEB_PRICES) =====
 * Shops' own product pages in the shopper's country, read by an AI model and then checked: the price must literally appear on the page,
 * be in the market's currency and come from a shop page. Only barcode or exact name+brand+size matches that are in stock can rank. */
async function fsPriceWebOffers(env, code, scope, meta, fresh) {
  if (!env?.FS_WEB_PRICES) return {status:'disabled',items:[]};
  const market = scope.market || FS_MARKET_DEFAULT;
  const r = await env.FS_WEB_PRICES.lookup({code:fsPriceKey(code), market, name:meta?.name||'', brand:meta?.brand||'', quantity:meta?.quantity||'', currencies:fsMarketCurrencies(market)||[], fresh});
  // Pack size: each shop page's own size is checked against the label (fsPriceBuildPayload marks a different size "other size").
  // Without a label size, name matches are trusted only when every shop reports the same size (else: "size unconfirmed").
  const label = fsPricePack(meta?.quantity, meta?.productAmount, meta?.productAmountUnit);
  const packs = (r?.items||[]).map(o => fsPricePack(fsPriceText(o.packSize||o.productTitle||'', 60)));
  const sizes = new Set(packs.filter(Boolean).map(p => p.unit+':'+Math.round(p.amount*1000)));
  const sizeAgreed = !label && sizes.size === 1 && packs.every(Boolean);
  const items = (r?.items||[]).map((o, i) => {
    const shopPack = packs[i];
    const host = (() => { try { return new URL(o.url).hostname.replace(/^www\./,''); } catch { return ''; } })();
    const chain = FS_PRICE_CHAINS.find(c => c[2].test(o.retailer) || c[2].test(host));
    // 94: no date, a future date or a shop's home/search page is no evidence: the price is dropped (it was dated "today" before).
    const date = fsPriceISO(String(o.checkedAt||'').slice(0,10)), age = date ? fsPriceAge(date) : null;
    if (!date || age === null || age < 0 || !fsPriceProductPage(o.url)) return null;
    const sameSize = label && shopPack && label.unit === shopPack.unit && Math.abs(label.amount - shopPack.amount) / label.amount <= 0.05;
    // Only verified local barcode or exact brand+name+pack evidence can rank; close names never do.
    const strong = Boolean(o.countryCode === market && (o.match === 'barcode' || (o.match === 'exact' && sameSize)));
    const unconfirmed = !strong && !(label && shopPack && !sameSize);
    return {
      id:'ws:'+host+':'+i, barcode:code, price:o.price, regularPrice:null, currency:o.currency, basis:'item', date, ageDays:age, validUntil:null,
      freshness:fsPriceFreshness(age), rankingEligible:strong && o.inStock !== false && age <= FS_PRICE_CURRENT_DAYS,
      countryCode:market, market, retailer:chain ? chain[1] : o.retailer, retailerId:chain ? chain[0] : 'web:'+host,
      storeName:o.retailer, storeId:'web:'+host, storeScope:'online', city:'', discounted:false, discountType:'', offerConditions:'',
      proofType:'WEB_PAGE', source:host, sourceKind:'retailer', sourceLicense:'Shop web page (price read on '+date+')',
      sourceURL:o.url, evidenceURL:o.url, proofURL:null, latitude:null, longitude:null,
      // 109: true only when the shop's page says it is in stock; null when it says nothing (was true); false never reaches here (dropped)
      available:o.inStock === true ? true : o.inStock === false ? false : null, availability:o.availability || (o.inStock === true ? 'in_stock' : o.inStock === false ? 'out_of_stock' : 'unknown'),
      match:o.match, webTitle:o.productTitle||'', webPack:o.packSize||'', fetchedAt:o.checkedAt||null, origin:'web',
      ...(shopPack ? {shopPack} : {}), ...(unconfirmed ? {packUnconfirmed:true} : {}),
    };
  }).filter(Boolean);
  return {status:r?.status||'unavailable', items, checkedAt:r?.checkedAt, cached:r?.cached};
}

/* 93: web-shop prices found AHEAD of any scan (price-refresh/tools/webclaw-prefill.mjs: webclaw + the worker's own price rules, for every catalogue
 * product with no current price in the Greek sources). 100 shards by the last two digits of the barcode: bundled with the site (assets/gr-web-v93/)
 * and refreshed daily on the prices-data branch (web/); the newer copy wins. Each price is offered to the payload exactly like a live web price. */
const FS_WEBPRE_ROOT = '/assets/gr-web-v93/';
const fsWebPreShard = (request, env, code) => { const id = fsPriceKey(code).slice(-2); return fsV80Cached(new URL(request.url).origin + '|web-' + id, () =>
  fsV80Read(request, env, FS_WEBPRE_ROOT + 'd' + id.slice(-1) + '.json', 'web/' + id + '.json', d => d && d.schema === 1 && d.products && typeof d.products === 'object', d => Date.parse(d.built))); };
async function fsWebPrefill(request, env, code) {
  const shard = await fsWebPreShard(request, env, code).catch(() => null), e = shard?.products?.[fsPriceKey(code)];
  if (!e || !Array.isArray(e.o) || !e.o.length) return null;
  const items = e.o.filter(o => o && Number(o.p) > 0 && /^https:\/\//.test(String(o.u || '')) && !FS_WEB_CARTON.test(fsWebFold(o.n))).slice(0, 8).map(o => ({retailer:fsPriceText(o.r, 80), price:Math.round(Number(o.p) * 100) / 100, currency:'EUR', url:String(o.u), inStock:o.a === 'i' ? true : null, availability:o.a === 'i' ? 'in_stock' : 'unknown', match:'barcode',
    productTitle:fsPriceText(o.n, 140), packSize:fsPriceText(o.k, 40), checkedAt:String(o.c || e.t || ''), countryCode:'GR', countryEvidence:'', evidenceVersion:2}));
  return items.length ? {status:'ok_with_data', items, checkedAt:String(e.t || ''), cached:true, prefilled:true, known:{urls:items.map(o => o.url), searched:Date.parse(e.s || e.t) || 0}} : null;
}
// 101: a web-shop price crawled AHEAD of the scan is not re-read on the shop's page at scan time, so it is shown as "last seen (date)"
// and never ranked as the cheapest (same rule as a stored shop price whose live check failed).
const fsWebPreOffers = (pre, code, scope, meta) => fsPriceWebOffers({FS_WEB_PRICES:{lookup:async () => pre}}, code, scope, meta, false)
  .then(r => ({...r, items:(r.items || []).map(o => ({...o, rankingEligible:false, liveUnconfirmed:true, lastSeen:true}))}));
/* 90: prices for LISTS (search, categories, healthier swaps). GET /api/prices/peek?codes=a,b,c (at most FS_PEEK_MAX barcodes, the subrequest budget of a
 * Worker on the free plan) answers each barcode from the DAILY data only: the Open Prices snapshot (no live delta), the Greek observatory and web-shop seeds (no
 * live re-read of the shop page), e-katanalotis history. Every price goes through the same payload builder as the product page (fsPriceBuildPayload: pack
 * checks, outlier guard, freshness tiers), so a list row can never show a price the product page would not rank. The product page keeps the full live check. */
const FS_PEEK_MAX = 5;
async function fsOpSnapshotOffers(code, scope, env, request) {
  const snap = await fsOpShard(request, env, code);
  if (!snap || Date.now() - Date.parse(snap.cutoff) >= FS_OP_MAX_AGE) return {status:'unavailable', items:[]};
  const codes = [...new Set([String(code).trim(), String(code).replace(/^0+/, ''), String(code).padStart(13, '0')])].filter(c => /^\d{8,14}$/.test(c));
  const items = fsOpItems(snap, codes).map(i => fsPriceNormalizeOpen(i, code, scope)).filter(Boolean);
  return {status:items.length ? 'ok_with_data' : 'ok_empty', items, via:'snapshot', snapshotCutoff:snap.cutoff};
}
/* ===== Live Hungary statutory API (GVH Árfigyelő) + signed daily international shards (intl/<cc>/NN.json) ===== */
const FS_HU_LICENSE = 'Hungarian statutory price monitor (arfigyelo.gvh.hu); consumer-information use (terms XIV.2)';
async function fsHuArfigyeloOffers(code, scope, env, opts = {}, now = Date.now()) {
  if (scope.market !== 'HU' || scope.nearby || env?.FS_HU_LIVE === '0') return null;
  const digits = String(code || '').replace(/^0+(?=\d{8,})/, '');
  const t0 = Date.now();
  try {
    const res = await fetch(`https://arfigyelo.gvh.hu/api/product/${encodeURIComponent(digits)}`, {
      headers: { Accept: 'application/json', 'User-Agent': `FoodScan/${FS_PRICE_VERSION} (+https://food-scan.gearuptofit.com/how/)` },
      signal: AbortSignal.timeout(opts?.quick ? 1000 : 2200),
    });
    if (res.status === 404) { try { await res.body?.cancel(); } catch {} return { items: [], pack: null, provider: { status: 'ok_empty', count: 0, liveMs: Date.now() - t0, license: FS_HU_LICENSE } }; }
    if (!res.ok) { try { await res.body?.cancel(); } catch {} return { items: [], pack: null, provider: { status: 'unavailable', reason: 'http_' + res.status, count: 0, liveMs: Date.now() - t0, license: FS_HU_LICENSE } }; }
    const d = JSON.parse(await limitedText(res, 1024 * 1024));
    if (!d || (d.id && fsPriceKey(String(d.id)) !== fsPriceKey(code))) return { items: [], pack: null, provider: { status: 'ok_empty', count: 0, liveMs: Date.now() - t0, license: FS_HU_LICENSE } };
    const today = new Date(now).toISOString().slice(0, 10), key = fsPriceKey(code), items = [];
    for (const c of Array.isArray(d.chainStores) ? d.chainStores : []) {
      const plist = Array.isArray(c.prices) ? c.prices : [];
      const normal = plist.find(p => p.type === 'NORMAL') || plist.find(p => !/LOYALTY|CLUB|CARD/i.test(String(p.type || '')));
      const promo = plist.find(p => /^(?:DISCOUNT|PROMO|ACTION|SALE)/i.test(String(p.type || '')) && Number(p.amount) > 0);
      const amount = promo ? Number(promo.amount) : Number(normal?.amount);
      if (!(amount > 0 && amount < fsPriceCeiling('HUF'))) continue;
      const regular = promo && normal && Number(normal.amount) > amount ? Math.round(Number(normal.amount) * 100) / 100 : null;
      const maxArr = Array.isArray(c.pricesMax) ? c.pricesMax : [];
      const maxAmt = Number((maxArr.find(p => p.type === 'NORMAL') || maxArr[0])?.amount) || null;
      const same = c.priceSameEverywhere === true && !(maxAmt && maxAmt > amount);
      const retailer = fsPriceRetailer(c.name || c.imageUrl || '', 'HU');
      const storesN = Array.isArray(c.availableInShops) ? c.availableInShops.length : 0;
      items.push({
        id: 'pk:hu:' + [today, retailer.id, key].join(':'), barcode: code, price: Math.round(amount * 100) / 100, regularPrice: regular,
        currency: 'HUF', basis: 'item', date: today, ageDays: 0, validUntil: null, freshness: 'current', rankingEligible: same,
        countryCode: 'HU', market: 'HU', retailer: retailer.label, retailerId: retailer.id, storeName: retailer.label,
        storeId: 'hu-arfigyelo:' + retailer.id, storeScope: 'national', city: '',
        discounted: regular !== null, discountType: regular !== null ? 'SALE' : '', offerConditions: '',
        proofType: 'GOV_OBSERVATORY', source: 'GVH Árfigyelő · arfigyelo.gvh.hu', sourceKind: 'official', sourceLicense: FS_HU_LICENSE,
        sourceURL: 'https://arfigyelo.gvh.hu/termek/' + encodeURIComponent(digits), evidenceURL: 'https://arfigyelo.gvh.hu/',
        proofURL: null, latitude: null, longitude: null, match: 'barcode', origin: 'live', fetchedAt: new Date(now).toISOString(),
        ...(maxAmt && maxAmt > amount ? { priceRange: { low: Math.round(amount * 100) / 100, high: Math.round(maxAmt * 100) / 100, stores: storesN || null } } : {}),
        ...(storesN > 0 ? { storesSampled: storesN } : {}),
      });
    }
    const unit = String(d.unit || '').toLowerCase(), pkg = Number(d.packaging);
    const pack = (unit === 'kg' || unit === 'l') && pkg >= 0.005 && pkg <= 50 ? { amount: Math.round(pkg * 10000) / 10000, unit, source: 'hu-arfigyelo' } : null;
    return { items, pack, provider: { status: items.length ? 'ok_with_data' : 'ok_empty', count: items.length, liveMs: Date.now() - t0, license: FS_HU_LICENSE } };
  } catch {
    return { items: [], pack: null, provider: { status: 'unavailable', reason: 'network', count: 0, liveMs: Date.now() - t0, license: FS_HU_LICENSE } };
  }
}
const FS_INTL_SHARDS = 64;
/** Signed daily international shards (intl/<cc>/00..63.json on prices-data). Zero network requests if not listed in integrity.json. */
async function fsIntlOffers(request, env, code, market, now = Date.now()) {
  if (!market || market === 'GR') return null;
  const m = await fsRemoteManifest(env).catch(() => null);
  const cc = market.toLowerCase(), key = fsPriceKey(code), shardId = String(Number(key.slice(-6)) % FS_INTL_SHARDS).padStart(2, '0');
  const rel = `intl/${cc}/${shardId}.json`;
  if (!m || !m.files?.[rel]) return null;
  const origin = request ? new URL(request.url).origin : 'https://food-scan.gearuptofit.com';
  const shard = await fsV80Cached(`${origin}|intl|${m.base}|${rel}`, async () => {
    const d = await fsRemoteJSON(env, rel, 2 * 1024 * 1024);
    if (!d || d.v !== 1 || d.country !== market || !d.products || typeof d.products !== 'object') throw new Error('intl_invalid');
    return d;
  }).catch(() => null);
  if (!shard) return { items: [], provider: { status: 'unavailable', source: `intl/${cc}`, count: 0 } };
  const src = shard.source || {}, cur = /^[A-Z]{3}$/.test(String(shard.currency || '')) ? shard.currency : (fsMarketCurrencies(market)?.[0] || 'EUR');
  const rows = shard.products[key], items = [];
  if (Array.isArray(rows)) for (const row of rows.slice(0, 20)) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const [rIdRaw, rLabelRaw, pRaw, dRaw, saleRaw, regRaw, maxRaw, storesRaw, matchRaw] = row;
    const price = Number(pRaw), date = fsPriceISO(dRaw);
    if (!(price > 0 && price < fsPriceCeiling(cur)) || !date) continue;
    const age = fsPriceAge(date, now, market); if (age === null || age < 0 || age > FS_PRICE_OLDER_DAYS) continue;
    const freshness = fsPriceFreshness(age);
    const retailer = fsPriceRetailer(rLabelRaw || rIdRaw, market);
    const rId = fsPriceText(rIdRaw || retailer.id, 40) || retailer.id;
    const reg = Number(regRaw) > price ? Math.round(Number(regRaw) * 100) / 100 : null;
    const maxP = Number(maxRaw) > price ? Math.round(Number(maxRaw) * 100) / 100 : null;
    const storesN = Number(storesRaw) > 0 ? Math.round(Number(storesRaw)) : 0;
    const prefix = src.kind === 'official' ? 'pk:eu:' : 'lf:' + cc + ':';
    items.push({
      id: prefix + [date, rId, key].join(':'), barcode: code, price: Math.round(price * 100) / 100, regularPrice: reg,
      currency: cur, basis: 'item', date, ageDays: age, validUntil: null, freshness,
      rankingEligible: freshness === 'current' && !maxP,
      countryCode: market, market, retailer: retailer.label, retailerId: rId, storeName: retailer.label,
      storeId: `${src.id || 'intl'}:${rId}`, storeScope: 'national', city: '',
      discounted: Boolean(saleRaw || reg), discountType: saleRaw || reg ? 'SALE' : '', offerConditions: '',
      proofType: src.kind === 'official' ? 'GOV_OBSERVATORY' : 'RETAILER_FEED',
      source: fsPriceText(src.label || `Daily feed (${market})`, 80), sourceKind: src.kind === 'official' ? 'official' : 'licensed',
      sourceLicense: fsPriceText(src.license || 'Public price feed', 160), sourceURL: fsPriceSourceURL(src.url || '') || '',
      evidenceURL: fsPriceSourceURL(src.url || '') || '', proofURL: null, latitude: null, longitude: null,
      match: fsPriceText(matchRaw || 'barcode', 24) || 'barcode', origin: 'remote', fetchedAt: fsPriceStamp(shard.built),
      ...(maxP ? { priceRange: { low: Math.round(price * 100) / 100, high: maxP, stores: storesN || null } } : {}),
      ...(storesN > 0 ? { storesSampled: storesN } : {}),
    });
  }
  return { items, provider: { status: items.length ? 'ok_with_data' : 'ok_empty', source: fsPriceText(src.label || `intl/${cc}`, 80), snapshot: shard.snapshot || fsPriceISO(shard.built) || null, count: items.length, license: fsPriceText(src.license || '', 160) } };
}
/** GET /api/prices/search?q=<name>&market=GR — instant search across all ~10,000 daily Greek observatory products by name/brand/size. */
async function fsPriceSearch(request, env, ctx, url) {
  const q = fsPriceText(url.searchParams.get('q') || '', 80);
  const market = fsMarketOf(request, url);
  if (!market) return fsPriceJson({ version: FS_PRICE_VERSION, market: '', query: q, results: [], total: 0, status: 'market_unknown' }, 200);
  if (q.length < 2) return fsPriceJson({ error: 'invalid_query', message: 'Provide a search query q of 2 to 80 characters.' }, 400);
  const limit = Math.max(1, Math.min(30, Number(url.searchParams.get('limit')) || 20));
  if (market !== 'GR') return fsPriceJson({ version: FS_PRICE_VERSION, market, query: q, results: [], total: 0, note: 'name_search_gr_only' }, 200);
  if (!fsPriceCanFetch(request.headers.get('CF-Connecting-IP') || 'unknown')) return fsPriceJson({ error: 'rate_limited', message: 'Please retry shortly.' }, 429, { 'Retry-After': '60' });
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const normQ = q.toLowerCase().replace(/\s+/g, ' ').trim();
  const cKey = new Request(url.origin + '/prices/cache/search/v' + FS_PRICE_VERSION + '/' + market + '/' + encodeURIComponent(normQ) + '/' + limit);
  if (cache) { try { const hit = await cache.match(cKey); if (hit) return hit; } catch {} }
  const index = await fsLinkFile(request, env, 'b-index', fsLinkKeys).catch(() => null);
  if (!index) return fsPriceJson({ version: FS_PRICE_VERSION, market, query: q, results: [], total: 0, status: 'temporarily_unavailable' }, 503);
  const qRead = fsNames.read(q);
  const qPack = fsPricePack(q);
  const qTerms = qRead.list.filter(t => !t.init && !t.slash && (t.sk.length >= 2 || t.num));
  const qSkels = qTerms.filter(t => !t.num).map(t => t.sk);
  const qIdeas = [...qRead.ideas];
  const qNums = [...qRead.nums].filter(x => !qPack || Math.abs(Number(x) / 1000 - qPack.amount) > 1e-6);
  const exactBrands = fsNames.brandsIn(index, { code: '', names: [{ t: q, src: 'q' }], brand: q, quantity: '' }, 6);
  const brandHits = new Set(exactBrands);
  for (const sk of qSkels) if (sk.length >= 3) {
    for (const k of index.keys) if (k.startsWith(sk) || (sk.length >= 4 && k.includes(sk))) { brandHits.add(k); if (brandHits.size >= 14) break; }
  }
  const shardScores = new Map();
  const addShard = (s, w) => shardScores.set(s, (shardScores.get(s) || 0) + w);
  for (const b of exactBrands) addShard(fsNames.nameShard(b), 10);
  for (const b of brandHits) if (!exactBrands.includes(b)) addShard(fsNames.nameShard(b), 4);
  if (index.words && typeof index.words === 'object') {
    const keys = new Set([...qIdeas, ...qSkels.map(s => fsNames.idea(s))]);
    for (const k of keys) {
      const list = index.words[k];
      if (Array.isArray(list)) for (const s of list) addShard(s, 3);
      else if (k.length >= 4 && k[0] !== '#') {
        for (const [wk, wl] of Object.entries(index.words)) if (wk.startsWith(k) && Array.isArray(wl)) { for (const s of wl) addShard(s, 1.5); break; }
      }
    }
  }
  const shardIds = [...shardScores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
  if (!shardIds.length) return fsPriceJson({ version: FS_PRICE_VERSION, market, query: q, snapshot: index.snapshot || null, results: [], total: 0 }, 200, { 'Cache-Control': 'public, max-age=0, s-maxage=600' });
  const files = (await Promise.all(shardIds.map(i => fsLinkFile(request, env, 'b-' + String(i).padStart(3, '0'), fsLinkCount).catch(() => null)))).filter(Boolean);
  const scored = [], seenIds = new Set(), now = Date.now();
  const foldText = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ');
  const rawWords = foldText(q).split(/[^a-z0-9\u0370-\u03ff]+/).filter(w => w.length >= 2);
  for (const f of files) for (const r of f.items || []) {
    if (!Array.isArray(r) || r.length < 12 || seenIds.has(r[0]) || !Array.isArray(r[11]) || !r[11].length) continue;
    const [id, name, key, unit, amount, , ideasStr, numsStr, catStr, , packArr, prices] = r;
    const pIdeas = new Set(String(ideasStr || '').split(' ').filter(Boolean));
    const pCat = new Set(String(catStr || '').split(' ').filter(Boolean));
    const pNums = new Set(String(numsStr || '').split(' ').filter(Boolean));
    const nameFold = foldText(name);
    let hits = 0, score = 0;
    const brandMatched = exactBrands.includes(key) || qSkels.some(s => s.length >= 3 && (key === s || key.startsWith(s) || (s.length >= 4 && key.includes(s))));
    if (brandMatched) score += exactBrands.includes(key) ? 3.5 : 2.0;
    for (const i of qIdeas) {
      if (pIdeas.has(i)) { hits++; score += 2.2; }
      else if (pCat.has(i)) { hits += 0.7; score += 1.0; }
      else if (i[0] !== '#' && i.length >= 3 && [...pIdeas].some(pi => pi.startsWith(i))) { hits += 0.8; score += 1.2; }
    }
    let rawHits = 0;
    for (const w of rawWords) if (nameFold.includes(w)) rawHits++;
    score += rawHits * 0.8;
    for (const n of qNums) if (pNums.has(n)) { hits++; score += 1.5; }
    let packHit = false;
    if (qPack && unit === qPack.unit && Math.abs(amount - qPack.amount) <= qPack.amount * 0.05) { packHit = true; score += 1.8; }
    const needTerms = Math.max(1, qIdeas.length);
    const termRatio = (hits + (brandMatched ? 1 : 0)) / Math.max(1, needTerms + (brandMatched && qIdeas.length ? 0 : 0));
    if (!brandMatched && rawHits === 0 && hits < 0.7) continue;
    if (rawWords.length >= 2 && rawHits === 0 && termRatio < 0.55) continue;
    if (score < 1.5) continue;
    seenIds.add(id);
    const chainPrices = [];
    for (const [chainId, pr, dt, sl] of prices) {
      const ch = FS_PRICE_CHAINS.find(c => c[0] === chainId);
      const iso = fsPriceISO(dt), age = iso ? fsPriceAge(iso, now, 'GR') : null;
      if (!ch || !(pr > 0) || age === null || age < 0) continue;
      chainPrices.push({ retailerId: ch[0], retailer: ch[1], price: Math.round(Number(pr) * 100) / 100, date: iso, ageDays: age, freshness: fsPriceFreshness(age), sale: sl === 1 });
    }
    if (!chainPrices.length) continue;
    chainPrices.sort((a, b) => a.price - b.price || b.date.localeCompare(a.date));
    const low = chainPrices[0];
    const pack = Array.isArray(packArr) && ['kg', 'l', 'pcs'].includes(packArr[0]) && packArr[1] > 0 ? { unit: packArr[0], amount: packArr[1] } : (['kg', 'l', 'pcs'].includes(unit) && amount > 0 ? { unit, amount } : null);
    const unitPrice = pack && (pack.unit === 'kg' || pack.unit === 'l') ? Math.round((low.price / pack.amount) * 100) / 100 : null;
    scored.push({
      score: score + Math.min(1.5, Math.log2(1 + chainPrices.length) * 0.45) + (packHit ? 0.5 : 0),
      dedupeKey: nameFold + '|' + (pack ? pack.unit + ':' + pack.amount : ''),
      item: {
        id, name, brand: key, pack, lowestPrice: low.price, lowestRetailer: low.retailer, lowestRetailerId: low.retailerId,
        chains: chainPrices.length, date: low.date, ageDays: low.ageDays, freshness: low.freshness,
        unitPrice, unitBasis: unitPrice !== null ? pack.unit : null, currency: 'EUR',
        source: FS_GR_SOURCES.posokanei.source, sourceURL: FS_GR_SOURCES.posokanei.url, prices: chainPrices,
      },
    });
  }
  scored.sort((a, b) => b.score - a.score || b.item.chains - a.item.chains || a.item.lowestPrice - b.item.lowestPrice);
  const seenNames = new Set(), deduped = [];
  for (const x of scored) { if (seenNames.has(x.dedupeKey)) continue; seenNames.add(x.dedupeKey); deduped.push(x.item); }
  const results = deduped.slice(0, limit);
  const out = fsPriceJson({ version: FS_PRICE_VERSION, market, query: q, snapshot: index.snapshot || null, source: FS_GR_SOURCES.posokanei.source, total: deduped.length, results }, 200, { 'Cache-Control': 'public, max-age=0, s-maxage=600' });
  if (cache) { try { const copy = out.clone(); ctx?.waitUntil?.(cache.put(cKey, new Response(copy.body, { status: 200, headers: { ...Object.fromEntries(copy.headers), 'Cache-Control': 'public, max-age=600' } })).catch(() => {})); } catch {} }
  return out;
}

async function fsPricePeekOne(request, env, code, scope, links = new Map(), refused = new Set(), off = new Set(), webRows = new Map(), licRows = new Map()) {
  const none = {items:[], providers:{}, product:null, pack:null}, greek = scope.market === 'GR', key = fsPriceKey(code);
  const [meta, open, official, pre, intl] = await Promise.all([
    fsPriceLocalCatalogueMeta(request, env, code, true).catch(() => null),
    fsOpSnapshotOffers(code, scope, env, request).catch(() => ({status:'unavailable', items:[]})),
    greek ? fsGrSeedOffers(request, {...env, FS_SHOP_LIVE:'0'}, code, Date.now(), {lists:true}).catch(() => none) : Promise.resolve(none),
    greek ? fsWebPrefill(request, env, code).catch(() => null) : Promise.resolve(null),
    !greek ? fsIntlOffers(request, env, code, scope.market).catch(() => null) : Promise.resolve(null),
  ]);
  if (intl?.items?.length) { official.items.push(...intl.items); if (intl.provider) official.providers.intlFeed = intl.provider; }
  const link = greek && !official.providers?.posokanei?.linked ? links.get(key) : null;
  if (link) { const c = await fsCommunityOffers(request, env, code, link).catch(() => null); if (c?.found) { official.items.push(...c.items); if (c.pack && !official.pack) official.pack = c.pack; official.community = {id:link.pk_id, name:c.name, confirmations:link.confirmations, offers:c.items.length}; } }
  if (greek && official.nameLink && !off.has(key)) fsNamedUse(official, key, official.nameLink, '', refused);
  let web = {status:'disabled', items:[]};
  const d1Web = webRows?.get(key);
  if (d1Web && typeof fsWebFromRow === 'function') {
    const rowRes = fsWebFromRow(d1Web, { code: key, market: scope.market, name: meta?.name || '', brand: meta?.brand || '', quantity: meta?.quantity || '', currencies: fsMarketCurrencies(scope.market) || [] });
    if (rowRes?.items?.length) web = await fsPriceWebOffers({ FS_WEB_PRICES: { lookup: async () => rowRes } }, code, scope, meta, false).catch(() => ({ status: 'disabled', items: [] }));
  }
  if (!web.items.length && pre) web = await fsWebPreOffers(pre, code, scope, meta).catch(() => ({status:'disabled', items:[]}));
  const licItems = licRows?.get(key) || [];
  const licensed = env?.FOODSCAN_PRICES_DB ? { status: licItems.length ? 'ok_with_data' : 'ok_empty', items: licItems } : { status: 'disabled', items: [] };
  const p = fsPriceBuildPayload({code, scope, meta, open, licensed, official, web});
  const pick = o => o ? {price:o.price, currency:o.currency, retailer:o.retailer || '', date:o.date, tier:o.tier, unitPrice:o.unitPrice ?? null, unitBasis:o.unitBasis ?? null, sale:Boolean(o.discountType)} : null;
  const best = p.offers.find(o => o.id === p.summary.bestOfferId) || null, latest = best ? null : p.offers.find(o => o.id === p.summary.latestOfferId) || null;
  return {code, status:p.status, currency:p.currency, best:pick(best), latest:pick(latest), current:p.summary.currentOffers, retailers:p.summary.retailers, typical:p.summary.typical?.price ?? p.summary.typical ?? null};
}
async function fsPricePeek(request, env, ctx, url) {
  const asked = [...new Set(String(url.searchParams.get('codes') || '').split(',').map(c => c.trim()).filter(Boolean))];
  const scope = fsPriceScope(url, request);
  // 102.1: one malformed barcode (Open Food Facts holds many with a wrong check digit) used to fail the whole batch with a 400, and the client then showed
  // "no price" for the valid barcodes beside it for half an hour. Now each invalid code is answered on its own and only the valid ones are looked up.
  const codes = asked.filter(fsPriceValidBarcode), invalid = asked.filter(c => !fsPriceValidBarcode(c)).map(c => ({code:c, status:'invalid_barcode'}));
  if (!asked.length || asked.length > FS_PEEK_MAX || !scope || scope.nearby) return fsPriceJson({error:'invalid_query', message:`Provide 1 to ${FS_PEEK_MAX} barcodes and an optional two-letter market.`}, 400);
  if (!codes.length) return fsPriceJson({version:FS_PRICE_VERSION, market:scope.market || '', items:invalid}, 200, {'Cache-Control':'public, max-age=3600'});
  if (!scope.market) return fsPriceJson({version:FS_PRICE_VERSION, market:'', status:'market_unknown', source:'country unknown: choose a country to see prices', items:[...codes.map(c => ({code:c, status:'market_unknown'})), ...invalid]}, 200, {'Cache-Control':'no-store'});
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const off = new Set(String(url.searchParams.get('no') || '').split(',').filter(c => codes.includes(c)).map(fsPriceKey));
  const key = new Request(url.origin + '/prices/cache/peek/v' + FS_PRICE_VERSION + 'n/' + scope.market + '/' + codes.map(c => fsPriceKey(c) + (off.has(fsPriceKey(c)) ? 'x' : '')).sort().join('-'));
  if (cache) { try { const hit = await cache.match(key); if (hit) return hit; } catch {} }
  if (!fsPriceCanFetch(request.headers.get('CF-Connecting-IP') || 'unknown')) return fsPriceJson({error:'rate_limited', message:'Please retry shortly.'}, 429, {'Retry-After':'60'});
  const [links, refused, webRows, licRows] = await Promise.all([
    scope.market === 'GR' ? fsCommunityLinks(env, codes) : Promise.resolve(new Map()),
    scope.market === 'GR' ? fsNamedRefused(env, codes) : Promise.resolve(new Set()),
    typeof fsWebStoredBatch === 'function' ? fsWebStoredBatch(env, codes, scope.market).catch(() => new Map()) : Promise.resolve(new Map()),
    fsPriceLicensedBatch(env, codes, scope).catch(() => new Map()),
  ]);
  const items = [...await Promise.all(codes.map(c => fsPricePeekOne(request, env, c, scope, links, refused, off, webRows, licRows).catch(() => ({code:c, status:'temporarily_unavailable'})))), ...invalid];
  const out = fsPriceJson({version:FS_PRICE_VERSION, market:scope.market, source:'daily data (Open Prices snapshot, observatory, web-shop seeds); the product page re-checks live', items}, 200, {'Cache-Control':'public, max-age=0, s-maxage=600'});
  if (cache && items.every(i => i.status !== 'temporarily_unavailable')) { try { const copy = out.clone(); ctx?.waitUntil?.(cache.put(key, new Response(copy.body, {status:200, headers:{...Object.fromEntries(copy.headers), 'Cache-Control':'public, max-age=600'}})).catch(() => {})); } catch {} }
  return out;
}
/* ===== FoodScan 94: scan outcomes — which products shoppers open, and what FoodScan could show for them =====
 * POST {barcode, grade, price, photo} from the product page, once per product per visit. Stored as DAILY COUNTS per barcode and outcome in
 * FOODSCAN_PRICES_DB: no address, device id, cookie or time of day is kept. Skipped under Do Not Track / Global Privacy Control and for
 * requests from other sites. GET (Bearer FOODSCAN_PRICES_ADMIN_TOKEN) lists the most-opened products with what each was missing. */
const FS_OUTCOME_GRADE = new Set(['source', 'estimated', 'exempt', 'none']), FS_OUTCOME_PRICE = new Set(['current', 'older', 'estimate', 'none']);
const fsOutcomeBudget = new Map(), fsOutcomeReady = new WeakMap();
async function fsOutcomeEnsureSchema(db) { /* 108.6: foodscan_scan_daily is created by d1-schema/prices_db.sql (a migration), not at request time */ }
async function fsPriceOutcome(request, env, url) {
  const db = env?.FOODSCAN_PRICES_DB, done = (extra = {}) => fsPriceJson({ok:true, ...extra}, 202);
  if (request.method === 'GET') {
    if (!(await fsPriceAdminOk(request, env))) return fsPriceJson({error:'unauthorized'}, 401);
    if (!db) return fsPriceJson({error:'not_configured'}, 503);
    await fsOutcomeEnsureSchema(db);
    const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 30)), since = fsPriceToday(Date.now() - days * 864e5);
    const [rowsRes, totalsRow] = await Promise.all([
      db.prepare(`SELECT barcode, SUM(n) AS opens, SUM(CASE WHEN grade='none' THEN n ELSE 0 END) AS no_grade,
        SUM(CASE WHEN grade='estimated' THEN n ELSE 0 END) AS est_grade, SUM(CASE WHEN price='none' THEN n ELSE 0 END) AS no_price,
        SUM(CASE WHEN price IN ('older','estimate') THEN n ELSE 0 END) AS weak_price, SUM(CASE WHEN photo=0 THEN n ELSE 0 END) AS no_photo
        FROM foodscan_scan_daily WHERE day >= ? GROUP BY barcode ORDER BY opens DESC LIMIT 500`).bind(since).all(),
      db.prepare(`SELECT COUNT(DISTINCT barcode) AS products, COALESCE(SUM(n), 0) AS opens FROM foodscan_scan_daily WHERE day >= ?`).bind(since).first().catch(() => null),
    ]);
    const rows = rowsRes?.results || [];
    const total = totalsRow && Number(totalsRow.opens) >= 0 ? Number(totalsRow.opens) : rows.reduce((t, r) => t + Number(r.opens || 0), 0);
    const prodCount = totalsRow && Number(totalsRow.products) >= 0 ? Number(totalsRow.products) : rows.length;
    return fsPriceJson({since, days, products:prodCount, opens:total, rows}, 200, {'Cache-Control':'no-store'});
  }
  if (request.method !== 'POST') return fsPriceJson({error:'method_not_allowed'}, 405, {Allow:'GET, POST'});
  if (request.headers.get('Sec-GPC') === '1' || /^(?:1|yes)$/i.test(request.headers.get('DNT') || '')) return done({recorded:false, reason:'do_not_track'});
  try { const from = request.headers.get('Origin') || request.headers.get('Referer') || ''; if (!from || new URL(from).origin !== url.origin) return done({recorded:false, reason:'other_site'}); } catch { return done({recorded:false, reason:'other_site'}); }
  if (!db) return done({recorded:false, reason:'not_configured'});
  let body = null; try { const text = await boundedRequest(request, 1200); if (text.length > 600) throw 0; body = JSON.parse(text); } catch { return fsPriceJson({error:'invalid_json'}, 400); } // 108.6: capped read
  const code = String(body?.barcode || ''), grade = String(body?.grade || ''), price = String(body?.price || ''), photo = body?.photo === true ? 1 : body?.photo === false ? 0 : null;
  if (!fsPriceValidBarcode(code) || !FS_OUTCOME_GRADE.has(grade) || !FS_OUTCOME_PRICE.has(price) || photo === null) return fsPriceJson({error:'invalid_query', message:'Send {barcode, grade: source|estimated|exempt|none, price: current|older|estimate|none, photo: true|false}.'}, 400);
  const now = Date.now(), ip = request.headers.get('CF-Connecting-IP') || '', recent = (fsOutcomeBudget.get(ip) || []).filter(t => t > now - 6e4);
  if (recent.length >= 30) return done({recorded:false, reason:'rate_limited'});
  recent.push(now); fsOutcomeBudget.set(ip, recent); if (fsOutcomeBudget.size > 4096) fsOutcomeBudget.clear();
  try {
    await fsOutcomeEnsureSchema(db);
    await db.prepare(`INSERT INTO foodscan_scan_daily (day, barcode, grade, price, photo, n) VALUES (?, ?, ?, ?, ?, 1)
      ON CONFLICT(day, barcode, grade, price, photo) DO UPDATE SET n = n + 1`).bind(fsPriceToday(now), fsPriceKey(code), grade, price, photo).run();
  } catch { return done({recorded:false, reason:'database_error'}); }
  return done({recorded:true});
}
/** 113.1: which products people open and find no fresh price for, so the daily job spends its credits on them first. Barcodes only, in two groups and
 *  in barcode order: no counts, no days, nothing about who. A product counts from its third opening in 30 days. */
async function fsPriceDemand(env) {
  const db = env?.FOODSCAN_PRICES_DB; if (!db) return fsPriceJson({error:'not_configured'}, 503);
  let rows; try { rows = (await db.prepare(`SELECT barcode, SUM(n) AS opens FROM foodscan_scan_daily WHERE day >= ? GROUP BY barcode HAVING opens >= 3 ORDER BY opens DESC LIMIT 600`).bind(fsPriceToday(Date.now() - 30 * 864e5)).all())?.results || []; }
  catch { return fsPriceJson({error:'temporarily_unavailable'}, 503); }
  const pick = f => rows.filter(f).map(r => String(r.barcode)).sort();
  return fsPriceJson({days:30, often:pick(r => Number(r.opens) >= 10), some:pick(r => Number(r.opens) < 10)}, 200, {'Cache-Control':'public, max-age=3600'});
}
/* ===== FoodScan 101: per-country price-source registry =====
 * One entry per source: which country, what it covers, its licence or legal basis, how often it is refreshed, how FoodScan reads it,
 * and whether it is ON. GET /api/prices/sources[?market=XX] adds each source's HEALTH: for database-fed sources the last run recorded
 * by the updater (D1 foodscan_price_ingest_runs): 'ok', 'stale' (older than twice its cadence), 'failing', or 'awaiting_first_run'.
 * Adapters: ingest/adapters/*.py (one per feed), loaded into D1 by `npm run prices:update` (see RELEASE-101.0.0.md). A source is only
 * marked enabled after its legal basis AND a working download were verified (25 Nov 2026); the others are documented and stay off. */
const FS_PRICE_SOURCE_REGISTRY = [
  {id:'open-prices', countries:['*'], name:'Open Prices (Open Food Facts)', kind:'community', enabled:true, via:'live API + daily dump snapshot', cadenceHours:24,
    license:'ODbL 1.0', coverage:'receipts and shelf photos uploaded by contributors, worldwide; rank only with a proof, current for 30 days'},
  {id:'posokanei', countries:['GR'], name:'Παρατηρητήριο Τιμών (posokanei.gov.gr)', kind:'official', enabled:true, via:'bundled seed + signed remote refresh', cadenceHours:24,
    license:FS_GR_SOURCES.posokanei.license, coverage:'~10,000 products in 8+ chains; barcodes only through reviewed links'},
  {id:'ekatanalotis', countries:['GR'], name:'e-katanalotis', kind:'official', enabled:true, via:'bundled seed', cadenceHours:0, license:FS_GR_SOURCES.ekatanalotis.license, coverage:'history only (file unchanged since 16 Jun 2026)'},
  {id:'bazaar', countries:['GR'], name:'bazaar-online.gr', kind:'retailer', enabled:true, via:'daily crawl + live check of the product page at scan time', cadenceHours:24, license:FS_GR_SOURCES.bazaar.license, coverage:'online prices; rank only when confirmed live'},
  {id:'lidl', countries:['GR'], name:'lidl.gr', kind:'retailer', enabled:true, via:'daily crawl + live check of the product page at scan time', cadenceHours:24, license:FS_GR_SOURCES.lidl.license, coverage:'default-region prices of listed products; rank only when confirmed live'},
  {id:'kritikos', countries:['GR'], name:'kritikos-sm.gr', kind:'retailer', enabled:false, via:'needs written permission (terms forbid copying)', cadenceHours:24, license:'not licensed', coverage:'switch FS_KRITIKOS=1 only with written permission'},
  {id:'hu-arfigyelo', countries:['HU'], name:'GVH Árfigyelő (arfigyelo.gvh.hu)', kind:'official', enabled:true, via:'live statutory API (arfigyelo.gvh.hu) + optional D1', cadenceHours:24,
    license:'Hungarian statutory price monitor; consumer-information use (Árfigyelő visitor terms XIV.2)', coverage:'every product of the obliged chains, by GTIN; chain price or range across its stores, HUF'},
  {id:'il-shufersal', countries:['IL'], name:'Shufersal price-transparency files', kind:'mandated', enabled:true, via:'ingest/adapters/il_shufersal.py -> D1', cadenceHours:24,
    license:'Promotion of Competition in the Food Sector Law 2014, price-transparency regulations (public files)', coverage:'full price files of a sample of stores (default 12), modal price per GTIN, ILS'},
  {id:'hr-konzum', countries:['HR'], name:'Konzum cjenici (konzum.hr)', kind:'mandated', enabled:true, via:'daily signed feed (prices-data/intl/hr/) + optional D1', cadenceHours:24,
    license:'Pravilnik o načinu objave cjenika proizvoda, NN 132/2026 (in force 17 Nov 2026; automated collection allowed, art. 5)', coverage:'store price lists with EAN, modal price over a sample of stores (default 12), EUR'},
  {id:'posokanei-eu', countries:['CY','BE','PT','ES','BG','IT','FR','DE'], name:'Posokanei EU reference chains (EUR markets)', kind:'official', enabled:true, via:'daily signed feed (prices-data/intl/<cc>/)', cadenceHours:24,
    license:FS_GR_SOURCES.posokanei.license, coverage:'native EUR observations from Eurozone chains included in the observatory feed (Alphamega CY, Delhaize/Colruyt BE, Continente PT, Carrefour ES/IT, eBag BG, Auchan FR, EDEKA24 DE)'},
  {id:'il-other-chains', countries:['IL'], name:'Other Israeli chains (Rami Levy, Victory, Yochananof, ...)', kind:'mandated', enabled:false, via:'not built: each chain uses its own portal (some need a login form); add one adapter per chain', cadenceHours:24, license:'same regulations as Shufersal', coverage:'—'},
  {id:'hr-other-chains', countries:['HR'], name:'Other Croatian chains (Plodine, Spar, Lidl, Kaufland, Studenac, Tommy, ...)', kind:'mandated', enabled:false, via:'not built yet: same rule, per-chain file formats (Plodine: daily ZIP of ~140 MB; Spar: daily JSON index)', cadenceHours:24, license:'NN 132/2026', coverage:'—'},
  {id:'ro-monitorul-preturilor', countries:['RO'], name:'Monitorul Prețurilor (Romania)', kind:'official', enabled:false, via:'not built: lookups by name/category, no verified barcode key', cadenceHours:24, license:'unverified', coverage:'—'},
  {id:'us-kroger', countries:['US'], name:'Kroger Products API', kind:'retailer', enabled:false, via:'rejected: developer terms restrict this use', cadenceHours:0, license:'not usable', coverage:'—'},
  {id:'gb-none', countries:['GB','FR','DE','ES','IT','BR'], name:'No open or mandated barcode price feed found', kind:'none', enabled:false, via:'Open Prices only', cadenceHours:0, license:'—', coverage:'needs licensed retailer feeds'},
];
async function fsPriceSources(request, env, url) {
  const market = fsMarketCode(url.searchParams.get('market')) || null;
  const list = FS_PRICE_SOURCE_REGISTRY.filter(s => !market || s.countries.includes('*') || s.countries.includes(market));
  let runs = new Map(), dbState = env?.FOODSCAN_PRICES_DB ? 'bound' : 'not_bound';
  if (env?.FOODSCAN_PRICES_DB) { try { const r = await env.FOODSCAN_PRICES_DB.prepare("SELECT source_id, MAX(run_at) last_run, MAX(CASE WHEN status IN ('ok','cycle_done','unchanged') THEN run_at END) last_ok, SUM(CASE WHEN status IN ('ok','cycle_done','unchanged') THEN 0 ELSE 1 END) failures FROM foodscan_price_ingest_runs GROUP BY source_id").all();
    for (const x of r.results || []) runs.set(x.source_id, x); } catch { dbState = 'not_migrated'; } }
  const now = Date.now();
  const sources = list.map(s => {
    let health = s.enabled ? 'ok' : 'disabled';
    if (s.enabled && /-> D1/.test(s.via)) { const r = runs.get(s.id);
      health = dbState !== 'bound' ? (dbState === 'not_bound' ? 'database_not_bound' : 'database_not_migrated') : !r ? 'awaiting_first_run' : !r.last_ok ? 'failing'
        : now - Date.parse(r.last_ok) > 2 * s.cadenceHours * 3600e3 ? 'stale' : 'ok';
      return {...s, health, lastRun:r?.last_run || null, lastOk:r?.last_ok || null}; }
    return {...s, health};
  });
  return fsPriceJson({version:FS_PRICE_VERSION, release:VERSION, market, database:dbState, sources}, 200, {'Cache-Control':'public, max-age=300'});
}
async function fsPricesRoute(request,env,ctx) {
  const url=new URL(request.url);
  const publicPath=url.pathname.startsWith('/prices/service/') ? url.pathname.slice('/prices/service/'.length) :
    url.pathname.startsWith('/api/prices/') ? url.pathname.slice('/api/prices/'.length) : null;
  if(publicPath===null)return null;
  if(!fsPriceSameOrigin(request))return request.method==='POST'&&publicPath==='outcome' ? new Response(null,{status:204,headers:{'Cache-Control':'no-store','X-FoodScan-Dropped':'origin'}}) : fsPriceJson({error:'origin_not_allowed'},403);
  if(url.pathname==='/api/prices/admin/import')return fsPriceAdminImport(request,env);
  if(publicPath==='links/review')return fsPriceLinkReview(request,env); // 101: admin review of shopper links (token-protected)
  const canPost=publicPath==='compare'||publicPath==='confirm'||publicPath==='outcome';
  if(!['GET','HEAD',...(canPost?['POST']:[])].includes(request.method))return fsPriceJson({error:'method_not_allowed'},405,{Allow:canPost?'GET, HEAD, POST':'GET, HEAD'});
  if(request.method==='HEAD'){ // 108.6: HEAD gives the status GET would give (unknown path 404, bad barcode 400, POST-only 405), with no upstream work
    const h={'Cache-Control':'no-store','X-FoodScan-Version':FS_PRICE_VERSION,'Content-Type':'application/json; charset=utf-8'};
    if(publicPath==='confirm')return new Response(null,{status:405,headers:{...h,Allow:'POST'}});
    if(publicPath==='outcome')return new Response(null,{status:405,headers:{...h,Allow:'GET, POST'}});
    if(!['health','status','peek','sources','demand','compare','search'].includes(publicPath))return new Response(null,{status:404,headers:h});
    if(publicPath==='compare'&&(!fsPriceValidBarcode(url.searchParams.get('barcode')||'')||!fsPriceScope(url,request)))return new Response(null,{status:400,headers:h});
    if(publicPath==='search'&&fsPriceText(url.searchParams.get('q')||'',80).length<2)return new Response(null,{status:400,headers:h});
    return new Response(null,{status:200,headers:h});
  }
  if(publicPath==='health')return fsPriceHealth(request,env);
  if(publicPath==='status'){
    let probe='not_run'; const webCredits=await fsWebBudgetNow(env);
    if(url.searchParams.get('probe')==='1'){
      try{const r=await fetch('https://prices.openfoodfacts.org/api/v1/status',{headers:{'Accept':'application/json','User-Agent':`FoodScan/${FS_PRICE_VERSION} (https://food-scan.gearuptofit.com)`},signal:AbortSignal.timeout(4000)});probe=r.ok?'responding':'http_'+r.status;}
      catch{probe='network_unavailable';}
    }
    return fsPriceJson({version:FS_PRICE_VERSION,route:'ready',endpoint:url.pathname,serverSideProxy:true,sources:{webSearch:(env?.FS_WEB_PRICES||fsWebConfigured(env))?(env?.WEBCLAW_API_KEY?'on (webclaw, prices read by code; WEBCLAW_API_KEY and FOODSCAN_PRICES_DB present)':'on (FIRECRAWL_API_KEY, ANTHROPIC_API_KEY and FOODSCAN_PRICES_DB present)'):'off (needs the D1 binding FOODSCAN_PRICES_DB and the secret WEBCLAW_API_KEY, or FIRECRAWL_API_KEY with ANTHROPIC_API_KEY)',openPrices:'public_api',licensedFeeds:env?.FOODSCAN_PRICES_DB?'configured':'not_configured',observatory:'seed+d1',ekatanalotis:'seed_historical',retailerWeb:'seed+d1 (bazaar-online.gr, lidl.gr, kritikos-sm.gr + live product-page check)'},health:'/api/prices/health',probe,
      policy:'evidence_only: no estimated, benchmark or multiplier prices; missing prices are reported as not available',currentDays:FS_PRICE_CURRENT_DAYS,...(webCredits?{webCredits}:{}),
      sourceLicenses:{openPrices:FS_PRICE_LICENSES['op:'],observatory:FS_GR_SOURCES.posokanei.license,ekatanalotis:FS_GR_SOURCES.ekatanalotis.license,bazaar:FS_GR_SOURCES.bazaar.license,lidl:FS_GR_SOURCES.lidl.license,kritikos:FS_GR_SOURCES.kritikos.license,licensedFeeds:'per feed (license_ref on every row)'}});
  }
  if(publicPath==='peek')return fsPricePeek(request,env,ctx,url);
  if(publicPath==='search')return fsPriceSearch(request,env,ctx,url);
  if(publicPath==='sources')return fsPriceSources(request,env,url);
  if(publicPath==='confirm')return fsPriceConfirm(request,env);
  if(publicPath==='demand')return fsPriceDemand(env);
  if(publicPath==='outcome')return fsPriceOutcome(request,env,url);
  if(publicPath!=='compare')return fsPriceJson({error:'not_found'},404);
  const code=url.searchParams.get('barcode')||'',scope=fsPriceScope(url, request);
  if(!fsPriceValidBarcode(code)||!scope)return fsPriceJson({error:'invalid_query',message:'Provide a valid 8/12/13/14-digit GTIN, an optional two-letter market (country) and an optional latitude, longitude and radius (1–50 km).'},400);
  scope.marketSource = fsMarketCode(url.searchParams.get('market')) ? 'choice' : (fsMarketCode(request.cf?.country) || fsMarketCode(request.headers.get('CF-IPCountry'))) ? 'network' : scope.market ? 'default' : 'unknown';
  if (!scope.market) return fsPriceJson(fsMarketUnknownPayload(code), 200, {'Cache-Control':'no-store'});   // 102: never Greek prices for a visitor nobody can place
  const greekMarket = scope.market === 'GR';
  const cache = typeof caches!=='undefined' ? caches.default : null;
  const cacheURL=new URL(url.origin+'/prices/cache/v'+FS_PRICE_VERSION+'/'+scope.market+'/'+fsPriceKey(code));
  if(scope.nearby){cacheURL.searchParams.set('lat',String(scope.lat));cacheURL.searchParams.set('lon',String(scope.lon));cacheURL.searchParams.set('r',String(scope.radius));}
  if(url.searchParams.get('web')==='0')cacheURL.searchParams.set('web','0');
  const pkId=fsObsId(url.searchParams.get('pk'));   // 82: an observatory product the shopper confirmed for this barcode
  if(pkId)cacheURL.searchParams.set('pk',pkId);
  const noId=pkId?'':fsObsId(url.searchParams.get('no')); // 116: "not this product" (a name link this shopper refused)
  if(noId)cacheURL.searchParams.set('no',noId);
  const cacheKey=new Request(cacheURL.toString());
  // 78: ?fresh=1 (sent on a rescan or "Try again") skips the edge copy and asks every source again.
  const forceFresh=url.searchParams.get('fresh')==='1';
  if(cache&&!forceFresh){try{const cached=await cache.match(cacheKey);if(cached)return cached;}catch{}}
  /* 105: quick=1 (sent by the app from 105 on) asks for the answer in two steps when a shop's page is slow: this request returns as
   * soon as the fast sources are in and the shops have had FS_LIVE_QUICK_MS, with any shop price still being checked shown as
   * "last seen" and marked livePending; the app then asks once more WITHOUT quick, and that request joins the check already running
   * in this worker (fsLiveSettling) or reads the finished answer from the edge cache. A request without quick waits as before, so an
   * app tab from before 105 behaves exactly as it did. */
  const quick = url.searchParams.get('quick') === '1', started = Date.now();
  // 109: plus how long each shop's own page took (shop;desc=bazaar;dur=…), when it answered within this request
  const shops = p => Object.entries(p?.providers || {}).filter(([, v]) => Number.isFinite(v?.liveMs)).map(([k, v]) => `shop;desc="${k}";dur=${v.liveMs}`);
  const timing = (extra, p) => [`sources;dur=${Date.now() - started}`, ...shops(p), ...(extra ? [extra] : [])].join(', ');
  if (!quick && !forceFresh) { const running = fsLiveSettling.get(cacheKey.url);
    if (running && Date.now() - running.at > FS_LIVE_JOIN_MS) fsLiveSettling.delete(cacheKey.url);
    else if (running) { const done = await running.task.catch(() => null); if (done) return fsPriceJson(done.payload, 200, {...done.headers, 'Server-Timing':timing('live;desc="joined"')}); } }
  if(!fsPriceCanFetch(request.headers.get('CF-Connecting-IP')||'unknown'))return fsPriceJson({error:'rate_limited',message:'Please retry shortly.'},429,{'Retry-After':'60'});
  const none = {items:[],providers:{},product:null,pack:null};
  const preTask = greekMarket ? fsWebPrefill(request, env, code).catch(()=>null) : Promise.resolve(null); // 93; 105: read beside the other sources, not after them
  const metaTask = fsPriceLocalCatalogueMeta(request, env, code).catch(()=>null);
  const namedTask = greekMarket && !pkId ? fsNamedNow(request, env, code, metaTask).catch(()=>null) : Promise.resolve(null); // 116: beside the other sources
  const [meta, open, licensed, first, huLive, intlFeed] = await Promise.all([
    metaTask,
    fsPriceOpenOffers(code, scope, env, request, { quick }),
    fsPriceLicensedOffers(env, code, scope),
    // 83: the Greek official and web-shop sources are consulted only for the Greek market
    greekMarket ? fsGrSeedOffers(request, env, code, Date.now(), {liveBudgetMs:quick ? FS_LIVE_QUICK_MS : 0}).catch(()=>none) : Promise.resolve(none),
    scope.market === 'HU' && !scope.nearby ? fsHuArfigyeloOffers(code, scope, env, { quick }).catch(()=>null) : Promise.resolve(null),
    !greekMarket && !scope.nearby ? fsIntlOffers(request, env, code, scope.market).catch(()=>null) : Promise.resolve(null),
  ]);
  if (huLive) {
    first.items.push(...(huLive.items || []));
    if (huLive.pack && !first.pack) first.pack = huLive.pack;
    if (huLive.provider) first.providers.arfigyelo = huLive.provider;
  }
  if (intlFeed) {
    first.items.push(...(intlFeed.items || []));
    if (intlFeed.provider) first.providers.intlFeed = intlFeed.provider;
  }
  const pre = await preTask, namedNow = await namedTask, once = {};
  /** Everything after the sources: confirmations, shared links, prices found ahead, the paid web search (never for a snapshot), and the payload. */
  const finish = async (official, snapshot) => {
    // 82: a confirmation is used only while this barcode has no observatory link of its own (a reviewed or exact link always wins).
    if(greekMarket&&pkId&&!official.providers?.posokanei?.linked){
      const c=await (once.pk ||= fsObsConfirmed(request, env, code, pkId).catch(()=>null));
      if(c){official.items.push(...c.items);if(c.items.length)official.linkMatch='user-confirmed';if(c.pack&&!official.pack)official.pack=c.pack;}
      official.confirmed={id:pkId,name:c?.name||'',offers:c?.items.length||0,status:!c?'unavailable':!c.found?'not_found':c.items.length?'ok':'no_prices'};
    }
    // 91: a link shared by shoppers (2+ independent confirmations), when this barcode has no observatory link of its own and no choice on this device
    if(greekMarket&&!official.providers?.posokanei?.linked&&!official.confirmed){
      const link=(await (once.links ||= fsCommunityLinks(env,[code]))).get(fsPriceKey(code));
      if(link){const c=await (once.community ||= fsCommunityOffers(request,env,code,link).catch(()=>null));
        if(c?.found){official.items.push(...c.items);if(c.items.length)official.linkMatch='community-confirmed';if(c.pack&&!official.pack)official.pack=c.pack;official.community={id:link.pk_id,name:c.name,confirmations:link.confirmations,offers:c.items.length};}}
    }
    // 116: the observatory product this barcode's own name points to, when nothing stronger tied it
    if(greekMarket&&!official.confirmed){const named=official.nameLink||namedNow;fsNamedUse(official,fsPriceKey(code),named,noId,named?await (once.refused ||= fsNamedRefused(env,[code])):undefined);}
    let web = pre ? await fsWebPreOffers(pre, code, scope, meta).catch(()=>({status:'disabled',items:[]})) : {status:'disabled',items:[]}, payload = fsPriceBuildPayload({code, scope, meta, open, licensed, official, web});
    const preWeb = pre ? web : null;
    // Zero-credit live confirmation of known prefilled shop pages at scan time: turns "lastSeen" into a live-confirmed current price without spending Webclaw credits.
    if (!snapshot && pre?.known?.urls?.length && payload.summary.currentOffers === 0 && url.searchParams.get('web') !== '0' && env?.FS_SHOP_LIVE !== '0' && env?.FS_WEB_DIRECT !== '0' && typeof fsWebDirectKnown === 'function') {
      const qDirect = { code: fsPriceKey(code), market: scope.market, name: meta?.name || '', brand: meta?.brand || '', quantity: meta?.quantity || '', currencies: fsMarketCurrencies(scope.market) || ['EUR'] };
      const d = await fsWebDirectKnown(qDirect, pre.known.urls, undefined, new Date(), quick ? 950 : 2500).catch(() => null);
      if (d?.offers?.length) {
        const nowIso = new Date().toISOString();
        const liveRes = { status: 'ok_with_data', items: d.offers, checkedAt: nowIso, cached: false };
        const liveWeb = await fsPriceWebOffers({ FS_WEB_PRICES: { lookup: async () => liveRes } }, code, scope, meta, false).catch(() => null);
        if (liveWeb?.items?.length) {
          web = { ...liveWeb, items: liveWeb.items.map(o => ({ ...o, origin: 'live', liveConfirmed: true, liveUnconfirmed: false, lastSeen: false })) };
          payload = fsPriceBuildPayload({ code, scope, meta, open, licensed, official, web });
          if (env?.FOODSCAN_PRICES_DB && typeof fsWebSave === 'function') ctx?.waitUntil?.(fsWebSave(env.FOODSCAN_PRICES_DB, qDirect, liveRes).catch(() => {}));
        }
      } else if (d && d.checked > 0 && d.outOfStockUrls?.length === d.checked) {
        web = { status: 'ok_empty', items: [], checkedAt: new Date().toISOString() };
        payload = fsPriceBuildPayload({ code, scope, meta, open, licensed, official, web });
      }
    }
    // 84: the web search costs money, so it runs only when the cheap sources left this barcode without a CURRENT price in the shopper's market (or the shopper
    // asked again). deep=1 is the app's follow-up to a search that was still running: it waits for the whole search inside its own request.
    // 105: never for a snapshot: a shop price that is only still being checked must not start a paid search.
    // 113.1: a price the daily job read in a shop in the last 3 days (as long as a live answer is kept) is not paid for again; an older one is read again on its own page.
    const preFresh = !forceFresh && (preWeb?.items || []).some(o => o.ageDays <= 3);
    const webSvc = snapshot || url.searchParams.get('web') === '0' ? null : fsWebService(env, ctx, url.searchParams.get('deep') === '1', request.headers.get('CF-Connecting-IP') || '', {known:pre?.known, noSpend:preFresh, quick});
    if (webSvc && payload.summary.currentOffers === 0) {
      web = await fsPriceWebOffers({FS_WEB_PRICES:webSvc}, code, scope, meta, forceFresh).catch(()=>({status:'unavailable',items:[]}));
      if (preWeb && !(web.items||[]).length) web = preWeb; // 93: a live search that finds nothing never hides the prices found ahead
      payload = fsPriceBuildPayload({code, scope, meta, open, licensed, official, web});
    }
    // 78: an answer with any provider down is never cached (the next scan asks again). Complete answers are kept 10 minutes. 84: nor while the web search is still running.
    const ttl = !snapshot && payload.providerSummary.unavailable === 0 && payload.status !== 'temporarily_unavailable' && web.status !== 'pending' && !(quick && open.liveStatus === 'unavailable') ? 600 : 0;
    return {payload, ttl, headers:{'Cache-Control':ttl?`public, max-age=0, s-maxage=${ttl}`:'no-store','X-Price-Cache-TTL':String(ttl)}};
  };
  const keep = done => { if(cache&&done.ttl){try{ctx?.waitUntil?.(cache.put(cacheKey,new Response(JSON.stringify(done.payload),{status:200,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','X-FoodScan-Version':FS_PRICE_VERSION,...done.headers,'Cache-Control':`public, max-age=${done.ttl}`}})).catch(()=>{}));}catch{}} };
  if (first.livePending?.length && typeof first.settle === 'function') {
    // The shops are still answering: finish in the background (kept alive by waitUntil), cache the complete answer, and let the follow-up join it.
    const settling = first.settle().then(full => finish(full, false)).then(done => { keep(done); return done; });
    // Kept by time, not by a timer (a worker can be frozen between requests): an entry is joined for FS_LIVE_JOIN_MS from its start, never later.
    const entry = {task:settling, at:Date.now()};
    for (const [k, v] of fsLiveSettling) if (Date.now() - v.at > FS_LIVE_JOIN_MS) fsLiveSettling.delete(k);
    fsLiveSettling.set(cacheKey.url, entry);
    ctx?.waitUntil?.(settling.then(() => {}, () => { if (fsLiveSettling.get(cacheKey.url) === entry) fsLiveSettling.delete(cacheKey.url); }));
    const snap = await finish(first, true);
    snap.payload.livePending = first.livePending;
    return fsPriceJson(snap.payload, 200, {...snap.headers, 'Server-Timing':timing('live;desc="pending"')});
  }
  const done = await finish(first, false);
  keep(done);
  return fsPriceJson(done.payload, 200, {...done.headers, 'Server-Timing':timing('', first)});
}
/** 105: complete answers still being finished after a quick snapshot left, by edge-cache key, so the app's follow-up joins the same shop checks. */
/* 109: the quick budget was 700 ms, counted from when the shop check starts. Measured on the live site (10 Dec), Bazaar's page took
 * about 0.7-0.9 s from Cloudflare, so nearly every quick answer ran out of time and the app had to ask twice, showing "checking the
 * shop's page" in between. 1000 ms lets a normal answer arrive in one request; a stalled shop still leaves after 1 s with the rest. */
const fsLiveSettling = new Map(), FS_LIVE_QUICK_MS = 1000, FS_LIVE_JOIN_MS = 20000;

/* END FOODSCAN PRICES 72 */

/* 108.6: like limitedText, for bytes: null once the body passes `maximum` (it stops reading there). */
async function fsLimitedBytes(response, maximum) {
  if (Number(response.headers.get('Content-Length')) > maximum) { try { await response.body?.cancel(); } catch {} return null; }
  if (!response.body?.getReader) { const b = await response.arrayBuffer(); return b.byteLength > maximum ? null : b; }
  const reader = response.body.getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > maximum) { try { await reader.cancel(); } catch {} return null; } parts.push(value); }
  const all = new Uint8Array(size); let at = 0; for (const v of parts) { all.set(v, at); at += v.byteLength; } return all.buffer;
}
