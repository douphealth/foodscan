#!/usr/bin/env node
/** Is the price system actually live? Read-only checks of a deployed site (no credentials, no writes).
 *    node tools/verify-deploy.mjs https://food-scan.gearuptofit.com [expectedVersion]
 *  Exit code 0 only when the site serves the expected release AND its price API answers with sources, dates and an estimate contract. */
const base = (process.argv[2] || 'https://food-scan.gearuptofit.com').replace(/\/+$/, '');
const want = process.argv[3] || '116.0.0';
const UA = { 'User-Agent': 'FoodScan-verify/80' };
let bad = 0, warned = 0; const warn = msg => { console.log('  WARN  ' + msg); warned++; }, ok = (c, msg) => { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) bad++; };
const get = async (p, init) => { try { const r = await fetch(base + p + (p.includes('?') ? '&' : '?') + 'r=' + Math.random(), { headers: UA, ...init, signal: AbortSignal.timeout(30000) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { status: r.status, text: t, json: j }; } catch (e) { return { status: 0, text: String(e), json: null }; } };
console.log('Checking', base, 'for release', want);
const h = await get('/api/health'); ok(h.json?.version === want, `/api/health reports ${h.json?.version ?? 'nothing'} (need ${want})`);
const home = await get('/'); ok(new RegExp('data-foodscan-version="' + want.replace(/\./g, '\.') + '"').test(home.text), 'the home page carries release ' + want);
const ph = await get('/api/prices/health'); ok(ph.status === 200 && ph.json?.version === want, `/api/prices/health ${ph.status === 200 ? 'answers' : 'is missing (HTTP ' + ph.status + '): the deployed release has no price service'}`);
if (ph.json) { ok(ph.json.sources && Object.keys(ph.json.sources).length >= 3, 'health lists the price sources'); ok(ph.json.estimator?.status === 'removed', `no estimated prices are served (101 policy; estimator status: ${ph.json.estimator?.status ?? 'missing'})`); const ig = ph.json.remote?.integrity; console.log('  info  remote data:', ph.json.remote?.url, '| signed manifest:', ig?.status ?? 'unknown', ig?.built ? '(built ' + ig.built + ', ' + ig.files + ' files)' : ''); if (ig && ig.status !== 'ok') console.log('  WARN  the daily price refresh is NOT used (' + ig.status + (ig.reason ? ': ' + ig.reason : '') + '): the site shows the prices bundled with this release. See SETUP.md section 4c.'); for (const [id, s] of Object.entries(ph.json.sources || {})) { console.log('  info ', id.padEnd(13), s.state, s.seed?.snapshot || '', 'age', s.seed?.ageDays + ' d');
  // 113: a source that stopped is not a failed deployment, but it must be said: its prices are shown as "last recorded". e-katanalotis is a closed archive.
  if (id !== 'ekatanalotis' && s.seed?.ageDays > 7) warn(`${id} has brought no new prices for ${s.seed.ageDays} days: its prices show as older ones`); } }
// 113: "is this your product?" must find the food that was confirmed (from 19 December 2026 an empty file of the day hid all of them)
{ const o = await get('/assets/gr-obs-v82/p-0.json'), id = Object.keys(o.json?.items || {})[0]; const r = id ? await get(`/api/prices/compare?barcode=5203735000320&market=GR&pk=${id}`, { method: 'POST' }) : null, c = r?.json?.confirmed; if (!id) warn('the bundled observatory file could not be read'); else ok(c?.status === 'ok' || c?.status === 'no_prices', `a confirmed observatory product is found (${c?.status ?? 'no answer'})`); }
// 116: a barcode tied to the observatory by name answers with that product's dated prices, and says which product it is
{ const f = await get('/assets/gr-link-v116/b-index.json'); ok(f.json?.v === 116, 'the name index is served'); const r = await get('/api/prices/compare?barcode=5201004041401&market=GR', { method: 'POST' }), j = r.json, n = (j?.offers || []).filter(o => o.match === 'auto-name').length;
  if (j?.named) ok(Boolean(j.named.name) && n > 0, `a name link shows its product: ${j.named.name}, ${n} prices`); else warn('5201004041401 has no name link today (the daily files may have changed it)'); }
for (const [code, label] of [['5201004023360', 'recorded prices'], ['5203735000320', 'no recorded price (no estimate since 81)'], ['5449000214911', 'recorded prices (Coca-Cola)']]) {
  const r = await get(`/api/prices/compare?barcode=${code}`, { method: 'POST' });
  const j = r.json; ok(r.status === 200 && j?.version === want, `price lookup ${code} (${label}): HTTP ${r.status}, release ${j?.version ?? '?'}`);
  if (j && Array.isArray(j.offers)) { const sourced = j.offers.every(o => o.source && o.date && o.price > 0); ok(sourced, `${code}: ${j.offers.length} offers, each with source, date and price`); console.log(`  info  ${code} status=${j.status} lowestCurrent=${j.summary?.lowestCurrentPrice} estimate=${j.estimate ? j.estimate.cls + ' ' + j.estimate.unitLow + '-' + j.estimate.unitHigh : 'none'}`); }
}
// 83: worldwide. The same barcode asked for other markets must answer for THAT market and currency (no Greek assumptions leaking through).
for (const [market, currency] of [['FR', 'EUR'], ['US', 'USD'], ['GB', 'GBP'], ['JP', 'JPY']]) {
  const r = await get(`/api/prices/compare?barcode=5449000214911&market=${market}`, { method: 'POST' }); const j = r.json;
  ok(r.status === 200 && j?.country === market && j?.currency === currency, `market ${market}: answers for ${j?.country ?? '?'} in ${j?.currency ?? '?'} (need ${market} in ${currency})`);
  if (j && Array.isArray(j.offers)) ok(j.offers.every(o => o.countryCode === market && o.currency && o.source && o.date && o.price > 0 && (!o.rankingEligible || o.currency === currency)), `market ${market}: ${j.offers.length} offers, each in its own country and currency, ranked only in ${currency}`);
  if (j) ok(!Object.keys(j.providers || {}).some(k => ['observatory', 'ekatanalotis', 'bazaar', 'lidl'].includes(k)), `market ${market}: no Greek source is consulted`);
}
// 84: the web price search reports whether it is switched on; when it is, no web price may rank without a link, a date and a shop of the shopper's country.
{ const r = await get('/api/prices/compare?barcode=5449000214911&market=FR', { method: 'POST' }); const w = r.json?.providers?.webSearch;
  ok(Boolean(w) && ['disabled', 'ok_with_data', 'ok_empty', 'unavailable'].includes(w.status), `web price search: ${w ? w.status + (w.reason ? ' (' + w.reason + ')' : '') : 'missing from the answer'}`);
  const web = (r.json?.offers || []).filter(o => String(o.id).startsWith('ws:'));
  ok(web.every(o => o.sourceURL?.startsWith('https://') && o.date && o.countryCode === 'FR' && o.currency === 'EUR'), `web price search: ${web.length} web offers, each with link, date, country and currency`); }
console.log(bad ? `\n${bad} check(s) failed: this deployment does NOT serve the price system.` : warned ? `\nAll checks passed, with ${warned} warning(s).` : '\nAll checks passed.'); process.exit(bad ? 1 : 0);
