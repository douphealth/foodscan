/* The camera. It keeps running and reports every barcode it is sure of, with its place in the picture, so several products can be read one after another or together.
 * The phone's own reader (BarcodeDetector: Chrome on Android) comes first; everywhere else, and when that finds nothing for a while, FoodScan's reader works in a worker.
 * No picture leaves the device. */
import { d as t, j as valid } from './chunk-6K6QREZY-v119.js';
import { Agree } from './fs-codes-v119.mjs';

/** The short form of small packs written out in full (GS1 rule). */
export function fromUpcE(v) { if (!/^[01]\d{7}$/.test(v)) return null; const [n, a, b, c, d, e, s, k] = v, x = +s <= 2 ? n + a + b + s + '0000' + c + d + e + k : s === '3' ? n + a + b + c + '00000' + d + e + k : s === '4' ? n + a + b + c + d + '00000' + e + k : n + a + b + c + d + e + '0000' + s + k; return valid(x) ? x : null; }
async function native() { try { if (!globalThis.BarcodeDetector) return null; const have = await BarcodeDetector.getSupportedFormats(), f = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter(x => have.includes(x)); return f.includes('ean_13') ? new BarcodeDetector({ formats: f }) : null; } catch { return null; } }
const tidy = (r, w, h) => r.map(c => { const code = c.format === 'upc_e' ? fromUpcE(c.rawValue) : c.rawValue, b = c.boundingBox; return code && valid(code) ? { code, x: (b.x + b.width / 2) / w, y: (b.y + b.height / 2) / h, w: b.width / w, lines: 0 } : null; }).filter(Boolean);
export function why(e) {
  const n = e?.name; if (n === 'NotAllowedError' || n === 'PermissionDeniedError') return t('Camera permission was denied. Allow camera access in your browser settings, or enter the barcode instead.');
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return t('No camera was found on this device. You can upload a barcode photo or type its number.'); if (n === 'NotReadableError') return t('Another app may be using the camera. Close it and try again, or enter the barcode manually.');
  return t('The camera could not start. Try a barcode photo or manual entry.');
}
let mill = null, wait = new Map(), seq = 0;
function worker() { if (mill) return mill; mill = new Worker('/assets/fs-codes-worker-v119.js', { type: 'module' }); mill.onmessage = e => { const f = wait.get(e.data.id); wait.delete(e.data.id); f?.(e.data); }; mill.onerror = () => { for (const f of wait.values()) f({ codes: [], light: 128, broken: true }); wait.clear(); mill = null; }; return mill; }
/** Loads the reader before the camera opens. */
export const warmReader = () => { try { worker(); } catch {} };
const read = (img, o) => new Promise(ok => { const id = ++seq; wait.set(id, ok); worker().postMessage({ id, buffer: img.data.buffer, width: img.width, height: img.height, ...o }, [img.data.buffer]); });

/** onCodes([{ code, x, y, w, sure }]) on every picture that has some; sure = seen in two pictures. Gives { stop, torch }. */
export async function startCamera(video, { onCodes, onReady, onError, onLight, signal }) {
  let stream = null, off = false, timer = 0, quiet = 0, turn = 0; const agree = new Agree(), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const stop = () => { off = true; clearTimeout(timer); stream?.getTracks().forEach(x => x.stop()); try { video.pause(); video.srcObject = null; } catch {} signal?.removeEventListener('abort', stop); }; signal?.addEventListener('abort', stop, { once: true });
  try {
    if (signal?.aborted) return { stop }; if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) { stop(); onError?.(t('Camera access needs HTTPS and a compatible browser. Open your deployed site over HTTPS, or enter the barcode.')); return { stop }; }
    const own = native(); warmReader();
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
    if (off || signal?.aborted) { stop(); return { stop }; } video.muted = true; video.playsInline = true; video.srcObject = stream; const [, det] = await Promise.all([video.play(), own]); if (off) return { stop };
    const track = stream.getVideoTracks()[0], can = track.getCapabilities?.() || {}; if (can.focusMode?.includes?.('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    onReady?.({ native: !!det, torch: can.torch ? async on => { try { await track.applyConstraints({ advanced: [{ torch: on }] }); return true; } catch { return false; } } : null }); quiet = performance.now();
    const tick = async () => {
      if (off) return; const t0 = performance.now();
      try {
        const vw = video.videoWidth, vh = video.videoHeight; if (vw && vh && !document.hidden) {
          let list = []; if (det) list = tidy(await det.detect(video).catch(() => []), vw, vh);
          // FoodScan's reader: always when there is no other, and as help after 1.2 quiet seconds
          if (!list.length && (!det || t0 - quiet > 1200)) { const k = Math.min(1, 1600 / Math.max(vw, vh)), w = Math.round(vw * k), h = Math.round(vh * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.drawImage(video, 0, 0, w, h); const r = await read(ctx.getImageData(0, 0, w, h), { turn: turn++ }); onLight?.(r.light); list = r.codes.filter(c => valid(c.code)).map(c => ({ code: c.code, x: c.x / w, y: c.y / h, w: Math.max(c.box[2] - c.box[0], c.box[3] - c.box[1]) / w, lines: c.lines })); }
          if (off) return; if (list.length) { quiet = performance.now(); const sure = new Set(agree.add(list, quiet).map(c => c.code)); onCodes(list.map(c => ({ ...c, sure: sure.has(c.code) }))); }
        }
      } catch {}
      if (!off) timer = setTimeout(tick, Math.max(12, 70 - (performance.now() - t0)));
    };
    tick(); return { stop };
  } catch (e) { stop(); if (!signal?.aborted) onError?.(why(e)); return { stop }; }
}
/** All barcodes of one photo, for people without a camera here or with a picture somebody sent. */
export async function readPhoto(file) {
  if (!file?.type?.startsWith('image/')) throw new Error(t('Choose a photo of the barcode, such as a JPG, PNG or WebP.')); if (file.size > 25 * 1024 * 1024) throw new Error(t('Choose a barcode photo smaller than 15 MB.'));
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error(t('Your browser could not open this image. Try a JPG or PNG.')); }
  const det = await native(), found = det ? tidy(await det.detect(bmp).catch(() => []), bmp.width, bmp.height) : []; if (found.length) return [...new Set(found.map(c => c.code))];
  for (const max of [1600, 2600, 900]) { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, c.width, c.height); const r = await read(x.getImageData(0, 0, c.width, c.height), { all: true }), l = r.codes.map(y => y.code).filter(valid); if (l.length) return l; if (k === 1 && max === 1600) break; }
  throw new Error(t('No readable EAN or UPC barcode was found. Crop tightly, keep the bars straight and sharp, or enter the digits.'));
}
