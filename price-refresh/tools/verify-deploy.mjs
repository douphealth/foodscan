#!/usr/bin/env node
/** Is the price system actually live and trustworthy? Read-only checks of a deployed site (no credentials, no writes).
 *    node price-refresh/tools/verify-deploy.mjs [https://food-scan.gearuptofit.com] [expectedVersion] [--allow-unsigned]
 *  Exit code 0 ONLY when:
 *    - the site serves the expected release on /, /api/health and /api/prices/health,
 *    - signed remote price-data integrity is verified (status === 'ok', files > 0, mismatches === 0),
 *    - mandatory positive samples return real, dated, sourced offers (> 0, with at least one current ranked price),
 *    - mandatory negative samples return NO fabricated or estimated prices (estimate === null, synthetic GTIN => 0 offers / no_data),
 *    - confirmed observatory lookup, name-link lookup, /api/prices/search, /api/prices/peek and worldwide market isolation all pass. */
import { pathToFileURL } from 'node:url';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const UA = { 'User-Agent': 'FoodScan-verify/116' };

function validOffer(o, maxDay) {
  if (!o || typeof o !== 'object') return false;
  if (o.sourceKind === 'estimate' || o.estimated || o.synthetic) return false;
  if (typeof o.source !== 'string' || !o.source.trim()) return false;
  if (typeof o.date !== 'string' || !ISO_DAY.test(o.date) || o.date > maxDay) return false;
  const ms = Date.parse(o.date + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== o.date) return false;
  if (typeof o.price !== 'number' || !Number.isFinite(o.price) || !(o.price > 0)) return false;
  if (typeof o.currency !== 'string' || !/^[A-Z]{3}$/.test(o.currency)) return false;
  return true;
}

export async function verifyDeploy({
  base = 'https://food-scan.gearuptofit.com',
  want = '116.0.0',
  allowUnsigned = false,
  fetchImpl = globalThis.fetch,
  log = line => console.log(line),
  now = Date.now(),
} = {}) {
  const root = String(base).replace(/\/+$/, '');
  const maxDay = new Date(now + 86400000).toISOString().slice(0, 10); // allow +1 day for UTC+14 time zones abroad
  let bad = 0, warned = 0;
  const failures = [], warnings = [];
  const warn = msg => { log('  WARN  ' + msg); warned++; warnings.push(msg); };
  const ok = (c, msg) => { log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) { bad++; failures.push(msg); } };
  const get = async (p, init) => {
    try {
      const r = await fetchImpl(root + p + (p.includes('?') ? '&' : '?') + 'r=' + Math.random(), { headers: UA, ...init, signal: AbortSignal.timeout(30000) });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch {}
      return { status: r.status, text: t, json: j };
    } catch (e) {
      return { status: 0, text: String(e), json: null };
    }
  };

  log(`Checking ${root} for release ${want}`);

  // 1. Core release & health
  const h = await get('/api/health');
  ok(h.status === 200 && h.json?.version === want, `/api/health reports ${h.json?.version ?? 'nothing'} (HTTP ${h.status}, need ${want})`);

  const home = await get('/');
  ok(home.status === 200 && new RegExp('data-foodscan-version="' + want.replace(/\./g, '\\.') + '"').test(home.text), 'the home page carries release ' + want);

  // 1b. Product API: real GET on a valid known barcode + GET & HEAD on an invalid-checkdigit barcode (both must return 400)
  {
    const good = await get('/api/product/3017620422003');
    ok(good.status === 200 && Boolean(good.json?.product?.code || good.json?.product?.product_name), `GET /api/product/3017620422003 returns a valid product (HTTP ${good.status})`);
    const badGet = await get('/api/product/3017620422004');
    ok(badGet.status === 400, `GET /api/product/3017620422004 (invalid check digit) returns HTTP ${badGet.status} (need 400)`);
    const badHead = await get('/api/product/3017620422004', { method: 'HEAD' });
    ok(badHead.status === 400, `HEAD /api/product/3017620422004 (invalid check digit) returns HTTP ${badHead.status} (need 400)`);
  }

  const ph = await get('/api/prices/health');
  ok(ph.status === 200 && ph.json?.version === want, `/api/prices/health ${ph.status === 200 ? 'answers' : 'is missing (HTTP ' + ph.status + '): the deployed release has no price service'}`);

  if (ph.json) {
    ok(ph.json.sources && Object.keys(ph.json.sources).length >= 3, 'health lists the price sources');
    ok(ph.json.estimator?.status === 'removed', `no estimated prices are served (101 policy; estimator status: ${ph.json.estimator?.status ?? 'missing'})`);
    const ig = ph.json.remote?.integrity;
    log('  info  remote data: ' + (ph.json.remote?.url ?? 'none') + ' | signed manifest: ' + (ig?.status ?? 'missing') + (ig?.built ? ` (built ${ig.built}, ${ig.files} files, mismatches ${ig.mismatches ?? 0})` : ''));
    const integrityOk = Boolean(ig && ig.status === 'ok' && Number(ig.files) > 0 && (Number(ig.mismatches) || 0) === 0 && ig.keyConfigured !== false);
    if (allowUnsigned) {
      if (!integrityOk) warn(`signed remote price-data integrity not confirmed (${ig?.status ?? 'missing'}${ig?.reason ? ': ' + ig.reason : ''}; bypassed via --allow-unsigned)`);
    } else {
      ok(integrityOk, `signed remote price-data integrity verified (${ig?.status ?? 'missing'}${ig?.reason ? ': ' + ig.reason : ''}, files=${ig?.files ?? 0}, mismatches=${ig?.mismatches ?? '?'})`);
    }
    for (const [id, s] of Object.entries(ph.json.sources || {})) {
      log('  info  ' + id.padEnd(13) + ' ' + s.state + ' ' + (s.seed?.snapshot || '') + ' age ' + s.seed?.ageDays + ' d');
      // 113: a source that stopped is not a failed deployment, but it must be said: its prices are shown as "last recorded". e-katanalotis is a closed archive.
      if (id !== 'ekatanalotis' && s.seed?.ageDays > 7) warn(`${id} has brought no new prices for ${s.seed.ageDays} days: its prices show as older ones`);
    }
  } else {
    ok(false, 'signed remote price-data integrity cannot be verified without /api/prices/health JSON');
  }

  // 2. Confirmed observatory lookup (must actually resolve prices)
  {
    const o = await get('/assets/gr-obs-v82/p-0.json');
    const items = o.json?.items && typeof o.json.items === 'object' ? Object.entries(o.json.items) : [];
    const pricedEntry = items.find(([, v]) => Array.isArray(v?.p) && v.p.length > 0) || items[0];
    const id = pricedEntry?.[0] || '';
    ok(o.status === 200 && Boolean(id), `bundled observatory shard /assets/gr-obs-v82/p-0.json is readable (${items.length} products)`);
    if (id) {
      const r = await get(`/api/prices/compare?barcode=5203735000320&market=GR&web=0&pk=${id}`, { method: 'POST' });
      const c = r.json?.confirmed, confOffers = Array.isArray(r.json?.offers) ? r.json.offers : [];
      ok(r.status === 200 && c?.status === 'ok' && Number(c?.offers) > 0 && confOffers.length > 0 && confOffers.every(o => validOffer(o, maxDay)),
        `a confirmed observatory product returns real prices (status=${c?.status ?? 'none'}, offers=${c?.offers ?? 0})`);
    }
  }

  // 3. Name index, auto-name link, and /api/prices/search
  {
    const f = await get('/assets/gr-link-v116/b-index.json');
    ok(f.status === 200 && f.json?.v === 116 && Array.isArray(f.json?.keys) && f.json.keys.length > 100, `the name index is served (v=${f.json?.v ?? '?'}, brands=${f.json?.keys?.length ?? 0})`);
    let nameCode = '5201004041401';
    const r0 = await get(`/api/prices/compare?barcode=${nameCode}&market=GR&web=0`, { method: 'POST' });
    let r = r0;
    if (!r.json?.named) {
      const n0 = await get('/assets/gr-link-v116/n-00.json');
      const sure = Object.entries(n0.json?.items || {}).find(([, x]) => x?.g === 's' && Array.isArray(x.p) && x.p.length > 0);
      if (sure) {
        nameCode = sure[0].replace(/^0+(?=\d{8,})/, '');
        r = await get(`/api/prices/compare?barcode=${nameCode}&market=GR&web=0`, { method: 'POST' });
      }
    }
    const j = r.json, own = (j?.offers || []).filter(o => o.match === 'auto-name');
    ok(r.status === 200 && Boolean(j?.named?.name) && own.length > 0 && own.every(o => validOffer(o, maxDay)),
      `a name link (${nameCode}) shows its product and valid chain prices (${j?.named?.name ?? 'missing'}, ${own.length} prices)`);

    const sr = await get('/api/prices/search?q=Barilla+500g&market=GR');
    const results = Array.isArray(sr.json?.results) ? sr.json.results : [];
    const searchValid = sr.status === 200 && results.length > 0 && results.every(x => x.name && Number(x.lowestPrice) > 0 && ISO_DAY.test(String(x.date || '')) && Array.isArray(x.prices) && x.prices.length > 0);
    ok(searchValid, `/api/prices/search finds dated observatory products by name (${results.length} results)`);
  }

  // 4. Mandatory positive samples (MUST return non-empty, real, dated, sourced prices + at least one current ranked price)
  let positiveCurrent = 0;
  for (const [code, label] of [['5201004023360', 'recorded prices'], ['5449000214911', 'recorded prices (Coca-Cola)']]) {
    const r = await get(`/api/prices/compare?barcode=${code}&market=GR&web=0`, { method: 'POST' });
    const j = r.json;
    ok(r.status === 200 && j?.version === want, `positive sample ${code} (${label}): HTTP ${r.status}, release ${j?.version ?? '?'}`);
    const offers = Array.isArray(j?.offers) ? j.offers : [];
    const valid = j?.status !== 'no_data' && offers.length > 0 && offers.every(o => validOffer(o, maxDay));
    ok(valid, `positive sample ${code}: ${offers.length} valid dated offers (must be > 0, never empty)`);
    ok(j?.estimate === null, `positive sample ${code}: estimate is null`);
    if (Number(j?.summary?.currentOffers) > 0 && Number(j?.summary?.lowestCurrentPrice) > 0) positiveCurrent++;
    log(`  info  ${code} status=${j?.status} offers=${offers.length} lowestCurrent=${j?.summary?.lowestCurrentPrice ?? 'none'} estimate=${j?.estimate ? 'PRESENT' : 'none'}`);
  }
  ok(positiveCurrent > 0, `at least one positive sample has a current ranked shelf price (${positiveCurrent}/2)`);

  // 4b. /api/prices/peek positive check
  {
    const pk = await get('/api/prices/peek?codes=5201004023360,5449000214911&market=GR');
    const priced = (pk.json?.items || []).filter(i => Number(i.best?.price) > 0 || Number(i.latest?.price) > 0);
    ok(pk.status === 200 && priced.length > 0, `/api/prices/peek returns priced items (${priced.length}/2)`);
  }

  // 5. Mandatory negative samples (MUST NOT fabricate or estimate prices)
  {
    // Known unpriced barcode: must never serve an estimate; any offer if ever recorded must be real evidence
    const r1 = await get('/api/prices/compare?barcode=5203735000320&market=GR&web=0', { method: 'POST' });
    const j1 = r1.json;
    const offers1 = Array.isArray(j1?.offers) ? j1.offers : [];
    ok(r1.status === 200 && j1?.version === want && j1?.estimate === null && offers1.every(o => validOffer(o, maxDay) && o.sourceKind !== 'estimate'),
      `negative sample 5203735000320: no estimate (${j1?.estimate ? 'UNEXPECTED ESTIMATE' : 'none'}), ${offers1.length} offers`);

    // Valid-checkdigit synthetic non-existent GTIN-13: MUST return 0 offers, no estimate, no invented lowest price
    const r2 = await get('/api/prices/compare?barcode=5209999999998&market=GR&web=0', { method: 'POST' });
    const j2 = r2.json;
    ok(r2.status === 200 && j2?.version === want && j2?.status === 'no_data' && Array.isArray(j2?.offers) && j2.offers.length === 0 && j2?.estimate === null && j2?.summary?.lowestCurrentPrice === null,
      `negative control 5209999999998: status=${j2?.status ?? '?'}, offers=${j2?.offers?.length ?? '?'}, estimate=${j2?.estimate ? 'PRESENT' : 'none'} (must be 0 offers, no_data, no estimate)`);
  }

  // 6. Worldwide market isolation & currency purity
  for (const [market, currency] of [['FR', 'EUR'], ['US', 'USD'], ['GB', 'GBP'], ['JP', 'JPY']]) {
    const r = await get(`/api/prices/compare?barcode=5449000214911&market=${market}&web=0`, { method: 'POST' });
    const j = r.json;
    ok(r.status === 200 && j?.country === market && j?.currency === currency, `market ${market}: answers for ${j?.country ?? '?'} in ${j?.currency ?? '?'} (need ${market} in ${currency})`);
    ok(Array.isArray(j?.offers) && j.offers.every(o => validOffer(o, maxDay) && o.countryCode === market && (!o.rankingEligible || o.currency === currency)),
      `market ${market}: ${j?.offers?.length ?? '?'} offers, each in its own country and currency, ranked only in ${currency}`);
    ok(Boolean(j) && !Object.keys(j.providers || {}).some(k => ['observatory', 'ekatanalotis', 'bazaar', 'lidl'].includes(k)), `market ${market}: no Greek source is consulted`);
  }

  // 7. Web price search contract
  {
    const r = await get('/api/prices/compare?barcode=5449000214911&market=FR', { method: 'POST' });
    const w = r.json?.providers?.webSearch;
    ok(Boolean(w) && ['disabled', 'ok_with_data', 'ok_empty', 'unavailable'].includes(w.status), `web price search: ${w ? w.status + (w.reason ? ' (' + w.reason + ')' : '') : 'missing from the answer'}`);
    const web = (r.json?.offers || []).filter(o => String(o.id).startsWith('ws:'));
    ok(web.every(o => validOffer(o, maxDay) && o.sourceURL?.startsWith('https://') && o.countryCode === 'FR' && o.currency === 'EUR'),
      `web price search: ${web.length} web offers, each with link, date, country and currency`);
  }

  log(bad ? `\n${bad} check(s) failed: this deployment does NOT serve a verified price system.` : warned ? `\nAll checks passed, with ${warned} warning(s).` : '\nAll checks passed.');
  return { ok: bad === 0, bad, warned, failures, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const allowUnsigned = args.includes('--allow-unsigned');
  const pos = args.filter(a => !a.startsWith('--'));
  const res = await verifyDeploy({
    base: pos[0] || 'https://food-scan.gearuptofit.com',
    want: pos[1] || '116.0.0',
    allowUnsigned,
  });
  process.exit(res.ok ? 0 : 1);
}
