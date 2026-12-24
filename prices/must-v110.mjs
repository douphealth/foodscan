/* FoodScan 110: "contains / may contain / not known" on the prices page. The page is the same for everyone; this part reads the visitor's own settings on this device
 * (what they and the people at home must not eat) and writes the same line as the rows of the app. Nothing about the settings is sent anywhere. Without such a setting nothing is loaded. */
const has = r => !!(r && ((Array.isArray(r.avoids) && r.avoids.length) || (r.diet && r.diet !== 'none')));
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
export const wanted = () => has(read('fs13:profile')) || (read('foodscan:family:v1')?.people || []).some(has);
let mods = null; const asked = new Map();
const load = () => (mods ||= Promise.all([import('/assets/fs-answer-v118.js'), import('/assets/fs-ui-v118.js'), import('/assets/fs-fast-v118.mjs'), import('/assets/chunk-6K6QREZY-v118.js')]));
/** The record: what the device has first; for the one food that was looked up also the live record. */
function record(F, code, live) { const k = code + (live ? '!' : ''); if (!asked.has(k)) asked.set(k, (async () => { let p = null; try { p = (await F.first(code))?.product || null; } catch {} if (!p && live) try { p = (await F.newest(code))?.product || null; } catch { asked.delete(k); } return p; })()); return asked.get(k); }
export async function paintMust(language) {
  const slots = [...document.querySelectorAll('[data-fp-must]')]; if (!slots.length) return; if (!wanted()) { for (const b of slots) b.replaceChildren(); return; }
  const [W, U, F, L] = await load(); await L.f(language); await U.loadWords();
  const show = (b, h, stop, sure) => { if (!b.isConnected) return; const n = document.createElement('span'); n.className = 'fp-must' + (stop ? ' is-stop' : sure ? '' : ' is-plain'); n.textContent = h; b.replaceChildren(n); }, pack = () => U.s('Read the pack', 'Διάβασε τη συσκευασία') + '.';
  for (const b of slots) if (!b.firstChild) show(b, pack(), false, false);
  await Promise.all(slots.map(async b => { const live = b.dataset.fpMust === 'live', p = await record(F, b.dataset.code, live), w = p ? (live ? (W.answerIsOpen(p) ? W.warnLine(p) : null) : W.shortWarn(p)) : { h: U.s('Not known. Read the pack.', 'Άγνωστο. Διάβασε τη συσκευασία.') }; show(b, w ? w.h : pack(), w?.stop, !!w); }));
}
