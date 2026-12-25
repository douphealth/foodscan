/* 112.0.1: clean edges for the cut-out packs in assets/packs (first shelf and "try one of these").
 * A cut-out made with a hard threshold keeps a ragged rim of whatever stood behind the pack; on a dark shelf that rim shows. This takes the rim off:
 * it smooths the outline, moves it INSET pixels inwards and lets the last pixels take the colour of the pack beside them. It never asks what colour the background had,
 * so it works for a pack photographed on white, on a table or on grass. A picture without transparent parts (a plain rectangular photo) is left as it is.
 *   node tools/clean-packs.mjs --sharp <node_modules folder with sharp> <from folder> <to folder>
 * Run it on the original cut-outs, not on its own result (it would take the next rim). Then put the printed sizes into fs-local (SIZE) and raise ?v= of the pictures. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const args = process.argv.slice(2), at = args.indexOf('--sharp'), from0 = at < 0 ? '' : args.splice(at, 2)[1], [from, to] = args;
if (!from0 || !from || !to) { console.error('usage: node tools/clean-packs.mjs --sharp <node_modules> <from> <to>'); process.exit(2); }
const sharp = createRequire(path.join(path.resolve(from0), 'x.js'))('sharp'), INSET = 3, SOFT = 2.2, PAD = 8, DEEP = 5;

/** Blur of a one-channel picture (separable Gaussian). */
function blur(a, w, h, s) {
  const r = Math.ceil(s * 3), k = []; let sum = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); sum += v; }
  const pass = (src, dx, dy) => { const out = new Float32Array(src.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) { const X = x + i * dx, Y = y + i * dy; if (X >= 0 && Y >= 0 && X < w && Y < h) v += src[Y * w + X] * k[i + r]; } out[y * w + x] = v / sum; } return out; };
  return pass(pass(a, 1, 0), 0, 1);
}
const cdf = z => { const t = 1 / (1 + 0.2316419 * z), d = 0.3989423 * Math.exp(-z * z / 2); return 1 - d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); };

for (const f of fs.readdirSync(from).filter(f => f.endsWith('.webp'))) {
  const file = fs.readFileSync(path.join(from, f)), { data, info: { width: W, height: H } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let clear = 0; for (let i = 3; i < data.length; i += 4) if (data[i] < 8) clear++;
  if (clear < W * H * 0.01) { console.log(f, 'a plain photo, left as it is'); continue; }
  const w = W + 2 * PAD, h = H + 2 * PAD, solid = new Float32Array(w * h), rgb = new Uint8Array(w * h * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = (y + PAD) * w + x + PAD; solid[j] = data[i + 3] > 128 ? 1 : 0; rgb.set(data.subarray(i, i + 3), j * 3); }
  const soft = blur(solid, w, h, SOFT), limit = cdf(INSET / SOFT), slope = 0.3989423 / SOFT * Math.exp(-((INSET / SOFT) ** 2) / 2);
  const alpha = Float32Array.from(soft, v => Math.max(0, Math.min(1, (v - limit) / slope + 0.5)));
  // how deep a pixel lies inside the old outline (up to DEEP); shallower ones take the colour of the nearest deep one
  const deep = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let ok = solid[y * w + x] === 1; for (let dy = -DEEP; ok && dy <= DEEP; dy++) for (let dx = -DEEP; dx <= DEEP; dx++) { if (dx * dx + dy * dy > DEEP * DEEP) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || !solid[Y * w + X]) { ok = false; break; } } deep[y * w + x] = ok ? 1 : 0; }
  const out = Buffer.alloc(w * h * 4), R = DEEP * 3; let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = y * w + x; let s = j;
    if (!deep[j] && soft[j] > 0.02) { let best = 1e9; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Y = y + dy, d = dx * dx + dy * dy; if (d < best && X >= 0 && Y >= 0 && X < w && Y < h && deep[Y * w + X]) { best = d; s = Y * w + X; } } }
    out.set(rgb.subarray(s * 3, s * 3 + 3), j * 4); out[j * 4 + 3] = Math.round(alpha[j] * 255);
    if (alpha[j] > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }, webp = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).extract(box).webp({ quality: 80, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
  fs.writeFileSync(path.join(to, f), webp); console.log(f, `${W}x${H} ${file.length} -> ${box.width}x${box.height} ${webp.length}`);
}
