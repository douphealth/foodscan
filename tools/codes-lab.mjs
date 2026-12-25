#!/usr/bin/env node
/** How well fs-codes reads, measured on pictures it makes itself (known answer): blur, tilt, low light, glare, several in view.
 *   node tools/codes-lab.mjs [n per case] [path of another decoder module exporting old({data,width,height}) to compare]
 * Prints, per case: read right / wrong code / time. The same pictures are used by qa/codes110. */
import { pathToFileURL } from 'node:url';
import { readCodes, bars, gray } from '../assets/fs-codes-v119.mjs';

export const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const code13 = r => { const d = [5, r() < 0.7 ? 2 : (r() * 10) | 0]; while (d.length < 12) d.push((r() * 10) | 0); let s = 0; for (let i = 11, w = 3; i >= 0; i--, w = 4 - w) s += d[i] * w; return d.join('') + ((10 - s % 10) % 10); };

/** A grey picture with codes on it. each: {code, x, y, m (pixels per bar unit), h, tilt (degrees)}; then blur (pixels), light, contrast, noise, shade. */
export function picture({ w = 1280, h = 720, codes = [], blur = 0, motion = 0, dark = 30, light = 215, noise = 4, shade = 0, glare = 0, seed = 1 }) {
  const r = rng(seed), f = new Float32Array(w * h), bg = light * 0.72;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = bg + (((x >> 5) * 7 + (y >> 6) * 13) % 5) * 4; // busy pack behind
  for (let i = 0; i < 60; i++) { const x = (r() * w) | 0, y = (r() * h) | 0, a = 10 + (r() * 90) | 0, b = 4 + (r() * 20) | 0, v = dark + r() * (light - dark); for (let q = y; q < Math.min(h, y + b); q++) for (let p = x; p < Math.min(w, x + a); p++) f[q * w + p] = v; }
  for (const c of codes) {
    const s = bars(c.code), W = s.length * c.m, H = c.h, t = c.tilt * Math.PI / 180, co = Math.cos(t), si = Math.sin(t), q = 9 * c.m, R = Math.hypot(W / 2 + q, H / 2 + q) + 2;
    for (let y = Math.max(0, c.y - R | 0); y < Math.min(h, c.y + R); y++) for (let x = Math.max(0, c.x - R | 0); x < Math.min(w, c.x + R); x++) {
      let v = 0, n = 0; for (const [ax, ay] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) { const dx = x + ax - c.x, dy = y + ay - c.y, u = dx * co + dy * si + W / 2, z = -dx * si + dy * co; if (Math.abs(z) > H / 2 + q * 0.6 || u < -q || u > W + q) continue; n++; v += Math.abs(z) < H / 2 && u >= 0 && u < W && s[(u / c.m) | 0] === '1' ? dark : light; }
      if (n === 4) f[y * w + x] = v / 4; else if (n) f[y * w + x] = (v + f[y * w + x] * (4 - n)) / 4;
    }
  }
  const pass = (sig, dx, dy) => { const K = Math.ceil(sig * 2.6), g = []; let t = 0; for (let k = -K; k <= K; k++) { const v = Math.exp(-0.5 * (k / sig) ** 2); g.push(v); t += v; } const o = new Float32Array(f.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = -K; k <= K; k++) { const p = Math.min(w - 1, Math.max(0, x + dx * k)), q = Math.min(h - 1, Math.max(0, y + dy * k)); v += f[q * w + p] * g[k + K]; } o[y * w + x] = v / t; } f.set(o); };
  if (blur) { pass(blur, 1, 0); pass(blur, 0, 1); }
  if (motion) { const o = new Float32Array(f.length), K = motion | 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = 0; k < K; k++) v += f[y * w + Math.min(w - 1, x + k)]; o[y * w + x] = v / K; } f.set(o); }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = f[y * w + x]; if (shade) v *= 1 - shade * x / w; if (glare) { const d = ((x - w * 0.52) ** 2 + (y - h * 0.44) ** 2) / (glare * glare); v += (250 - v) * Math.exp(-d) * 0.75; } v += (r() + r() + r() - 1.5) * noise * 1.6; out[y * w + x] = Math.max(0, Math.min(255, v)); }
  return { data: out, width: w, height: h };
}
const one = (r, o = {}) => ({ code: code13(r), x: 640 + (r() - .5) * 160, y: 360 + (r() - .5) * 120, m: 3, h: 150, tilt: (r() - .5) * 8, ...o });
export const CASES = {
  'sharp, straight': (r, s) => ({ codes: [one(r)], seed: s }),
  'small in the picture (1.8 px per bar)': (r, s) => ({ codes: [one(r, { m: 1.8, h: 95 })], seed: s }),
  'blur 0.6 of a bar': (r, s) => ({ codes: [one(r)], blur: 1.8, seed: s }),
  'blur 0.8 of a bar': (r, s) => ({ codes: [one(r)], blur: 2.4, seed: s }),
  'blur 1.0 of a bar': (r, s) => ({ codes: [one(r)], blur: 3.0, seed: s }),
  'hand movement 5 px': (r, s) => ({ codes: [one(r)], motion: 5, seed: s }),
  'tilt 10 to 25 degrees': (r, s) => ({ codes: [one(r, { tilt: (r() < .5 ? -1 : 1) * (10 + r() * 15) })], seed: s }),
  'tilt 25 to 45 degrees': (r, s) => ({ codes: [one(r, { tilt: (r() < .5 ? -1 : 1) * (25 + r() * 20) })], seed: s }),
  'standing on its side': (r, s) => ({ codes: [one(r, { tilt: 90 + (r() - .5) * 20 })], seed: s }),
  'upside down': (r, s) => ({ codes: [one(r, { tilt: 180 + (r() - .5) * 10 })], seed: s }),
  'low light, noisy': (r, s) => ({ codes: [one(r)], dark: 14, light: 52, noise: 5, blur: 1, seed: s }),
  'shadow over half': (r, s) => ({ codes: [one(r)], shade: 0.75, seed: s }),
  'glare in the middle': (r, s) => ({ codes: [one(r)], glare: 90, seed: s }),
  'three in view': (r, s) => ({ w: 1280, h: 720, codes: [0, 1, 2].map(i => one(r, { x: 230 + i * 410, y: 260 + r() * 200, m: 2.3, h: 110, tilt: (r() - .5) * 16 })), blur: 0.8, seed: s }),
  'six in view (Full HD)': (r, s) => ({ w: 1920, h: 1080, codes: [0, 1, 2, 3, 4, 5].map(i => one(r, { x: 330 + (i % 3) * 620, y: 280 + ((i / 3) | 0) * 520, m: 2.6, h: 120, tilt: (r() - .5) * 20 })), blur: 0.9, seed: s }),
  'no code at all': (r, s) => ({ codes: [], seed: s })
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2]) || 12, old = process.argv[3] ? (await import(pathToFileURL(process.argv[3]).href)).old : null;
  console.log('case'.padEnd(40), 'read', 'wrong', 'ms', old ? '| before' : '');
  for (const [name, make] of Object.entries(CASES)) {
    let want = 0, got = 0, wrong = 0, ms = 0, was = 0, wasWrong = 0;
    for (let i = 0; i < n; i++) {
      const p = make(rng(i * 977 + name.length * 31 + 5), i + 3), img = picture(p), t = performance.now(), found = readCodes(img, { budget: 400 }); ms += performance.now() - t;
      const right = new Set(p.codes.map(c => c.code)); want += right.size; for (const f of found) right.has(f.code) ? got++ : wrong++;
      if (old) { const c = old(img); if (c) right.has(c) ? was++ : wasWrong++; }
    }
    console.log(name.padEnd(40), `${got}/${want}`.padEnd(7), String(wrong).padEnd(3), (ms / n).toFixed(0).padStart(4), old ? `| ${was}/${want} wrong ${wasWrong}` : '');
  }
}
export { gray };
