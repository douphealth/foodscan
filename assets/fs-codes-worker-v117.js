/* Reads camera pictures away from the page, so the page never stutters. Each picture gets a part of the work: straight lines always, slanted ones and the soft (blurred) reading in turn. */
import { readCodes, gray } from './fs-codes-v117.mjs';
const PLAN = [{ angles: [0, 2], soft: false, budget: 45 }, { angles: [0, 1, 3], soft: false, budget: 60 }, { angles: [0, 2], soft: true, budget: 70 }];
onmessage = e => {
  const { id, buffer, width, height, turn = 0, all = false } = e.data, t = performance.now(); let codes = [], light = 0;
  try { const g = gray(new Uint8ClampedArray(buffer), width, height); for (let i = 0, n = 0; i < g.length; i += 997) { light += (g[i] - light) / ++n; } codes = readCodes({ data: g, width, height }, all ? { budget: 1500, step: 6 } : PLAN[turn % PLAN.length]); } catch {}
  postMessage({ id, codes, light, ms: performance.now() - t, buffer }, [buffer]);
};
