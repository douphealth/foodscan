/* 110: the barcode reader, on pictures with a known answer (the full measurement is tools/codes-lab.mjs). */
import test from 'node:test'; import assert from 'node:assert/strict'; import { performance } from 'node:perf_hooks';
import { readCodes, bars, checkDigit, Agree } from '../assets/fs-codes-v118.mjs';
/** Draws codes on grey paper: each { code, x, y, module, h, turn }. blur in pixels, light 0..1. */
function picture(list, { w = 1280, h = 720, blur = 0, light = 1, noise = 0 } = {}) {
  let g = new Float32Array(w * h).fill(200); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const { code, x, y, module: m = 3, h: H = 160, turn = 0 } of list) { const b = bars(code), L = b.length * m, q = 11 * m, c = Math.cos(turn), n = Math.sin(turn), R = Math.hypot(L / 2 + q, H / 2 + 12) + 2; for (let yy = Math.max(0, y - R | 0); yy < Math.min(h, y + R); yy++) for (let xx = Math.max(0, x - R | 0); xx < Math.min(w, x + R); xx++) { const u = (xx - x) * c + (yy - y) * n + L / 2, v = -(xx - x) * n + (yy - y) * c; if (Math.abs(v) > H / 2 + 12 || u < -q || u > L + q) continue; g[yy * w + xx] = Math.abs(v) <= H / 2 && u >= 0 && u < L && b[Math.floor(u / m)] === '1' ? 25 : 235; } }
  if (blur) { const r = Math.round(blur), o = new Float32Array(g.length); for (let yy = 0; yy < h; yy++) { let a = 0; for (let k = -r; k <= r; k++) a += g[yy * w + Math.min(w - 1, Math.max(0, k))]; for (let xx = 0; xx < w; xx++) { o[yy * w + xx] = a / (2 * r + 1); a += g[yy * w + Math.min(w - 1, xx + r + 1)] - g[yy * w + Math.max(0, xx - r)]; } } g = o; }
  const d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, g[i] * light + (rnd() - 0.5) * noise)); return { data: d, width: w, height: h };
}
const A = '5201059089496', B = '5201024865353', C = '5201049840168', read = (l, o) => readCodes(picture(l, o), { budget: 1500 }).map(x => x.code).sort();
test('one code: straight, tilted, on its side, upside down', () => { for (const turn of [0, 0.2, 0.4, Math.PI / 2, Math.PI]) assert.deepEqual(read([{ code: A, x: 640, y: 360, turn }]), [A], String(turn)); });
test('three at once, each once', () => assert.deepEqual(read([{ code: A, x: 230, y: 200 }, { code: B, x: 640, y: 420 }, { code: C, x: 1040, y: 220 }]), [A, B, C].sort()));
test('low light with noise, and soft edges', () => { assert.deepEqual(read([{ code: A, x: 640, y: 360 }], { light: 0.25, noise: 10 }), [A]); assert.deepEqual(read([{ code: A, x: 640, y: 360, module: 4 }], { blur: 1.4, noise: 6 }), [A]); });
test('a short code and a picture with nothing', () => { assert.deepEqual(read([{ code: '96385074', x: 640, y: 360 }]), ['96385074']); assert.deepEqual(read([]), []); assert.deepEqual(read([], { noise: 160 }), []); });
test('a wrong check digit is never read as a code', () => { const bad = A.slice(0, 12) + (Number(A[12]) + 1) % 10; assert.equal(checkDigit([...bad].map(Number)), false); assert.deepEqual(read([{ code: bad, x: 640, y: 360 }]), []); });
test('fast enough for a live camera on this machine', () => { const p = picture([{ code: A, x: 640, y: 360 }]), t = performance.now(); for (let i = 0; i < 10; i++) readCodes(p, { angles: [0, 2], soft: false, budget: 45 }); assert.ok((performance.now() - t) / 10 < 150); assert.equal(typeof Agree, 'function'); });
