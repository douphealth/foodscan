#!/usr/bin/env node
/**
 * 107: say LOUDLY when a price source stops updating.
 *
 * Until 107 the daily "Refresh prices" run reported success while two sources were frozen: the observatory archive stopped on
 * 18 Nov 2026 and Bazaar answered the runner with a captcha page from 25 Nov. Each was only a line in a log nobody reads.
 *
 * This runs after the refresh, reads the manifest it wrote (sources.<id>.snapshot, .historical, .lastCrawl), and
 *   - lists every live source and its age in the run's summary, with a ::warning:: for each stale one;
 *   - keeps ONE GitHub issue per stale source open (label "price-source-stale"): opened when the source goes stale (GitHub
 *     notifies the repository's watchers, the owner by default), its body updated quietly afterwards, closed with a comment when
 *     the source is fresh again. No daily comments, no failing run: the data still publishes, the app labels old prices by date.
 *
 * Usage: node tools/source-alerts.mjs <manifest.json> [--days 3] [--dry]
 *   GITHUB_TOKEN + GITHUB_REPOSITORY: sync the issues (without them it only reports). GITHUB_STEP_SUMMARY: the summary table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LABEL = 'price-source-stale';
/** A shop's bot-verification / captcha page in place of the page asked for (seen on bazaar-online.gr from 25 Nov 2026). */
export const shopBlocked = html => /<title>\s*Bot Verification\s*<\/title>|grecaptcha\.render|lsrecaptcha/i.test(String(html).slice(0, 20000));

/** 107.1: what a robots.txt answer means for the crawl. On 9 Dec 2026 the runner got a Bazaar robots.txt "different" from the reviewed
 *  copy while the real file, read from elsewhere, was byte-identical: the runner was shown something that is not a robots file at all.
 *  Only a real robots file (HTTP 200, plain rules) that differs counts as "changed"; anything else is the shop refusing the request.
 *  Returns {ok:true}, {status:'blocked', reason, http, seen} or {status:'robots_changed', seen}. `seen`: a short plain-text excerpt. */
export function robotsVerdict(http, text, reviewed) {
  const norm = s => String(s || '').replace(/\r\n/g, '\n').trim(), t = norm(text);
  const seen = t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (shopBlocked(t)) return { status: 'blocked', reason: 'bot_verification', http, seen };
  const isRobots = /^\s*(user-agent|disallow|allow|sitemap|crawl-delay)\s*:/im.test(t) && !/<html|<!doctype/i.test(t.slice(0, 2000));
  if (http !== 200 || !isRobots) return { status: 'blocked', reason: 'not_a_robots_file', http, seen };
  if (t !== norm(reviewed)) return { status: 'robots_changed', seen };
  return { ok: true };
}
const NAMES = { posokanei: 'Government price observatory (posokanei)', bazaar: 'Bazaar web shop', lidl: 'Lidl web shop', ekatanalotis: 'e-katanalotis' };
const CAUSE = {
  bot_verification: 'The shop answers the refresh with a bot-verification (reCAPTCHA) page. That is the shop\'s choice; the refresh does not try to get past it. Options: ask the shop for permission or a data feed, or stop reading it.',
  not_a_robots_file: 'The shop answered the refresh\'s robots.txt request with something that is not a robots file (a block or error page), so it is refusing automated reading from the runner. The refresh does not try to get past it. Options: ask the shop for permission or a data feed, or stop reading it.',
  robots_changed: 'The shop\'s robots.txt changed since it was reviewed. A person must read it and update the saved copy before the crawl runs again.',
  too_small: 'The crawl ran but returned too few products, so the previous data was kept. The shop\'s pages may have changed.',
  failed: 'The crawl failed; see the run log.',
};
const dayMs = 86400e3;
const ageDays = (date, now) => { const t = Date.parse(String(date || '').slice(0, 10) + 'T00:00:00Z'); return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / dayMs)) : null; };

/** Every source that should update daily, with its age; `stale` when older than `days` or when today's crawl did not run. */
export function sourceStatus(manifest, now = Date.now(), days = 3) {
  const out = [];
  for (const [id, s] of Object.entries(manifest?.sources || {})) {
    if (!s || s.historical) continue;                     // e-katanalotis: published only when the ministry does; shown as historical
    const snapshot = s.snapshot || s.date || null, age = ageDays(snapshot, now), crawl = s.lastCrawl || null;
    const crawlFailed = !!crawl && crawl.status !== 'ok' && crawl.status !== 'skipped';
    const stale = age === null || age > days;
    out.push({ id, name: NAMES[id] || id, snapshot, ageDays: age, stale, crawl, cause: crawlFailed ? (crawl.reason || crawl.status) : null });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export const issueTitle = id => `Price source stale: ${NAMES[id] || id}`;
export function issueBody(s, run = '') {
  const why = s.cause ? (CAUSE[s.cause] || CAUSE[s.crawl?.status] || `Last crawl: ${s.crawl?.status} (${s.cause}).`) :
    (s.id === 'posokanei' ? 'The public archive the refresh reads has not published a newer snapshot. Since mid-November 2026 posokanei.gov.gr itself serves a browser-only app behind reCAPTCHA and refuses scripts (HTTP 403), so there is no other official copy to read.' : 'No newer data was published.');
  const seen = s.crawl?.seen ? `\n\nWhat the refresh received${s.crawl.http ? ` (HTTP ${s.crawl.http})` : ''}: \`${String(s.crawl.seen).replace(/`/g, "'")}\`` : '';
  return [`**${s.name}** has not updated for **${s.ageDays ?? '?'} days** (newest data: ${s.snapshot || 'unknown'}).`, '',
    `Why: ${why}${seen}`, '',
    'What users see meanwhile: these prices keep their real date. After 7 days they are shown as "last recorded" and never as current or as the cheapest; other sources are unaffected.', '',
    'This issue is kept up to date by the daily refresh and closes itself when the source is fresh again.' + (run ? `\n\nLatest run: ${run}` : ''),
    '', `<!-- foodscan-source:${s.id} -->`].join('\n');
}

/** Open, update or close one issue per source. `gh(method, path, body)` returns parsed JSON (injected for tests). */
export async function syncIssues(statuses, gh, run = '', now = Date.now()) {
  const open = await gh('GET', `/issues?state=open&labels=${LABEL}&per_page=100`) || [];
  const byId = new Map(); for (const i of open) { const m = /<!-- foodscan-source:([a-z0-9_-]+) -->/.exec(i.body || ''); if (m) byId.set(m[1], i); }
  const done = [];
  for (const s of statuses) {
    const issue = byId.get(s.id);
    if (s.stale && !issue) { const r = await gh('POST', '/issues', { title: issueTitle(s.id), body: issueBody(s, run), labels: [LABEL] }); done.push(['opened', s.id, r?.number]); }
    else if (s.stale && issue) { await gh('PATCH', `/issues/${issue.number}`, { body: issueBody(s, run) }); done.push(['updated', s.id, issue.number]); }
    else if (!s.stale && issue) {
      await gh('POST', `/issues/${issue.number}/comments`, { body: `Fresh again: newest data ${s.snapshot} (${new Date(now).toISOString().slice(0, 10)}).` });
      await gh('PATCH', `/issues/${issue.number}`, { state: 'closed', state_reason: 'completed' }); done.push(['closed', s.id, issue.number]);
    }
  }
  return done;
}

export function summary(statuses) {
  const rows = statuses.map(s => `| ${s.name} | ${s.snapshot || '?'} | ${s.ageDays ?? '?'} | ${s.stale ? '**stale**' : 'fresh'} | ${s.crawl ? s.crawl.status + (s.crawl.products != null ? ` (${s.crawl.products})` : '') : '-'} |`);
  return ['### Price sources', '', '| Source | Newest data | Days old | State | Today\'s crawl |', '| --- | --- | --- | --- | --- |', ...rows, ''].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')), dry = args.includes('--dry');
  const di = args.indexOf('--days'), days = di >= 0 ? Math.max(1, Number(args[di + 1]) || 3) : 3;
  if (!file) { console.error('usage: node tools/source-alerts.mjs <manifest.json> [--days 3] [--dry]'); process.exit(2); }
  const statuses = sourceStatus(JSON.parse(fs.readFileSync(file, 'utf8')), Date.now(), days);
  const text = summary(statuses); console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
  for (const s of statuses.filter(x => x.stale)) console.log(`::warning title=${s.name} is ${s.ageDays} days old::Newest data ${s.snapshot}.${s.cause ? ' Cause: ' + s.cause + '.' : ''} An issue labelled ${LABEL} tracks it.`);
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY;
  if (dry || !token || !repo) { console.log(dry ? 'dry run: issues not touched' : 'no GITHUB_TOKEN/GITHUB_REPOSITORY: issues not touched'); process.exit(0); }
  const run = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';
  const gh = async (method, p, body) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${p}`, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'foodscan-refresh' }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(`${method} ${p}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); return r.status === 204 ? null : r.json();
  };
  try { for (const [what, id, n] of await syncIssues(statuses, gh, run)) console.log(`issue ${what}: ${id} #${n}`); }
  catch (e) { console.log(`::warning title=Could not update the stale-source issues::${String(e.message || e).slice(0, 300)}`); }
}
