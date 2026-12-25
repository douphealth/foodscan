/* Barcode reading for the camera, written for FoodScan: EAN-13, UPC-A and EAN-8, several in one picture, any direction, no library and no server.
 * Pure: it takes grey pixels and gives codes with their places, so it runs in a worker (fs-codes-worker) and in the tests (qa/codes110, tools/codes-lab).
 *
 * How it reads: straight lines are laid over the picture in four directions. On each line the brightness is measured, cut into dark and light runs at a
 * threshold that follows the local light (shadow and glare move it), and the runs are matched to the digit patterns.
 * Where the bars are too blurred for that, the whole stretch between two quiet zones is compared with blurred copies of the patterns (soft reading).
 * A code counts only when its check digit is right AND several lines agree; a soft reading needs more lines. The camera then asks for a second frame. */
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = L.map(p => [...p].reverse().map(b => (b === '1' ? '0' : '1')).join('')), R = L.map(p => [...p].map(b => (b === '1' ? '0' : '1')).join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const runs = p => { const o = []; for (let i = 0; i < 7;) { let j = i; while (j < 7 && p[j] === p[i]) j++; o.push(j - i); i = j; } return o; };
const RL = L.map(runs), RG = G.map(runs); // R has the same run lengths as L, dark first

export const checkDigit = d => { let s = 0; for (let i = d.length - 2, w = 3; i >= 0; i--, w = 4 - w) s += d[i] * w; return (10 - (s % 10)) % 10 === d[d.length - 1]; };

/** Dark and light runs of one line, with edges placed between pixels. The threshold is the middle of the local darkest and lightest value. */
function edgesOf(s, n, win) {
  // local extremes over blocks, then smoothed: quick and good enough for shadow across a pack
  const B = Math.max(8, win | 0), k = Math.ceil(n / B) + 1, lo = new Float32Array(k), hi = new Float32Array(k);
  for (let b = 0; b < k; b++) { let a = 255, z = 0; const f = Math.max(0, b * B - B), t = Math.min(n, b * B + B); for (let i = f; i < t; i++) { const v = s[i]; if (v < a) a = v; if (v > z) z = v; } lo[b] = a; hi[b] = z; }
  const at = i => { const x = i / B, b = x | 0, f = x - b, c = b + 1 < k ? b + 1 : b; return [lo[b] * (1 - f) + lo[c] * f, hi[b] * (1 - f) + hi[c] * f]; };
  const e = []; let dark = false, prev = 0, [a0, z0] = at(0); prev = s[0] - (a0 + z0) / 2;
  for (let i = 1; i < n; i++) {
    const [a, z] = at(i), span = z - a, d = s[i] - (a + z) / 2;
    if (span < 14) { if (dark) { e.push(i); dark = false; } prev = Math.abs(d); continue; } // flat: no bars here
    const nowDark = d < -span * 0.04 ? true : d > span * 0.04 ? false : dark;
    if (nowDark !== dark) { const f = prev === d ? 0 : prev / (prev - d); e.push(i - 1 + Math.min(1, Math.max(0, f))); dark = nowDark; }
    prev = d;
  }
  return e; // e[0] = start of the first dark run, e[1] = its end ...
}

/** One digit from four widths. bias = how much wider dark runs look than they are. Gives [digit, set, error]. */
function digit(e, i, darkFirst, m, bias, sets) {
  let sum = 0; const w = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { w[k] = e[i + k + 1] - e[i + k] + ((k % 2 === 0) === darkFirst ? -bias : bias); sum += w[k]; }
  if (sum < m * 5.4 || sum > m * 8.6) return null;
  const u = 7 / sum; let best = null, second = 9;
  for (const set of sets) { const T = set === 'G' ? RG : RL; for (let d = 0; d < 10; d++) { const t = T[d]; let err = 0; for (let k = 0; k < 4; k++) { const q = w[k] * u - t[k]; err += q * q; }
    // widths of dark+light pairs do not change when ink spreads or light bleeds: they count double
    const q1 = (w[0] + w[1]) * u - t[0] - t[1], q2 = (w[1] + w[2]) * u - t[1] - t[2]; err += q1 * q1 + q2 * q2;
    if (!best || err < best[2]) { second = best ? best[2] : 9; best = [d, set, err]; } else if (err < second) second = err; } }
  return best[2] > 1.15 || second - best[2] < 0.1 ? null : best;
}
const like = (a, m, lo = 0.45, hi = 1.75) => a > m * lo && a < m * hi;

/** EAN-13 / UPC-A / EAN-8 at edge i (start of the first guard bar), reading forward. */
function readAt(e, i) {
  const a = e[i + 1] - e[i], b = e[i + 2] - e[i + 1], c = e[i + 3] - e[i + 2], m = (a + b + c) / 3;
  if (!(m > 0.9) || !like(a, m) || !like(b, m) || !like(c, m)) return null;
  if (i > 0 && e[i] - e[i - 1] < m * 3.2) return null; // the quiet zone before the code
  const bias = Math.max(-m * 0.45, Math.min(m * 0.45, ((a + c) / 2 - b) / 2));
  const half = (at, count, dark, sets) => { const o = []; let err = 0, j = at, mm = m; for (let k = 0; k < count; k++, j += 4) { if (j + 4 >= e.length) return null; const d = digit(e, j, dark, mm, bias, sets); if (!d) return null; o.push(d); err += d[2]; mm = mm * 0.5 + (e[j + 4] - e[j]) / 14; } return { o, err, j, m: mm }; };
  for (const n of [6, 4]) {
    const left = half(i + 3, n, false, n === 6 ? ['L', 'G'] : ['L']); if (!left) continue;
    let ok = true; for (let k = 0; k < 5; k++) if (!like(e[left.j + k + 1] - e[left.j + k], left.m, 0.35, 1.9)) ok = false; if (!ok) continue;
    const right = half(left.j + 5, n, true, ['L']); if (!right) continue;
    if (right.j + 3 >= e.length) continue; for (let k = 0; k < 3; k++) if (!like(e[right.j + k + 1] - e[right.j + k], right.m, 0.35, 1.9)) ok = false; if (!ok) continue;
    if (right.j + 4 < e.length && e[right.j + 4] - e[right.j + 3] < right.m * 3.2) continue; // and after it
    const digits = [...left.o, ...right.o].map(d => d[0]);
    if (n === 6) { const p = PARITY.indexOf(left.o.map(d => d[1]).join('')); if (p < 0) continue; digits.unshift(p); }
    if (checkDigit(digits)) return { code: digits.join(''), from: e[i], to: e[right.j + 3], err: (left.err + right.err) / (2 * n), next: right.j + 3 };
  }
  return null;
}

// ---------- soft reading: the whole stretch against blurred patterns ----------
const S = 4, SIG = [0.45, 0.75, 1.05]; // samples per bar unit; blur in bar units
const soft = SIG.map(sig => { // for each blur, the digit templates with the neighbour that is always there
  const K = Math.ceil(sig * 3 * S), g = Array.from({ length: 2 * K + 1 }, (_, i) => Math.exp(-0.5 * ((i - K) / (sig * S)) ** 2)), t = g.reduce((a, b) => a + b, 0);
  const make = (p, before, after) => { const bits = before + p + after, x = []; for (const b of bits) for (let i = 0; i < S; i++) x.push(b === '1' ? 1 : 0); const o = new Float32Array(7 * S), off = before.length * S; for (let i = 0; i < 7 * S; i++) { let v = 0; for (let k = -K; k <= K; k++) v += (x[Math.min(x.length - 1, Math.max(0, i + off + k))]) * g[k + K]; o[i] = v / t; } return o; };
  return { L: L.map(p => make(p, '01', '00')), G: G.map(p => make(p, '01', '00')), R: R.map(p => make(p, '10', '11')) };
});
const X = new Float32Array(95 * S);
/** A quick look: how digit-like the stretch is (0 = perfect), read once at the middle blur. Used to try the promising stretches first. */
function likeCode(s, n, x0, x1) {
  const st = (x1 - x0) / (95 * S); let err = 0; if (x0 < 1 || x1 > n - 2) return 99;
  for (let i = 0; i < 95 * S; i++) { const x = x0 + (i + 0.5) * st, f = x | 0, r = x - f; X[i] = s[f] * (1 - r) + s[f + 1] * r; }
  for (let k = 0; k < 12; k += 1) { const at = (k < 6 ? 3 + 7 * k : 50 + 7 * (k - 6)) * S, N = 7 * S; let sx = 0, sxx = 0; for (let i = 0; i < N; i++) { const v = X[at + i]; sx += v; sxx += v * v; } const vx = sxx - sx * sx / N; if (vx < 60) return 99; let b1 = -2;
    for (const set of k < 6 ? ['L', 'G'] : ['R']) for (const t of soft[1][set]) { let a = 0, b = 0, c = 0; for (let i = 0; i < N; i += 2) { a += t[i]; b += t[i] * t[i]; c += t[i] * X[at + i]; } let sx2 = 0, sxx2 = 0; for (let i = 0; i < N; i += 2) { sx2 += X[at + i]; sxx2 += X[at + i] * X[at + i]; } const M = N / 2, q = -(c - sx2 * a / M) / Math.sqrt(Math.max(1, (sxx2 - sx2 * sx2 / M) * (b - a * a / M))); if (q > b1) b1 = q; } err += 1 - b1; if (err > 0.42 * (k + 1) + 0.5) return 9; }
  return err;
}
function softRead(s, n, x0, x1) {
  const m = (x1 - x0) / 95; if (m < 0.95) return null; let best = null;
  for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
    const a = x0 + di * m * 0.35, b = x1 + dj * m * 0.35, st = (b - a) / (95 * S); if (a < 1 || b > n - 2) continue;
    for (let i = 0; i < 95 * S; i++) { const x = a + (i + 0.5) * st, f = x | 0, r = x - f; X[i] = s[f] * (1 - r) + s[f + 1] * r; }
    for (let q = 0; q < SIG.length; q++) {
      let err = 0, gap = 9, ds = [], par = ''; const T = soft[q];
      for (let k = 0; k < 12; k++) {
        const at = (k < 6 ? 3 + 7 * k : 50 + 7 * (k - 6)) * S, N = 7 * S; let sx = 0, sxx = 0; for (let i = 0; i < N; i++) { const v = X[at + i]; sx += v; sxx += v * v; }
        const vx = sxx - sx * sx / N; if (vx < 60) { err = 99; break; } let b1 = -2, b2 = -2, bd = 0, bs = 'R';
        for (const set of k < 6 ? ['L', 'G'] : ['R']) for (let d = 0; d < 10; d++) { const t = T[set][d]; let st1 = 0, stt = 0, sxt = 0; for (let i = 0; i < N; i++) { st1 += t[i]; stt += t[i] * t[i]; sxt += t[i] * X[at + i]; } const c = -(sxt - sx * st1 / N) / Math.sqrt(vx * (stt - st1 * st1 / N)); if (c > b1) { b2 = b1; b1 = c; bd = d; bs = set; } else if (c > b2) b2 = c; }
        err += 1 - b1; gap = Math.min(gap, b1 - b2); ds.push(bd); if (k < 6) par += bs;
        if (err > 1.0) break;
      }
      if (err > 0.6 || gap < 0.012) continue; const p = PARITY.indexOf(par); if (p < 0) continue; ds = [p, ...ds]; if (!checkDigit(ds)) continue;
      if (!best || err < best.err) best = { code: ds.join(''), err, from: a, to: b };
    }
  }
  return best;
}

/** All codes in one picture. gray: Uint8Array of w*h. angles in quarter turns of 45 degrees. Returns [{code, lines, soft, x, y, box:[x1,y1,x2,y2]}], largest agreement first. */
export function readCodes({ data: g, width: w, height: h }, { angles = [0, 2, 1, 3], step = 0, budget = 60, soft: useSoft = true, now = () => performance.now() } = {}) {
  const t0 = now(), found = new Map(), len = Math.ceil(Math.hypot(w, h)) + 4, s = new Float32Array(len), gap = step || Math.max(5, Math.round(Math.min(w, h) / 90)), softLeft = [];
  const add = (r, P, isSoft) => { let f = found.get(r.code); if (!f) found.set(r.code, (f = { code: r.code, lines: 0, soft: 0, err: 0, pts: [] })); if (isSoft) f.soft++; else f.lines++; f.err += r.err; f.pts.push(P(r.from), P(r.to)); };
  const lineDo = (ang, off) => {
    const a = ang * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, cx = w / 2 + nx * off, cy = h / 2 + ny * off;
    let t1 = -len, t2 = len; for (const [p, d, M] of [[cx, dx, w - 2], [cy, dy, h - 2]]) { if (Math.abs(d) < 1e-9) { if (p < 1 || p > M) return; } else { const u = (1 - p) / d, v = (M - p) / d; t1 = Math.max(t1, Math.min(u, v)); t2 = Math.min(t2, Math.max(u, v)); } }
    const n = Math.floor(t2 - t1); if (n < 100) return;
    if (ang === 0) { const y = Math.round(cy); if (y < 1 || y > h - 2) return; const o = y * w + Math.ceil(t1 + cx); for (let i = 0; i < n; i++) s[i] = (g[o + i] * 2 + g[o + i - w] + g[o + i + w]) / 4; }
    else if (ang === 2) { const x = Math.round(cx); if (x < 1 || x > w - 2) return; let o = Math.ceil(t1 + cy) * w + x; for (let i = 0; i < n; i++, o += w) s[i] = (g[o] * 2 + g[o - 1] + g[o + 1]) / 4; }
    else for (let i = 0; i < n; i++) { const x = cx + dx * (t1 + i), y = cy + dy * (t1 + i), xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, o = yi * w + xi; s[i] = (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + w] * (1 - fx) + g[o + w + 1] * fx) * fy; }
    const e = edgesOf(s, n, 28), P = t => [cx + dx * (t1 + t), cy + dy * (t1 + t)], hits = [];
    const pass = (E, back) => { for (let i = 0; i + 43 < E.length; i++) { if ((i & 1) !== 0) continue; const r = readAt(E, i); if (r) { const q = back ? { ...r, from: n - r.to, to: n - r.from } : r; hits.push(q); add(q, P, false); i = r.next - 1; if (i & 1) i--; } } };
    if (e.length > 43) { pass(e, false); const last = e.length % 2 ? e.slice(0, -1) : e, b = last.map(x => n - x).reverse(); pass(b, true); }
    if (useSoft && e.length > 13) { // stretches of dense bars between two quiet zones that gave nothing
      // from a dark edge after a light gap to a dark run before a light gap, with nothing inside wider than a digit can have
      for (let i = 0; i < e.length - 13; i += 2) { const before = i ? e[i] - e[i - 1] : e[0]; if (before < 5) continue; let widest = 0, best = null;
        for (let j = i + 1; j < e.length && j - i < 62; j += 2) { const m = (e[j] - e[i]) / 95, after = j + 1 < e.length ? e[j + 1] - e[j] : n - e[j]; widest = Math.max(widest, e[j] - e[j - 1], j - i > 1 ? e[j - 1] - e[j - 2] : 0);
          if (m > before / 3.6) break; if (j - i < 13 || m < 0.95 || widest > 9 * m || after < 3.6 * m) continue;
          const q = Math.min(9, after / m) - Math.max(0, widest / m - 4.6); if (!best || q > best.q) best = { q, j }; }
        if (best) { const x0 = e[i], x1 = e[best.j]; if (!hits.some(q => q.from < x1 && q.to > x0)) { const o = Math.max(0, x0 - 12 | 0), mid = P((x0 + x1) / 2); softLeft.push({ s: s.slice(o, Math.min(n, x1 + 14 | 0)), o, x0, x1, P, k: 50, at: ang + ':' + Math.round(mid[0] / 70) + ':' + Math.round(mid[1] / 70) }); } } }
    }
  };
  for (const ang of angles) { const R2 = ang % 2 ? (w + h) * 0.7072 / 2 : ang === 0 ? h / 2 : w / 2; for (let k = 0; k * gap < R2; k++) { lineDo(ang, k * gap); if (k) lineDo(ang, -k * gap); if ((k & 7) === 7 && now() - t0 > budget) break; } if (now() - t0 > budget) break; }
  for (const c of softLeft) { const N = c.s.length; c.k = Math.min(likeCode(c.s, N, c.x0 - c.o, c.x1 - c.o), likeCode(c.s.slice().reverse(), N, N - (c.x1 - c.o), N - (c.x0 - c.o))); if (now() - t0 > budget * 1.3) break; }
  softLeft.sort((a, b) => a.k - b.k); let tries = 0; const spot = new Map();
  for (const c of softLeft) { if (c.k > 1.9) break; const u = spot.get(c.at) || 0; if (u >= 6) continue; spot.set(c.at, u + 1); if (tries++ > 30 || now() - t0 > budget * 1.6) break; const rev = c.s.slice().reverse(), N = c.s.length, a = softRead(c.s, N, c.x0 - c.o, c.x1 - c.o), b = softRead(rev, N, N - (c.x1 - c.o), N - (c.x0 - c.o)); const r = !b || (a && a.err <= b.err) ? a : { ...b, from: N - b.to, to: N - b.from }; if (r) add({ ...r, from: r.from + c.o, to: r.to + c.o }, c.P, true); }
  const out = [];
  for (const f of found.values()) { const n = f.lines + f.soft; if (f.lines < 2 && !(f.lines + f.soft >= 3)) continue; const xs = f.pts.map(p => p[0]), ys = f.pts.map(p => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; out.push({ code: normal(f.code), lines: f.lines, soft: f.soft, err: f.err / n, x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, box }); }
  // two different codes on the same place cannot both be true: the one with more lines stays
  out.sort((a, b) => b.lines * 2 + b.soft - a.lines * 2 - a.soft); return out.filter((c, i) => !out.slice(0, i).some(d => Math.hypot(d.x - c.x, d.y - c.y) < (d.box[2] - d.box[0] + d.box[3] - d.box[1]) * 0.2 && d.lines * 2 + d.soft > (c.lines * 2 + c.soft) * 1.5));
}
/** UPC-A is EAN-13 with a leading 0: kept as 13 digits, as the catalogue and Open Food Facts store most of them. */
export const normal = c => c;
export function gray(rgba, w, h) { const o = new Uint8Array(w * h); for (let i = 0, j = 0; i < o.length; i++, j += 4) o[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return o; }

/** Which codes are believed: seen in two frames within 1.5 s, or once with very many lines. Native readings pass with native=true and need two frames too. */
export class Agree {
  constructor({ need = 2, within = 1500 } = {}) { this.need = need; this.within = within; this.seen = new Map(); }
  add(codes, t) { const ok = []; for (const c of codes) { const l = (this.seen.get(c.code) || []).filter(x => t - x < this.within); l.push(t); this.seen.set(c.code, l); if (l.length >= this.need || c.lines >= 10) ok.push(c); } for (const [k, l] of this.seen) if (t - l[l.length - 1] > this.within) this.seen.delete(k); return ok; }
}
/** The bars of a code, as a string of 95 (or 67) units: used by tests and the demo picture. */
export function bars(code) { const d = [...code].map(Number); if (d.length === 8) return '101' + d.slice(0, 4).map(x => L[x]).join('') + '01010' + d.slice(4).map(x => R[x]).join('') + '101'; const p = PARITY[d[0]]; return '101' + d.slice(1, 7).map((x, i) => (p[i] === 'L' ? L : G)[x]).join('') + '01010' + d.slice(7).map(x => R[x]).join('') + '101'; }
