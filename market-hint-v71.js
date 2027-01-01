/* The home search box works while core.js is still downloading. Keep typed digits on the device.
 * The application will validate this input with the same handler as a normal search. */
(function () {
  var form = document.querySelector('[data-boot-search]');
  if (!form) return;
  // Keep the opening screen in the appearance chosen in Me until the app takes over.
  try {
    var theme = JSON.parse(localStorage.getItem('fs13:settings') || '{}').theme;
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    if (JSON.parse(localStorage.getItem('foodscan:me:v1') || '{}').big) document.documentElement.dataset.big = '1';
  } catch {}
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    form.dataset.pending = '1';
    form.setAttribute('aria-busy', 'true');
  });
  form.addEventListener('input', function () {
    delete form.dataset.pending;
    form.removeAttribute('aria-busy');
  });
  form.querySelector('button').disabled = false;
})();

/* FoodScan 71 market hint (ported from 59.3; widened in 102). The edge adds <meta name="fs-country"> from the visitor's network country.
 * When it is absent (local preview, privacy relay, cached shell offline), the device time zone is the next, private signal:
 * an en-US phone set to Europe/Athens shops in Greece. Only fills the gap; never overrides the edge or a saved choice.
 * 102: the 24 European zones below answer at once; every other zone in the world is looked up in prices/tz-country-v102.mjs (the IANA table). */
(function () {
  try {
    if (document.querySelector('meta[name="fs-country"]')) return;
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    function add(code) {
      if (!code || document.querySelector('meta[name="fs-country"]')) return;
      var m = document.createElement('meta');
      m.name = 'fs-country'; m.content = code; m.setAttribute('data-source', 'time-zone');
      document.head.appendChild(m);
    }
    var map = {'Europe/Athens':'GR','Asia/Nicosia':'CY','Asia/Famagusta':'CY','Europe/Berlin':'DE','Europe/Rome':'IT','Europe/Madrid':'ES','Europe/Paris':'FR','Europe/Lisbon':'PT','Europe/Amsterdam':'NL','Europe/Brussels':'BE','Europe/Vienna':'AT','Europe/Zurich':'CH','Europe/London':'GB','Europe/Dublin':'IE','Europe/Warsaw':'PL','Europe/Prague':'CZ','Europe/Bucharest':'RO','Europe/Sofia':'BG','Europe/Stockholm':'SE','Europe/Copenhagen':'DK','Europe/Oslo':'NO','Europe/Helsinki':'FI','Europe/Istanbul':'TR'};
    if (map[tz]) { add(map[tz]); return; }
    if (tz && !/^(UTC|Etc\/|GMT)/.test(tz)) import('/prices/tz-country-v102.mjs').then(function (m) { add(m.countryOfZone(tz)); }).catch(function () {});
  } catch (e) {}
})();
