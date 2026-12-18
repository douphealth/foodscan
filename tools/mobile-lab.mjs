// Throttled mobile lab for FoodScan (headless Chrome over CDP), used for the 108.4.0 and 108.5.0 speed audits (RELEASE-108.4.0.md, RELEASE-108.5.0.md).
// Usage: node tools/mobile-lab.mjs <url> [runs=2]   env: LAB_BROWSER (Chrome/Edge path), LAB_PROFILE=cold|warm (CPU profile; LAB_PROFILE_SAVE=<file> keeps the raw .cpuprofile), LAB_TRACE=<file> (cold visit timeline trace), LAB_CSS=<css> (experiment: extra stylesheet), LAB_ARGS=<extra browser flags>, LAB_WATERFALL=1 (requests until first paint) or =all (until better choices)
// LAB_INITIATOR=<regex>: on each visit, print the script stack (async parents included) that started every request matching it.
// Each run uses a fresh profile: a cold visit, then a warm revisit in the same profile.
// Throttling (Lighthouse "slow 4G" mobile): 150 ms latency, 1.6 Mbps down, 750 kbps up, CPU x4. Applied to the page AND to its
// service worker, so the worker's precache competes for bandwidth as it does on a phone.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [url, runsArg = '2'] = process.argv.slice(2);
const CHROME = process.env.LAB_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SCRATCH = process.env.LAB_TMP || os.tmpdir();
const NET = { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 };
const LAB = `(() => {
  const lab = window.__lab = { t: {}, tbt: 0 };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') lab.t.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) lab.t.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) { lab.tbt += Math.max(0, e.duration - 50); (lab.long ||= []).push([Math.round(e.startTime), Math.round(e.duration)]); } }).observe({ type: 'longtask', buffered: true }); } catch {}
  const poll = () => {
    const main = document.querySelector('main'); const txt = main ? main.textContent : '';
    if (!lab.t.grade && /Nutri-Score/.test(txt) && /lower is better|points/i.test(txt)) lab.t.grade = performance.now();
    if (!lab.t.price && /€\\s?\\d|\\d[.,]\\d{2}\\s?€/.test(txt)) lab.t.price = performance.now();
    if (!lab.t.swaps && /better choice|Better choices|swap/i.test(txt) && document.querySelectorAll('main img').length > 1) lab.t.swaps = performance.now();
    if (!lab.t.photo) { const img = document.querySelector('main article img'); if (img && img.complete && img.naturalWidth > 0) lab.t.photo = performance.now(); }
  };
  setInterval(poll, 50);
  // when the page registers its service worker (offline copy and updates start from there)
  try { const reg = navigator.serviceWorker.register.bind(navigator.serviceWorker); navigator.serviceWorker.register = (...a) => { if (!lab.t.swreg) lab.t.swreg = performance.now(); return reg(...a); }; } catch {}
})();`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function launch() {
  const profile = fs.mkdtempSync(path.join(SCRATCH, 'lab-'));
  const port = 9300 + Math.floor(Math.random() * 600);
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', ...(process.env.LAB_ARGS ? process.env.LAB_ARGS.split(' ') : []), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { try { const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = list.find(t => t.type === 'page'); if (p) return { proc, profile, ws: v.webSocketDebuggerUrl, pageId: p.id }; } catch {} await sleep(150); }
  throw new Error('browser did not start');
}
function client(wsUrl) {
  const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else for (const h of handlers) h(m); };
  const send = (method, params = {}, sessionId) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
  return { ready: new Promise(r => { ws.onopen = r; }), send, on: h => handlers.push(h), close: () => ws.close() };
}
let P = null; // page session id
async function visit(c, state, label, profile) {
  state.bytes = { page: 0, sw: 0 }; state.reqs = { page: 0, sw: 0 }; state.big = new Map();
  if (profile) { await c.send('Profiler.enable', {}, P); await c.send('Profiler.setSamplingInterval', { interval: 500 }, P); await c.send('Profiler.start', {}, P); }
  const tracing = process.env.LAB_TRACE && label.startsWith('cold') ? { events: [] } : null;
  if (tracing) { c.on(m => { if (m.method === 'Tracing.dataCollected') tracing.events.push(...m.params.value); else if (m.method === 'Tracing.tracingComplete') tracing.done?.(); });
    await c.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,loading', transferMode: 'ReportEvents' }); }
  await c.send('Page.navigate', { url }, P);
  const t0 = Date.now(); let lab = {};
  while (Date.now() - t0 < 45000) {
    await sleep(500);
    const r = await c.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__lab||{})', returnByValue: true }, P);
    try { lab = JSON.parse(r.result?.result?.value || '{}'); } catch {}
    if (lab.t?.grade && lab.t?.price && lab.t?.photo && (lab.t?.swaps || Date.now() - t0 > 25000)) break;
  }
  await sleep(8000); // let the service worker install / long tasks settle, and keep counting bytes
  if (tracing) { const done = new Promise(r => { tracing.done = r; }); await c.send('Tracing.end'); await done; fs.writeFileSync(process.env.LAB_TRACE, JSON.stringify({ traceEvents: tracing.events })); }
  if (profile) { const pr = await c.send('Profiler.stop', {}, P); if (process.env.LAB_PROFILE_SAVE) fs.writeFileSync(process.env.LAB_PROFILE_SAVE, JSON.stringify(pr.result.profile)); summarize(pr.result.profile); }
  const r = await c.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__lab||{})', returnByValue: true }, P);
  try { lab = JSON.parse(r.result?.result?.value || '{}'); } catch {}
  const nav = await c.send('Runtime.evaluate', { expression: 'JSON.stringify((()=>{const n=performance.getEntriesByType("navigation")[0];return n?{ttfb:n.responseStart,dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd}:{}})())', returnByValue: true }, P);
  const n = JSON.parse(nav.result?.result?.value || '{}');
  if (process.env.LAB_LONG) console.log('    long tasks (start+ms):', (lab.long || []).map(([t, d]) => `${t}+${d}`).join(' '));
  if (process.env.LAB_WATERFALL && label.startsWith(process.env.LAB_WATERFALL_VISIT || 'cold')) {
    const w = await c.send('Runtime.evaluate', { expression: `JSON.stringify(performance.getEntriesByType('resource').filter(e => e.startTime < ${Math.round(process.env.LAB_WATERFALL === 'all' ? (lab.t?.swaps || lab.t?.price || 30000) + 300 : (lab.t?.fcp || 4000) + 300)}).map(e => [e.name.replace(location.origin, '').slice(0, 44), e.initiatorType, Math.round(e.startTime), Math.round(e.responseEnd), e.transferSize, e.renderBlockingStatus || '']))`, returnByValue: true }, P);
    for (const r of JSON.parse(w.result?.result?.value || '[]')) console.log('   ', r.join(' '));
  }
  const f = v => (v == null ? '   -  ' : String(Math.round(v)).padStart(6));
  const top = [...state.big.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([u, b]) => `${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 48)} ${Math.round(b / 1024)}K`).join(', ');
  console.log(`${label.padEnd(5)} ttfb${f(n.ttfb)} fcp${f(lab.t?.fcp)} lcp${f(lab.t?.lcp)} load${f(n.load)} grade${f(lab.t?.grade)} price${f(lab.t?.price)} photo${f(lab.t?.photo)} swaps${f(lab.t?.swaps)} swreg${f(lab.t?.swreg)} tbt${f(lab.tbt)} | page ${Math.round(state.bytes.page / 1024)} KiB/${state.reqs.page} req, sw ${Math.round(state.bytes.sw / 1024)} KiB/${state.reqs.sw} req | sw top: ${top}`);
}
function summarize(profile) {
  const byId = new Map(profile.nodes.map(n => [n.id, n])); const self = new Map(); const dt = profile.timeDeltas; let total = 0;
  profile.samples.forEach((id, i) => { const n = byId.get(id); const d = (dt[i + 1] ?? 0) / 1000; total += d; const cf = n.callFrame;
    const key = `${cf.functionName || '(anon)'} ${cf.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0]}:${cf.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + d); });
  const byFile = new Map(); for (const [k, v] of self) { const f = k.split(' ').slice(1).join(' ').replace(/:\d+$/, '') || '(native)'; byFile.set(f, (byFile.get(f) || 0) + v); }
  console.log(`  profile: ${Math.round(total)} ms sampled`);
  console.log('  by file: ' + [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k || '(native)'} ${Math.round(v)}`).join(' | '));
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 18)) console.log(`   ${String(Math.round(v)).padStart(6)} ms  ${k}`);
  const parent = new Map(); for (const n of profile.nodes) for (const ch of n.children || []) parent.set(ch, n.id);
  const keyOf = n => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0]}:${n.callFrame.lineNumber + 1}`;
  const incl = new Map();
  profile.samples.forEach((id, i) => { const d = (dt[i + 1] ?? 0) / 1000; const seen = new Set(); let cur = id;
    while (cur != null) { const n = byId.get(cur); const k = keyOf(n); if (n.callFrame.url && !seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + d); } cur = parent.get(cur); } });
  console.log('  inclusive:');
  for (const [k, v] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, 28)) console.log(`   ${String(Math.round(v)).padStart(6)} ms  ${k}`);
}
for (let run = 1; run <= Number(runsArg); run++) {
  const b = await launch(); const c = client(b.ws); await c.ready;
  const state = { bytes: { page: 0, sw: 0 }, reqs: { page: 0, sw: 0 }, big: new Map(), urls: new Map() };
  const swSessions = new Set();
  c.on(async m => {
    const kind = m.sessionId && swSessions.has(m.sessionId) ? 'sw' : 'page';
    if (m.method === 'Target.attachedToTarget') {
      const s = m.params.sessionId, type = m.params.targetInfo.type;
      if (type === 'service_worker') { swSessions.add(s); await c.send('Network.enable', {}, s); await c.send('Network.emulateNetworkConditions', NET, s); }
      await c.send('Runtime.runIfWaitingForDebugger', {}, s);
    }
    if (m.method === 'Network.requestWillBeSent') {
      state.urls.set((m.sessionId || '') + m.params.requestId, m.params.request.url);
      // LAB_INITIATOR=<regex>: print the script stack (async parents included) that started each matching request
      if (process.env.LAB_INITIATOR && new RegExp(process.env.LAB_INITIATOR).test(m.params.request.url)) {
        const frames = []; for (let s = m.params.initiator?.stack; s && frames.length < 14; s = s.parent) for (const f of s.callFrames) frames.push(`${f.functionName || '(anon)'} ${f.url.replace(/^.*\//, '')}:${f.lineNumber + 1}`);
        console.log(`  initiator ${m.params.request.url.replace(/^https?:\/\/[^/]+/, '')}\n    ${frames.slice(0, 14).join('\n    ') || m.params.initiator?.type}`);
      }
    }
    if (m.method === 'Network.loadingFinished') {
      state.bytes[kind] += m.params.encodedDataLength; state.reqs[kind]++;
      if (kind === 'sw') { const u = state.urls.get((m.sessionId || '') + m.params.requestId) || '?'; state.big.set(u, (state.big.get(u) || 0) + m.params.encodedDataLength); }
    }
  });
  await c.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  P = (await c.send('Target.attachToTarget', { targetId: b.pageId, flatten: true })).result.sessionId;
  await c.send('Network.enable', {}, P); await c.send('Page.enable', {}, P); await c.send('Runtime.enable', {}, P);
  if (process.env.LAB_INITIATOR) { await c.send('Debugger.enable', {}, P); await c.send('Debugger.setAsyncCallStackDepth', { maxDepth: 16 }, P); }
  await c.send('Network.emulateNetworkConditions', NET, P);
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }, P);
  await c.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 823, deviceScaleFactor: 2, mobile: true }, P);
  await c.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', acceptLanguage: 'en-GB,en;q=0.9', platform: 'Android' }, P);
  await c.send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Athens' }, P);
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: LAB }, P);
  if (process.env.LAB_CSS) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(process.env.LAB_CSS || '')}; document.head.append(s); });` }, P); // experiments only
  await visit(c, state, `cold${run}`, process.env.LAB_PROFILE === 'cold');
  await visit(c, state, `warm${run}`, process.env.LAB_PROFILE === 'warm');
  c.close(); b.proc.kill();
  await sleep(500); try { fs.rmSync(b.profile, { recursive: true, force: true }); } catch {}
}
process.exit(0);
