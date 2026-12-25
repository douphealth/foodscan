/* The one door to photo reading.
 *   readPhoto(file, { what: 'nutrition' | 'ingredients', way: 'device' | 'server', agreed, lang, onStatus, signal })
 * gives, for a table:       { ok, what, way, n: {kj, kcal, fat, saturatedFat, carbohydrates, sugars, fiber, protein, salt}, basis: 'g' | 'ml', basisSure, serving: {n, unit, text}, sure: {field: 'high' | 'fair' | 'look' | 'none'}, why: {field: [reasons]}, from, complete, confirmed: false }
 * and for an ingredient list: { ok, what, way, text, contains, language, complete, doubt: [], allergens: 'unknown', confirmed: false }
 * When it does not work: { ok: false, reason, way } and, where the phone can still do it, next: 'device'.
 * `agreed` must be true for the server way: the photo leaves the phone. Without it nothing is sent. `confirmed` is always false here: only the confirm step may keep numbers (confirmed(), below). */
import { fromText, fromServer, check, ingredients, ingredientsFromText, FIELDS } from './fs-label-v119.mjs';
export const DEVICE_MB = { latin: 9.3, el: 12.6 }; // what a visitor downloads the first time, compressed: runtime 3.0, line finder 1.8, reader 4.5 or 7.8 (measured 24 December 2026)
const HERE = '/assets/photo-r20261224/'; let thread = null, seq = 0; const jobs = new Map();
function ask(photo, opts, onStatus, signal) {
  if (!thread) { thread = new Worker(HERE + 'ocr-worker.mjs', { type: 'module' }); thread.onmessage = e => { const j = jobs.get(e.data.id); if (!j) return; if (e.data.status) { j.onStatus?.(e.data.status); return; } jobs.delete(e.data.id); e.data.ok ? j.done(e.data.result) : j.fail(new Error(e.data.error)); }; thread.onerror = () => { stop('engine'); }; }
  return new Promise((done, fail) => { const id = ++seq; jobs.set(id, { done, fail, onStatus }); signal?.addEventListener('abort', () => { if (jobs.has(id)) stop('aborted'); }, { once: true }); thread.postMessage({ id, photo, ...opts }); });
}
/** Ends the thread and frees its memory (about 150 MB while it works). */
export function stop(reason = 'stopped') { thread?.terminate(); thread = null; for (const j of jobs.values()) j.fail(new Error(reason)); jobs.clear(); }
const proven = r => FIELDS.reduce((s, k) => s + ({ high: 3, fair: 2, look: 1 }[r.sure?.[k]] || 0), 0) + (r.complete ? 6 : 0);
/** Table on the device. A blurred photo is often read better when it is made smaller, so an incomplete first try gets one more. `run` can be replaced in tests. */
export async function deviceTable(photo, opts, run) { let best = null, text = ''; for (const side of [1280, 704]) { const t = await run(photo, { ...opts, side }), r = check(fromText(t.text)); if (!best || proven(r) > proven(best)) { best = r; text = t.text; } if (best.complete && !best.faults.length) break; } return { ...best, text }; }

/** What a phone sends: long side 1400 px, JPEG. A new picture is drawn, so place, time and camera data of the original are not in it. */
export async function shrink(file, side = 1400) { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, side / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close?.(); for (const q of [0.82, 0.7, 0.55]) { const o = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (o && o.size <= 700000) return o; } throw new Error('size'); }
async function send(file, what, { lang, signal, url }) {
  const body = await shrink(file), stopAt = AbortSignal.timeout(30000), r = await fetch(`${url}?what=${what}&lang=${encodeURIComponent(lang)}`, { method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-foodscan-photo': 'agreed' }, body, credentials: 'omit', cache: 'no-store', signal: signal ? AbortSignal.any([signal, stopAt]) : stopAt });
  const j = await r.json().catch(() => null); if (!r.ok || !j?.ok) return { ok: false, reason: j?.reason || 'server' }; return { ok: true, answer: j.answer };
}
export async function readPhoto(file, { what = 'nutrition', way = 'device', agreed = false, lang = 'en', script = lang === 'el' ? 'el' : 'latin', models = HERE + 'models/', url = '/api/photo-read', onStatus, signal } = {}) {
  if (!(file instanceof Blob) || !/^image\//.test(file.type || 'image/')) return { ok: false, what, way, reason: 'notPhoto' };
  if (way === 'server') { if (agreed !== true) return { ok: false, what, way, reason: 'notAgreed', next: 'device' }; onStatus?.('send');
    try { const s = await send(file, what, { lang, signal, url }); if (!s.ok) return { ok: false, what, way, reason: s.reason, next: 'device' }; const r = what === 'ingredients' ? ingredients(s.answer) : check(fromServer(s.answer)); return { ...r, what, way, ...(r.ok ? {} : { reason: r.reason || 'notRead', next: 'device' }) }; }
    catch (e) { return { ok: false, what, way, reason: e?.name === 'TimeoutError' ? 'slow' : signal?.aborted ? 'aborted' : 'offline', next: 'device' }; } }
  const run = (p, o) => ask(p, o, onStatus, signal), opts = { base: models, script };
  try { if (what === 'ingredients') { const t = await run(file, { ...opts, side: 1600 }), r = ingredientsFromText(t.text), sharp = !(t.conf < 0.8 /* below it the words were mostly wrong on the test photos */); if (t.conf < 0.9) r.doubt.push('blurred'); return { ...r, ok: r.ok && sharp, what, way, ...(r.ok && sharp ? {} : { reason: 'notRead' }) }; }
    const r = await deviceTable(file, opts, run); return { ...r, what, way }; }
  catch (e) { return { ok: false, what, way, reason: /aborted/.test(e?.message) ? 'aborted' : 'engine' }; }
}
/** The only way from a reading to numbers the app may keep. `seen` is the list of fields the person looked at: every field that is not 'high' must be in it, else null comes back. Values are what stands in the boxes, changed or not. */
export function confirmed(reading, values, seen = [], yes = false) { if (!yes || !reading?.ok) return null; const n = {}; for (const k of FIELDS) { const v = values[k]; if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) continue; if (reading.sure?.[k] !== 'high' && !seen.includes(k)) return null; n[k] = v; } return Object.keys(n).length >= 3 ? { n, basis: reading.basis, how: 'photo', confirmed: true } : null; }

/* ---- what the app calls ---- */
/** Is the new reader on this site? Its models (29 MB) are not part of the repository: tools/get-models.mjs fetches them, checks them and sets this to true; then run tools/bundle.mjs. Until then the earlier reader (Tesseract) gives the text. */
export const MODELS = false;
/** The table of a photo, on this device: { ok, n, sure, why, basis, … } for the confirm step. Whichever reader gave the text, the same rules check it. onStatus('load', MB) | ('read') | ('again'). */
export async function readTable(file, { lang = 'en', onStatus, signal } = {}) {
  if (MODELS) return readPhoto(file, { lang, signal, onStatus: w => onStatus?.(w, DEVICE_MB[lang === 'el' ? 'el' : 'latin']) });
  const old = await import('../prices/label-ocr-v85.mjs'); signal?.addEventListener('abort', () => { old.closeLabelOcr(); }, { once: true });
  const r = await old.readLabelPhoto(file, { onStatus: w => onStatus?.(w, 6.8) }); let best = null; for (const p of r.passes) { const x = check(fromText(p.text)); if (!best || proven(x) > proven(best)) best = x; }
  return best ? { ...best, what: 'nutrition', way: 'device' } : { ok: false, what: 'nutrition', way: 'device', reason: 'notRead' };
}
