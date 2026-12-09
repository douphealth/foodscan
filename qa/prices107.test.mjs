/* 107: a price source that stops updating is reported, not hidden behind a green run.
 * Seen on 9 Dec 2026: the daily refresh had "succeeded" for two weeks while the observatory archive was frozen at 18 Nov and Bazaar
 * answered the runner with a reCAPTCHA page from 25 Nov ("Bazaar crawl too small, previous kept", every day). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceStatus, syncIssues, issueBody, issueTitle, summary, shopBlocked, LABEL } from '../price-refresh/tools/source-alerts.mjs';
import { estimatorProblem, carryEstimates } from '../price-refresh/tools/lib/estimator-gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const NOW = Date.parse('2026-12-09T15:00:00Z');
// the published manifest of 8 Dec 2026, as it was (plus a 107 crawl record for Bazaar)
const MANIFEST = { sources: {
  posokanei: { snapshot: '2026-11-18', products: 1456, ageDays: 20, stale: true },
  bazaar: { snapshot: '2026-11-24', products: 6291, lastCrawl: { date: '2026-12-09', status: 'blocked', reason: 'bot_verification' } },
  lidl: { snapshot: '2026-12-08', products: 2093, lastCrawl: { date: '2026-12-09', status: 'ok', products: 2093 } },
  ekatanalotis: { snapshot: '2026-06-16', products: 2701, historical: true } } };

test('the frozen sources of 9 Dec are stale; Lidl is fresh; the historical source is not judged', () => {
  const s = Object.fromEntries(sourceStatus(MANIFEST, NOW, 3).map(x => [x.id, x]));
  assert.deepEqual(Object.keys(s).sort(), ['bazaar', 'lidl', 'posokanei']);
  assert.equal(s.posokanei.ageDays, 21); assert.equal(s.posokanei.stale, true);
  assert.equal(s.bazaar.ageDays, 15); assert.equal(s.bazaar.stale, true); assert.equal(s.bazaar.cause, 'bot_verification');
  assert.equal(s.lidl.ageDays, 1); assert.equal(s.lidl.stale, false); assert.equal(s.lidl.cause, null);
  assert.equal(sourceStatus({ sources: { lidl: { snapshot: '2026-12-06' } } }, NOW, 3)[0].stale, false, '3 days old is still fresh');
  assert.equal(sourceStatus({ sources: { lidl: { snapshot: '2026-12-05' } } }, NOW, 3)[0].stale, true);
  assert.equal(sourceStatus({ sources: { lidl: {} } }, NOW, 3)[0].stale, true, 'no date at all is stale');
});

test('the issue says how old, why, and what users see', () => {
  const [bz] = sourceStatus(MANIFEST, NOW, 3);
  const body = issueBody(bz, 'https://github.com/o/r/actions/runs/1');
  assert.match(body, /\*\*15 days\*\*/); assert.match(body, /2026-11-24/); assert.match(body, /bot-verification \(reCAPTCHA\)/);
  assert.match(body, /does not try to get past it/); assert.match(body, /never as current or as the cheapest/);
  assert.match(body, /<!-- foodscan-source:bazaar -->/); assert.equal(issueTitle('bazaar'), 'Price source stale: Bazaar web shop');
  assert.match(issueBody(sourceStatus(MANIFEST, NOW, 3).find(x => x.id === 'posokanei')), /HTTP 403/);
  assert.match(summary(sourceStatus(MANIFEST, NOW, 3)), /\| Bazaar web shop \| 2026-11-24 \| 15 \| \*\*stale\*\* \| blocked \|/);
});

test('one issue per stale source: opened once, updated quietly, closed when fresh', async () => {
  const calls = [], issues = [];
  const gh = async (method, p, body) => {
    calls.push([method, p.replace(/\?.*/, '')]);
    if (method === 'GET') return issues.filter(i => i.state === 'open');
    if (method === 'POST' && p === '/issues') { const i = { number: 10 + issues.length, state: 'open', ...body }; issues.push(i); return i; }
    const m = /^\/issues\/(\d+)$/.exec(p); if (method === 'PATCH' && m) { Object.assign(issues.find(i => i.number === +m[1]), body); return {}; }
    return {};
  };
  const s = sourceStatus(MANIFEST, NOW, 3);
  assert.deepEqual((await syncIssues(s, gh)).map(x => x.slice(0, 2)), [['opened', 'bazaar'], ['opened', 'posokanei']]);
  assert.deepEqual(issues.map(i => i.labels), [[LABEL], [LABEL]]);
  calls.length = 0;
  assert.deepEqual((await syncIssues(s, gh)).map(x => x.slice(0, 2)), [['updated', 'bazaar'], ['updated', 'posokanei']]);
  assert.ok(!calls.some(([m, p]) => m === 'POST'), 'no new issue and no comment on a day that changes nothing');
  const fresh = sourceStatus({ sources: { ...MANIFEST.sources, bazaar: { snapshot: '2026-12-09', lastCrawl: { status: 'ok' } } } }, NOW, 3);
  assert.deepEqual((await syncIssues(fresh, gh)).map(x => x.slice(0, 2)), [['closed', 'bazaar'], ['updated', 'posokanei']]);
  assert.equal(issues.find(i => i.number === 10).state, 'closed');
  const other = [{ number: 99, state: 'open', body: 'a person wrote this, no marker' }];
  const g2 = async (m, p, b) => m === 'GET' ? other : (m === 'POST' ? { number: 100 } : {});
  assert.deepEqual((await syncIssues(fresh.filter(x => x.id === 'lidl'), g2)), [], 'an issue without the marker is never touched');
});

test('the captcha page Bazaar serves is recognised; a real shop page is not', () => {
  assert.equal(shopBlocked('<!DOCTYPE html><html><head><title>Bot Verification</title><script>var onloadCallback = function() { var cont = grecaptcha.render(\'recaptchadiv\', {});'), true);
  assert.equal(shopBlocked('<html><head><title>Bazaar - Γάλα</title></head><body><div itemtype="https://schema.org/Product">'), false);
});

test('the refresh records each crawl and stops at a captcha; the workflow reports after publishing', () => {
  const r = read('price-refresh/refresh/scripts/refresh-prices.mjs');
  assert.match(r, /import \{ shopBlocked, robotsVerdict \} from '\.\.\/\.\.\/tools\/source-alerts\.mjs'/);
  assert.match(r, /const v = robotsVerdict\(res\.status, text, fs\.readFileSync\(path\.join\(repo, saved\), 'utf8'\)\);/, 'robots.txt goes through the verdict');
  assert.match(r, /crawl\.bazaar = \{ date: today, status: 'blocked', reason: 'bot_verification' \}; throw/);
  assert.match(r, /m\.sources\[id\] = \{ \.\.\.m\.sources\[id\], lastCrawl: crawl\[id\] \}/);
  const w = read('.github/workflows/refresh-prices.yml');
  assert.match(w, /permissions:\n  contents: write\n  issues: write/);
  const pub = w.indexOf('- name: Publish to prices-data'), alert = w.indexOf('- name: Stale price sources');
  assert.ok(pub > 0 && alert > pub, 'the alert runs after the data is published');
  assert.match(w.slice(alert), /continue-on-error: true[\s\S]*run: node tools\/source-alerts\.mjs out\/manifest\.json --days 3/);
});

/* 107: the scheduled refresh of 9 Dec 2026 published NOTHING: the estimator calibrates on prices of the last 14 days, the observatory
 * and Bazaar had both left that window, 1,344 truths were left of ~7,400 and the class E gate (held-out coverage 60 % < 65 %) threw. */
const usable = { n: 900, usable: true };
const GOOD = { withEstimate: 11990, built: '2026-12-08T13:57:01.355Z', estimator: { classes: { A: usable, B: usable, C: usable, D: usable, E: usable }, holdout: { A: { coverage80: 80 }, E: { coverage80: 82 } } } };
test('an estimator that cannot calibrate keeps the previous estimates; the prices still publish', () => {
  const today = { withEstimate: 11211, estimator: { classes: { ...GOOD.estimator.classes, E: { n: 104, usable: true } }, holdout: { A: { coverage80: 79 }, E: { coverage80: 60 } } } };
  assert.equal(estimatorProblem(GOOD, GOOD), null);
  assert.equal(estimatorProblem(today, GOOD), 'class E held-out coverage 60%');
  assert.equal(estimatorProblem({ ...GOOD, estimator: { ...GOOD.estimator, classes: { ...GOOD.estimator.classes, A: { n: 30, usable: false } } } }, GOOD), 'estimator class A is not usable');
  assert.equal(estimatorProblem({ ...GOOD, withEstimate: 9000 }, GOOD), '9000 estimates, previous 11990');
  assert.equal(carryEstimates('class E held-out coverage 60%', GOOD, 64), true);
  assert.equal(carryEstimates('class E held-out coverage 60%', GOOD, 63), false, 'an incomplete previous set is never kept');
  assert.equal(carryEstimates('class E held-out coverage 60%', null, 64), false, 'nothing to keep: the gate still stops the run');
  assert.equal(carryEstimates(null, GOOD, 64), false);
  const r = read('price-refresh/refresh/scripts/refresh-prices.mjs');
  assert.match(r, /if \(estFail && !carryEst\) throw new Error\('gate: ' \+ estFail\)/);
  assert.ok(r.includes("f !== 'validation.json' && !(carryEst && /^e-\\d\\d\\.json$/.test(f))"), "today's estimate files are not copied when the previous ones are kept");
  assert.ok(r.includes('if (carryEst) for (const f of prevEst) fs.copyFileSync(path.join(prev, f), path.join(out, f));'), 'the previous ones are');
  assert.match(r, /m\.estimatorCarried = \{ from: pm\.estimatorCarried\?\.from \|\| pm\.built, reason: estFail, date: today \}/);
});

test('107.1: a block page in place of robots.txt is "blocked", not "robots changed"', async () => {
  const { robotsVerdict } = await import('../price-refresh/tools/source-alerts.mjs');
  const reviewed = 'User-agent: *\nDisallow: /checkout/\nSitemap: https://shop.example/sitemap.xml\n';
  assert.deepEqual(robotsVerdict(200, reviewed.replace(/\n/g, '\r\n') + '\n', reviewed), { ok: true }, 'same file, other line endings');
  const changed = robotsVerdict(200, reviewed + 'Disallow: /\n', reviewed);
  assert.equal(changed.status, 'robots_changed');
  const html = robotsVerdict(200, '<!DOCTYPE html><html><head><title>Access denied</title></head><body>Request blocked</body></html>', reviewed);
  assert.equal(html.status, 'blocked'); assert.equal(html.reason, 'not_a_robots_file'); assert.match(html.seen, /Access denied/);
  assert.equal(robotsVerdict(403, reviewed, reviewed).reason, 'not_a_robots_file', 'an error status is a refusal even with robots text');
  assert.equal(robotsVerdict(200, '<html><title>Bot Verification</title></html>', reviewed).reason, 'bot_verification');
  assert.equal(robotsVerdict(200, '', reviewed).status, 'blocked', 'an empty answer is not a robots file');
  const [s] = sourceStatus({ sources: { bazaar: { snapshot: '2026-11-24', lastCrawl: { date: '2026-12-10', status: 'blocked', reason: 'not_a_robots_file', http: 200, seen: 'Access denied' } } } }, { now: new Date('2026-12-10T12:00:00Z') }).filter(x => x.id === 'bazaar');
  assert.equal(s.cause, 'not_a_robots_file');
  const body = issueBody(s);
  assert.match(body, /not a robots file/); assert.match(body, /HTTP 200\): `Access denied`/); assert.doesNotMatch(body, /person must read it/);
});
