/** 107: why today's price estimator may not be published (null = fine). `nm` is today's manifest, `pm` the previous published one.
 *  The refresh no longer stops the PRICES over this: it keeps the previous estimates instead (see refresh-prices.mjs, "5. gate"). */
export function estimatorProblem(nm, pm) {
  if (pm && nm.withEstimate < pm.withEstimate * 0.8) return `${nm.withEstimate} estimates, previous ${pm.withEstimate}`;
  for (const c of ['A', 'B', 'C', 'D', 'E']) if (!nm.estimator?.classes?.[c]?.usable) return 'estimator class ' + c + ' is not usable';
  for (const [c, h] of Object.entries(nm.estimator?.holdout || {})) if (h.coverage80 < 65 || h.coverage80 > 95) return `class ${c} held-out coverage ${h.coverage80}%`;
  return null;
}

/** Keep the previous estimates only when today's failed AND a complete previous set (64 shards + its calibration) exists. */
export const carryEstimates = (problem, pm, prevShards) => !!problem && !!pm?.estimator && prevShards === 64;
