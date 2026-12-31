/* The page's side of fs-find-worker: ask(job, data) -> its answer; throws when it cannot answer in time (the caller then says "could not check", never "nothing"). */
let worker = null, seq = 0, tried = false; const wait = new Map();
import { MARKETS } from './fs-lands-v119.mjs';
export const COUNTRIES = new Set(MARKETS.filter(m => m !== 'greece'));   // with a search file of their own; Greece has its own index
function start() {
  if (worker || tried) return worker; if (typeof Worker === 'undefined') { tried = true; return null; }
  try { worker = new Worker('/assets/fs-find-worker-v119.mjs', { type: 'module' }); worker.onmessage = e => { const w = wait.get(e.data?.id); if (!w) return; wait.delete(e.data.id); e.data.ok ? w.ok(e.data.value) : w.no(new Error(e.data.error)); };
    worker.onerror = e => { e.preventDefault?.(); worker = null; tried = true; const l = [...wait.values()]; wait.clear(); for (const w of l) direct(w.job, w.data).then(w.ok, w.no); }; } catch { tried = true; worker = null; }
  return worker;
}
/* no worker (an old browser, a test): the same functions here */
const direct = async (job, data) => (await import('./fs-find-worker-v119.mjs')).JOBS[job](data);
export function ask(job, data, { signal, ms = 15000 } = {}) {
  if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise((ok, no) => {
    const id = ++seq, end = f => v => { clearTimeout(timer); wait.delete(id); signal?.removeEventListener('abort', gone); f(v); }, gone = () => end(no)(new DOMException('Aborted', 'AbortError')), timer = setTimeout(() => end(no)(new Error('late')), ms);
    signal?.addEventListener('abort', gone, { once: true }); const w = start(); if (!w) return void direct(job, data).then(end(ok), end(no)); wait.set(id, { ok: end(ok), no: end(no), job, data }); w.postMessage({ id, job, data });
  });
}
/** A product is about to be shown: start the worker, load nothing else. */
export const prepare = () => { start(); };
/** Somebody touches the search field: fetch and open the country's foods now, so that the first answer is ready when the word is written.
 * 112.0.4: Greece too, whose index is a file of its own, and with the word so far (q) the files its first foods are in. Not on a phone that saves data. */
export const warmSearch = (country, q = '') => { if (COUNTRIES.has(country)) q || ask('warm', { country }, { ms: 40000 }).catch(() => {}); else if (country === 'greece' && !navigator.connection?.saveData) import('./market-catalogue-v119.mjs').then(m => m.marketCatalogue.warm?.(q)).catch(() => {}); };
