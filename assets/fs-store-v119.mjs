/* What this device remembers: who the visitor is, the one shopping list, the day. Everything stays here (localStorage). Older keys are read, never erased. */
import { A as exportOld, B as importOld, C as wipeOld, c as migrateOld, h as profile, d as settings, i as setProfile, z as removeLog } from './chunk-JOUXBJOG-v119.js';
import { cleanMe, needsFromLens, cleanItem, addItem, listFromOld, cleanEntry, fromOldDiaries } from './fs-core-v119.mjs';
import { cleanPeople, cleanPerson, cleanBought, buy, unbuy } from './fs-shelf-v119.mjs';
export const KEYS = { me: 'foodscan:me:v1', shop: 'foodscan:shop:v1', day: 'foodscan:day:v1', family: 'foodscan:family:v1', bought: 'foodscan:bought:v1', fix: 'foodscan:fix:v1' };
const OLD = { lens: 'foodscan:lens:v98', daily: 'foodscan:daily:v98', swaps: 'foodscan:list:v100', basket: 'foodscan:price-basket:v65', log: 'fs13:diary' };
const mem = new Map(); let blocked = false;
const read = k => { if (blocked && mem.has(k)) return mem.get(k); try { const v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch { return mem.get(k) ?? null; } };
const write = (k, v) => {
  const raw = JSON.stringify(v);
  try {
    localStorage.setItem(k, raw);
    if (localStorage.getItem(k) !== raw) throw new Error('verify');
    mem.set(k, v);
    return true;
  } catch {
    blocked = true;
    dispatchEvent(new CustomEvent('fs:full'));
    return false;
  }
};
const tell = what => dispatchEvent(new CustomEvent('fs:next', { detail: what }));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function me() { const v = read(KEYS.me); if (v) return cleanMe(v); return cleanMe({ needs: needsFromLens(read(OLD.lens)) }); }
export function setMe(patch) { const v = cleanMe({ ...me(), ...patch }); write(KEYS.me, v); applyBig(); tell('me'); return v; }
export function applyBig() { const on = me().big; on ? document.documentElement.dataset.big = '1' : delete document.documentElement.dataset.big; }
/** Light, dark or the device's own. */
export function applyTheme() { const t = settings().theme, r = document.documentElement; t === 'light' || t === 'dark' ? r.dataset.theme = t : delete r.dataset.theme; const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B140F' : '#F7F9F7'); }
/** Has this visitor told us anything yet? */
export const knows = () => { const m = me(), p = profile(); return m.needs.length > 0 || p.avoids.length > 0 || p.diet !== 'none' || !!p.words?.length || Object.keys(m.own).length > 0; };

export function shop() {
  const v = read(KEYS.shop);
  if (v && Array.isArray(v.items)) return v.items.map(cleanItem).filter(Boolean);
  const items = listFromOld(read(OLD.swaps), read(OLD.basket), Date.now());
  if (items.length) write(KEYS.shop, { v: 1, items });
  return items;
}
export function setShop(items) { const ok = write(KEYS.shop, { v: 1, items }); if (ok) tell('shop'); return ok ? items : null; }
export const putShop = item => setShop(addItem(shop(), { ...item, at: Date.now() }));
export const inShop = (kind, ref) => shop().find(i => i.id === `${kind}:${ref}`) || null;

const own = () => { const v = read(KEYS.day); return (v && Array.isArray(v.items) ? v.items : []).map(cleanEntry).filter(Boolean); };
export const entries = () => [...own(), ...fromOldDiaries(read(OLD.log), read(OLD.daily))].sort((a, b) => b.at - a.at);
export function eat(entry) { if (!entry) return null; write(KEYS.day, { v: 1, items: [...own(), entry].slice(-1500) }); tell('day'); return entry; }
export function uneat(id) {
  const e = entries().find(x => x.id === id); if (!e) return null;
  if (e.src === 'log') removeLog(e.key); else if (e.src === 'daily') write(OLD.daily, (read(OLD.daily) || []).filter(r => r.at !== e.key)); else write(KEYS.day, { v: 1, items: own().filter(x => x.id !== id) });
  tell('day'); return e;
}

/* the household: the visitor first (as they set themselves up in Me), then whoever they added */
export const people = () => cleanPeople(read(KEYS.family));
export function setPeople(list) { write(KEYS.family, { v: 1, people: cleanPeople({ people: list }) }); tell('family'); }
export const savePerson = p => { const c = cleanPerson(p); if (!c) return null; const l = people(); setPeople(l.some(x => x.id === c.id) ? l.map(x => (x.id === c.id ? c : x)) : [...l, c]); return c; };
export const dropPerson = id => setPeople(people().filter(p => p.id !== id));
/* what was bought, day by day; never a purchase history of anyone else, never sent */
export const bought = () => cleanBought(read(KEYS.bought));
export function setBought(list) { write(KEYS.bought, { v: 1, items: list }); tell('bought'); return list; }
export const buyNow = item => setBought(buy(bought(), item, today()));
export const undoBuy = code => setBought(unbuy(bought(), String(code), today()));

const MINE = /^(?:fs13:|foodscan[:.])/;
export const BACKUP_LIMIT = 5e6;
/** One file with everything. Guarantees the exported text fits BACKUP_LIMIT and can be re-imported by importAll(). */
export function exportAll() {
  const doc = JSON.parse(exportOld()), data = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && MINE.test(k) && !/outbox|pool/.test(k)) data[k] = localStorage.getItem(k); }
  const out = { ...doc, version: '116.0.0', data };
  let json = JSON.stringify(out, null, 1);
  if (json.length > BACKUP_LIMIT) json = JSON.stringify(out);
  if (json.length > BACKUP_LIMIT) throw new Error('big');
  return json;
}
/** Atomic backup restore: validates everything first, snapshots every key to be written, and rolls back completely if storage fills up mid-write. */
export function importAll(text) {
  if (typeof text !== 'string' || text.length > BACKUP_LIMIT) throw new Error('big');
  let doc; try { doc = JSON.parse(text); } catch { throw new Error('bad'); }
  if (!doc || doc.app !== 'FoodScan') throw new Error('bad');
  const old = ['history', 'saved', 'diary', 'profile'].some(k => doc[k]);
  const planned = new Map(); let n = 0;
  if (doc.data && typeof doc.data === 'object' && !Array.isArray(doc.data)) for (const [k, v] of Object.entries(doc.data)) {
    if (!MINE.test(k) || typeof v !== 'string') continue;
    let val; try { val = JSON.parse(v); } catch { val = undefined; }
    if (k === KEYS.shop) { const now = shop(), add = (val?.items || []).map(cleanItem).filter(i => i && !now.some(x => x.id === i.id)); if (add.length) { planned.set(KEYS.shop, JSON.stringify({ v: 1, items: [...now, ...add].slice(0, 100) })); n += add.length; } }
    else if (k === KEYS.day) { const now = own(), add = (val?.items || []).map(cleanEntry).filter(i => i && !now.some(x => x.id === i.id)); if (add.length) { planned.set(KEYS.day, JSON.stringify({ v: 1, items: [...now, ...add].sort((a, b) => a.at - b.at).slice(-1500) })); n += add.length; } }
    else if (k === KEYS.family) { const now = people(), add = cleanPeople(val).filter(p => !now.some(x => x.id === p.id || x.name === p.name)); if (add.length) { planned.set(KEYS.family, JSON.stringify({ v: 1, people: cleanPeople({ people: [...now, ...add] }) })); n += add.length; } }
    else if (k === KEYS.bought) { const now = bought(), out = new Map(now.map(b => [b.code, b])); let m = 0; for (const b of cleanBought(val)) { const o = out.get(b.code), on = [...new Set([...(o?.on || []), ...b.on])].sort().slice(-24); if (!o || on.length > o.on.length) { m++; out.set(b.code, { ...(o && o.on.at(-1) >= b.on.at(-1) ? o : b), on }); } } if (m) { planned.set(KEYS.bought, JSON.stringify({ v: 1, items: [...out.values()].slice(0, 200) })); n += m; } }
    else if (k === KEYS.fix) { const now = read(KEYS.fix)?.items || {}, add = Object.entries(val?.items || {}).filter(([c, f]) => /^\d{8,14}$/.test(c) && f && typeof f === 'object' && !(now[c]?.at >= f.at)); if (add.length) { planned.set(KEYS.fix, JSON.stringify({ v: 1, items: { ...now, ...Object.fromEntries(add) } })); n += add.length; } }
    else if (k.startsWith('fs13:') && old) continue;
    else if (k === KEYS.me ? !read(KEYS.me) || !me().needs.length : localStorage.getItem(k) === null || !old) { planned.set(k, v); n++; }
  }
  const oldKeys = old ? ['fs13:history', 'fs13:saved', 'fs13:diary', 'fs13:profile', 'fs13:usual'] : [];
  const snapshot = new Map();
  for (const k of new Set([...oldKeys, ...planned.keys()])) snapshot.set(k, localStorage.getItem(k));
  const written = [];
  try {
    if (old) {
      const r = importOld(text);
      for (const k of oldKeys) if (localStorage.getItem(k) !== snapshot.get(k)) written.push(k);
      if (r.failed) throw new Error('full');
      n += r.saved + r.history + r.diary;
    }
    for (const [k, v] of planned) {
      localStorage.setItem(k, v);
      if (localStorage.getItem(k) !== v) throw new Error('full');
      written.push(k);
    }
  } catch (err) {
    for (let i = written.length - 1; i >= 0; i--) {
      const k = written[i], prev = snapshot.get(k);
      try { if (prev === null || prev === undefined) localStorage.removeItem(k); else localStorage.setItem(k, prev); } catch {}
    }
    mem.clear();
    if (typeof dispatchEvent === 'function' && typeof Event === 'function') {
      try { dispatchEvent(Object.assign(new Event('storage'), { key: null })); } catch {}
    }
    throw new Error('full');
  }
  for (const [k, v] of planned) { try { mem.set(k, JSON.parse(v)); } catch {} }
  applyBig(); tell('import'); return n;
}
export function wipeAll() { wipeOld(); for (const k of Object.keys(localStorage)) if (/^(?:foodscan[:.]|fs85:|fs591:|fs\d*:)/.test(k)) localStorage.removeItem(k); try { sessionStorage.clear(); } catch {} mem.clear(); applyBig(); tell('wipe'); }
export { profile, setProfile, migrateOld };
