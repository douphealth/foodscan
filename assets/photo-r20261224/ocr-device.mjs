/* Text from a photo, on the device: PP-OCRv6 tiny (find the lines), PP-OCRv6 tiny or the Greek PP-OCRv5 mobile model (read them), run by onnxruntime-web on the processor.
 * Models: PaddlePaddle, Apache-2.0. Runtime: Microsoft, MIT. The photo never leaves the phone. Nothing is loaded until read() is called.
 * `base` is the folder that holds: ort.wasm.min.mjs, ort-wasm-simd-threaded.{mjs,wasm}, det.onnx, rec-latin.onnx + rec-latin.json, rec-el.onnx + rec-el.json. */
const DET = { mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225], thresh: 0.2, box: 0.4, unclip: 1.4 };
let ort = null; const kept = new Map();
async function session(base, name) {
  if (!ort) { ort = await import(/* @vite-ignore */ new URL('ort.wasm.min.mjs', base).href); ort.env.wasm.wasmPaths = new URL('.', base).href; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; }
  if (!kept.has(name)) { const p = ort.InferenceSession.create(new URL(name + '.onnx', base).href, { executionProviders: ['wasm'] }); p.catch(() => kept.delete(name)); kept.set(name, p); } return kept.get(name);
}
const letters = new Map();
async function dict(base, name) { if (!letters.has(name)) letters.set(name, await (await fetch(new URL(name + '.json', base))).json()); return letters.get(name); }
const canvas = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Pixels -> planar BGR float tensor. */
function tensor(ctx, w, h, mean, std) { const d = ctx.getImageData(0, 0, w, h).data, n = w * h, o = new Float32Array(n * 3); for (let i = 0, p = 0; p < n; i += 4, p++) for (let c = 0; c < 3; c++) o[c * n + p] = (d[i + 2 - c] / 255 - mean[c]) / std[c]; return new ort.Tensor('float32', o, [1, 3, h, w]); }

/** Smallest rectangle around points: every edge of the hull is tried. */
export function minRect(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = l => { const o = []; for (const p of l) { while (o.length > 1 && cr(o.at(-2), o.at(-1), p) <= 0) o.pop(); o.push(p); } o.pop(); return o; }, hull = [...half(s), ...half(s.reverse())]; let best = null;
  for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), n = Math.sin(t); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of hull) { const u = x * c + y * n, v = y * c - x * n; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; } const area = (x1 - x0) * (y1 - y0); if (!best || area < best.area) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; best = { area, t, w: x1 - x0, h: y1 - y0, cx: u * c - v * n, cy: u * n + v * c }; } }
  if (!best) return null; // text is wider than high: turn so that the long side is the width, angle in (-90, 90]
  if (best.h > best.w) { [best.w, best.h] = [best.h, best.w]; best.t += Math.PI / 2; } while (best.t > Math.PI / 2) best.t -= Math.PI; while (best.t <= -Math.PI / 2) best.t += Math.PI; return best;
}
function lines(map, w, h, k) {
  const seen = new Uint8Array(w * h), out = [], stack = new Int32Array(w * h);
  for (let i = 0; i < map.length; i++) { if (seen[i] || map[i] <= DET.thresh) continue; let n = 0, sum = 0, count = 0; stack[n++] = i; seen[i] = 1; const edge = [];
    while (n) { const p = stack[--n], x = p % w, y = (p - x) / w; sum += map[p]; count++; let inner = 0; for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const q = b * w + a; if (map[q] > DET.thresh) { inner++; if (!seen[q]) { seen[q] = 1; stack[n++] = q; } } } if (inner < 4) edge.push([x, y]); }
    if (count < 12 || sum / count < DET.box) continue; const r = minRect(edge); if (!r) continue; r.w += 1; r.h += 1; if (r.h < 3 || r.w < 4) continue; const d = r.w * r.h * DET.unclip / (2 * (r.w + r.h)); out.push({ cx: (r.cx + 0.5) / k, cy: (r.cy + 0.5) / k, w: (r.w + 2 * d) / k, h: (r.h + 2 * d) / k, t: r.t, score: sum / count }); }
  return out;
}
/** Tokens of the line and how sure each is: greedy CTC, 0 is the blank. */
export function decode(data, T, C, chars) { let last = 0, text = ''; const conf = []; for (let t = 0; t < T; t++) { let b = 0, v = -1; for (let c = 0; c < C; c++) { const x = data[t * C + c]; if (x > v) { v = x; b = c; } } if (b && b !== last) { const ch = b - 1 < chars.length ? chars[b - 1] : ' '; text += ch; for (const _ of ch) conf.push(v); } last = b; } return { text, conf }; }

/** Photo (Blob, bitmap or canvas) -> { lines: [{ text, conf, min, x0, x1, cy, h }], text, ms }. Lines come in reading order after the tilt of the pack is taken out. script: 'latin' | 'el'. */
export async function read(photo, { base, script = 'latin', side = 1280, onStatus } = {}) {
  const t0 = performance.now(), root = new URL(base, location.href).href, rec = script === 'el' ? 'rec-el' : 'rec-latin'; onStatus?.('load');
  const [det, reader, chars] = await Promise.all([session(root, 'det'), session(root, rec), dict(root, rec)]), t1 = performance.now(); onStatus?.('read');
  const bmp = photo instanceof Blob ? await createImageBitmap(photo) : photo, k = Math.min(2, side / Math.max(bmp.width, bmp.height)), w = Math.max(32, Math.round(bmp.width * k / 32) * 32), h = Math.max(32, Math.round(bmp.height * k / 32) * 32);
  const small = canvas(w, h), g = small.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h);
  const m = (await det.run({ [det.inputNames[0]]: tensor(g, w, h, DET.mean, DET.std) }))[det.outputNames[0]], sx = bmp.width / w, sy = bmp.height / h, found = lines(m.data, w, h, 1), t2 = performance.now(), out = [];
  for (const b of found) { const W = b.w * sx, H = b.h * sy; if (H < 5) continue; const rw = Math.max(16, Math.min(2400, Math.round(W * 48 / H))), c = canvas(rw, 48), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.translate(rw / 2, 24); x.scale(48 / H, 48 / H); x.rotate(-b.t); x.translate(-b.cx * sx, -b.cy * sy); x.drawImage(bmp, 0, 0);
    const r = (await reader.run({ [reader.inputNames[0]]: tensor(x, rw, 48, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]) }))[reader.outputNames[0]], d = decode(r.data, r.dims[1], r.dims[2], chars); if (d.text.trim()) out.push({ text: d.text.trim(), conf: d.conf.reduce((a, v) => a + v, 0) / d.conf.length, min: Math.min(...d.conf), cx: b.cx * sx, cy: b.cy * sy, w: W, h: H, t: b.t }); }
  const tilt = out.map(l => l.t).filter(a => Math.abs(a) < 0.8).sort((a, b) => a - b), a = tilt.length ? tilt[tilt.length >> 1] : 0, c = Math.cos(a), n = Math.sin(a);
  const flat = out.filter(l => l.conf > 0.5).map(l => { const u = l.cx * c + l.cy * n, v = l.cy * c - l.cx * n; return { text: l.text, conf: l.conf, min: l.min, x0: u - l.w / 2, x1: u + l.w / 2, cy: v, h: l.h, a: Math.abs(l.t - a) < 0.35 ? l.t - a : 0 }; }).sort((p, q) => p.cy - q.cy);
  const size = flat.reduce((s, l) => s + l.text.length, 0); return { lines: flat, text: rows(flat).join('\n'), conf: size ? flat.reduce((s, l) => s + l.conf * l.text.length, 0) / size : 0, ms: { load: Math.round(t1 - t0), find: Math.round(t2 - t1), read: Math.round(performance.now() - t2) } };
}
/** Pieces that lie on one printed line become one row, left to right. The tilt of the longer of two neighbours says where the line goes on: on a round or tilted pack every line has its own. */
export function rows(l) {
  const out = [], mid = p => (p.x0 + p.x1) / 2, wide = p => p.x1 - p.x0;
  for (const p of [...l].sort((a, b) => a.x0 - b.x0)) { let win = null; for (const r of out) { const o = r.at(-1); if (Math.min(o.x1, p.x1) - Math.max(o.x0, p.x0) > 0.35 * Math.min(wide(o), wide(p))) continue; const g = r.reduce((s, q) => wide(q) > wide(s) ? q : s, p), slope = wide(g) > 3 * g.h ? Math.tan(g.a || 0) : 0, d = Math.abs(p.cy - (o.cy + (mid(p) - mid(o)) * slope)) / Math.min(o.h, p.h); if (d < 0.6 && (!win || d < win.d)) win = { r, d }; } if (win) win.r.push(p); else out.push([p]); }
  const at = r => { const g = r.reduce((s, q) => wide(q) > wide(s) ? q : s); return g.cy - (mid(g) - Math.min(...r.map(q => q.x0))) * Math.tan(g.a || 0); };
  return out.sort((a, b) => at(a) - at(b)).map(r => r.map(p => p.text).join('  '));
}
export async function close() { for (const p of kept.values()) { try { await (await p).release(); } catch {} } kept.clear(); }
