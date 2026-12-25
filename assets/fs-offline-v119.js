/* The Greek catalogue kept on the device, for shops without a signal. One tap, about 15 MB, one tap to take it away. The service worker answers /assets/ from any cache, so nothing else changes. */
import { html, u, on, icon, num, toast } from './fs-ui-v119.js';
const ROOT = '/assets/greece-r20261208/', BOX = 'foodscan-greece-r20261208', MARK = ROOT + 'kept';
const can = () => 'caches' in globalThis && 'serviceWorker' in navigator;
let state = { is: 'ask', done: 0, all: 0 }, stop = null; const watchers = new Set(), tell = () => watchers.forEach(f => f());
/** 'none' (this browser cannot), 'off', 'busy', 'on' */
export async function kept() { if (!can()) return 'none'; if (stop) return 'busy'; try { return (await caches.has(BOX)) && (await (await caches.open(BOX)).match(MARK)) ? 'on' : 'off'; } catch { return 'none'; } }
export async function keep() {
  if (!can() || stop) return false; stop = new AbortController(); const signal = stop.signal; state = { is: 'busy', done: 0, all: 0 }; tell();
  try {
    for (const k of await caches.keys()) if (k.startsWith('foodscan-greece-') && k !== BOX) await caches.delete(k);
    const box = await caches.open(BOX), index = await fetch(ROOT + 'index.json', { signal }); if (!index.ok) throw new Error('index'); const doc = await index.clone().json(), files = ['categories.json', 'search.json', ...Array.from({ length: doc.barcodeBuckets || 0 }, (_, i) => `codes-${String(i).padStart(2, '0')}.json`), ...Object.keys(doc.shards || {})]; await box.put(ROOT + 'index.json', index);
    const list = [...new Set(files)].filter(f => /^[a-z0-9-]+\.json$/.test(f)); state.all = list.length; let i = 0;
    await Promise.all([1, 2, 3].map(async () => { while (i < list.length) { const f = ROOT + list[i++]; if (!(await box.match(f))) { const r = await fetch(f, { signal }); if (!r.ok) throw new Error(f); await box.put(f, r); } state.done++; tell(); } }));
    await box.put(MARK, new Response('1')); try { await navigator.storage?.persist?.(); } catch {}
    state.is = 'on'; return true;
  } catch (e) { state.is = 'off'; state.err = signal.aborted ? '' : e?.name === 'QuotaExceededError' ? 'room' : 'net'; return false; } finally { stop = null; tell(); }
}
export async function drop() { stop?.abort(); await caches.delete(BOX); state = { is: 'off', done: 0, all: 0 }; tell(); }
const body = () => state.is === 'on' ? html`<p class="n-line is-still">${icon('check', 20)}<span>${u('Works in shops without a signal', 'Δουλεύει και σε μαγαζί χωρίς σήμα')}<small>${u('12,601 foods sold in Greece are on this device.', '12.601 τρόφιμα που πωλούνται στην Ελλάδα είναι στη συσκευή σου.')}</small></span><button type="button" class="n-btn n-btn--soft" data-act="o:drop">${u('Remove', 'Βγάλ’ τα')}</button></p>`
  : state.is === 'busy' ? html`<p class="n-line is-still" role="status">${icon('refresh', 20)}<span>${u('Keeping them…', 'Τα κρατάμε…')} ${state.all ? num(state.done / state.all * 100, 0) + '%' : ''}<i class="d-fill"><i data-css="width:${state.all ? Math.round(state.done / state.all * 100) : 0}%"></i></i></span><button type="button" class="n-btn n-btn--soft" data-act="o:drop">${u('Stop', 'Σταμάτα')}</button></p>`
  : html`<button type="button" class="n-line" data-act="o:keep">${icon('bolt', 20)}<span>${u('Work without a signal', 'Να δουλεύει χωρίς σήμα')}<small>${state.err === 'room' ? u('There is no room on this device.', 'Δεν υπάρχει χώρος στη συσκευή.') : state.err === 'net' ? u('The connection stopped. Tap to go on.', 'Κόπηκε η σύνδεση. Πάτα για να συνεχίσει.') : u('Keep the Greek catalogue here: 15 MB, once. Better on Wi-Fi.', 'Κράτα εδώ τον ελληνικό κατάλογο: 15 MB, μία φορά. Καλύτερα με Wi-Fi.')}</small></span>${icon('down', 18)}</button>`;
/** Mounts the one row into a host; returns the clean-up. */
export function offlineRow(host, paint) {
  if (!host || !can()) return () => {}; const draw = () => { if (host.isConnected) paint(host, body()); }; watchers.add(draw);
  kept().then(k => { if (k === 'none') { host.hidden = true; return; } if (k !== 'busy') state.is = k; draw(); });
  on('o:keep', async () => { if (await keep()) toast(u('Ready. It works without a signal now.', 'Έτοιμο. Δουλεύει πια και χωρίς σήμα.'), { tone: 'good' }); }); on('o:drop', () => drop());
  return () => watchers.delete(draw);
}
