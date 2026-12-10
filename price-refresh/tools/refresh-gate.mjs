/* FoodScan 109: decides whether a scheduled price refresh should run.
 *
 * GitHub starts this repository's scheduled runs hours late: the 02:37 UTC trigger started between 00:58 and 19:49 UTC
 * (2 Nov - 9 Dec), usually around 10:00-13:00, and once not until the next day. The workflow therefore has four triggers,
 * six hours apart, and this gate lets a scheduled run go ahead only when the published data is at least MIN_HOURS old.
 * A late trigger then still refreshes the data, and the triggers after it do not repeat the same day's work.
 * A run started by hand (workflow_dispatch) always goes ahead. When the published manifest cannot be read the run goes ahead:
 * a refresh too many is harmless, a missed one is not.
 *
 * CLI: node tools/refresh-gate.mjs <manifest-url> [--min-hours 10]  (writes run=true|false to $GITHUB_OUTPUT when set) */
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIN_HOURS = 10;

/** @returns {{run:boolean, reason:string}} */
export function shouldRun({ event, built, now = Date.now(), minHours = MIN_HOURS }) {
  if (event !== 'schedule') return { run: true, reason: `started by ${event || 'hand'}` };
  const t = Date.parse(built || '');
  if (!Number.isFinite(t)) return { run: true, reason: 'published data has no readable build time' };
  const hours = (now - t) / 3600e3;
  if (hours < 0) return { run: true, reason: 'published build time is in the future' };
  return hours >= minHours
    ? { run: true, reason: `published data is ${hours.toFixed(1)} h old` }
    : { run: false, reason: `published data is only ${hours.toFixed(1)} h old (refresh again from ${minHours} h)` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const url = process.argv[2];
  const i = process.argv.indexOf('--min-hours');
  const minHours = i > 0 ? Number(process.argv[i + 1]) : MIN_HOURS;
  let built = null;
  if (url) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } });
      if (res.ok) built = (await res.json())?.built ?? null;
    } catch { /* unreadable: run */ }
  }
  const verdict = shouldRun({ event: process.env.GITHUB_EVENT_NAME, built, minHours });
  console.log(`${verdict.run ? 'run' : 'skip'}: ${verdict.reason}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${verdict.run}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Refresh gate:** ${verdict.run ? 'run' : 'skipped'}, ${verdict.reason}.\n`);
}
