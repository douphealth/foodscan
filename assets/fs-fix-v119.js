/* The label in the visitor's hand. Two uses: a food nobody has recorded (three numbers give an answer while they are typed, a photo of the table gives them all) and "something is wrong" on a food that is.
 * Everything written here stays on this device (foodscan:fix:v1) and is always marked as the visitor's own. The Nutri-Score needs all its numbers: with three we say what they show, and no letter. */
import { html, u, s, on, lang, icon, paint, num, sheet, closeSheet, toast, NAME, assess, badge, title } from './fs-ui-v119.js';
import { setFix, dropFix, fixOf, cleanFix, impossible, ownProduct } from './fs-fast-v119.mjs';
import { judge, bandOf, finite } from './fs-core-v119.mjs';
import { me, profile } from './fs-store-v119.mjs';
import { o as check } from './chunk-TTXUOT36-v119.js';
import { MARK, headline, answer as sayIt } from './fs-product-v119.js';
import { anyMust } from './fs-must-v119.mjs';

/* ---- words ---- */
const WORD = () => ({ sugars: { high: u('a lot of sugar', 'πολλή ζάχαρη'), medium: u('some sugar', 'μέτρια ζάχαρη'), low: u('little sugar', 'λίγη ζάχαρη') }, salt: { high: u('a lot of salt', 'πολύ αλάτι'), medium: u('some salt', 'μέτριο αλάτι'), low: u('little salt', 'λίγο αλάτι') }, saturatedFat: { high: u('a lot of saturated fat', 'πολλά κορεσμένα'), medium: u('some saturated fat', 'μέτρια κορεσμένα'), low: u('little saturated fat', 'λίγα κορεσμένα') } });
const BAND = b => ({ high: u('a lot', 'πολύ'), medium: u('medium', 'μέτριο'), low: u('little', 'λίγο') })[b] || '';
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/** What three numbers can say, for a food without a letter: { tone, h, sub }, or null when they say nothing yet. */
export function ownWords(v, p) {
  const l = ['sugars', 'salt', 'saturatedFat'].map(k => [k, bandOf(p, k)]).filter(x => x[1] !== 'unknown'); if (!l.length) return null;
  if (v.head !== 'noGrade') { const [h, sub] = headline(v, p); return { tone: v.tone, h, sub }; }
  const W = WORD(), pick = ['high', 'medium', 'low'].map(b => l.filter(x => x[1] === b)).find(x => x.length), b = pick[0][1];
  return { tone: b === 'high' ? 'care' : 'ok', h: cap(pick.slice(0, 2).map(([k, x]) => W[k][x]).join(', ')), sub: u('For a Nutri-Score letter we need the whole table.', 'Για γράμμα Nutri-Score χρειάζεται όλος ο πίνακας.') };
}
const toNum = t => { const v = String(t ?? '').trim().replace(/^<\s*/, '').replace(',', '.'); if (!/^\d{1,4}(\.\d{0,3})?$/.test(v)) return null; return Number(v); };
const show = v => finite(v) ? num(v, 2).replace(/\s/g, '') : '';

/* Reading a photo on a phone can take long and can fail. Nobody waits for it: the photo itself is shown at once, large, to copy the numbers from. The reader gets two minutes to arrive the first time and 25 seconds to read, then it is left. */
async function readTable(file, onStatus) {
  const stop = new AbortController(); let t; const wait = ms => { clearTimeout(t); t = setTimeout(() => stop.abort(), ms); }; wait(120000);
  try { const p = await import('./fs-photo-v119.mjs'); return await Promise.race([p.readTable(file, { lang: lang(), signal: stop.signal, onStatus: (w, mb) => { wait(w === 'load' ? 120000 : 25000); onStatus?.(w === 'load' ? u('Getting the reader, {n} MB, only the first time…', 'Κατεβάζω τον αναγνώστη, {n} MB, μόνο την πρώτη φορά…', { n: num(mb, 0) }) : w === 'again' ? u('Looking once more…', 'Κοιτάω άλλη μια φορά…') : u('Reading the table…', 'Διαβάζω τον πίνακα…')); } }), new Promise((_, no) => stop.signal.addEventListener('abort', () => no(new Error('slow'))))]); } finally { clearTimeout(t); }
}
/** The confirm step: photo beside numbers. Nothing a machine read counts before the visitor has compared it. */
const readable = r => r?.ok || r?.reason === 'servingUnknown', confirmIn = async (host, file, reading) => (await import('./fs-confirm-v119.mjs')).confirmView(host, { file, reading, lang: lang() });
const why = x => ({ over100: () => u('{k}: more than 100 g cannot fit in 100 g.', '{k}: πάνω από 100 g δεν χωράνε στα 100 g.', { k: NAME(x.k) }), part: () => u('{k} cannot be more than {o}.', '{k}: δεν γίνεται να είναι περισσότερα από {o}.', { k: NAME(x.k), o: NAME(x.of).toLowerCase() }), sum: () => u('Together they are more than 100 g.', 'Όλα μαζί περνούν τα 100 g.'), energy: () => u('No food has so many calories.', 'Κανένα τρόφιμο δεν έχει τόσες θερμίδες.'), mismatch: () => u('The calories do not match the other numbers. Look once more.', 'Οι θερμίδες δεν ταιριάζουν με τους άλλους αριθμούς. Κοίτα άλλη μια φορά.'), units: () => u('kJ and kcal do not match.', 'Τα kJ και τα kcal δεν ταιριάζουν.') })[x.why]?.() || '';

/* ---- a food nobody has recorded ---- */
const NEW = new Map(), blank = () => ({ n: {}, basis: 'g', name: '', how: 'typed', busy: '', note: '', read: null });
const ROW = () => [['saturatedFat', u('Saturates', 'Κορεσμένα'), u('just under “fat”', 'μέσα στα λιπαρά')], ['sugars', u('Sugars', 'Σάκχαρα'), u('just under “carbohydrate”', 'στους υδατάνθρακες')], ['salt', u('Salt', 'Αλάτι'), u('the last line', 'τελευταία γραμμή')]];
const seg = (st, act) => html`<span class="d-seg" role="radiogroup" aria-label="${u('The column of the label', 'Η στήλη της ετικέτας')}">${['g', 'ml'].map(b => html`<button type="button" role="radio" data-act="${act}" data-arg="${b}" aria-checked="${String(st.basis === b)}">100 ${b}</button>`)}</span>`;
const photoBtn = (cls, t) => html`<label class="n-btn ${cls}">${icon('photo', 24)}<span>${t}</span><input type="file" accept="image/*" capture="environment" data-table></label>`;
/** Draws the screen into host and keeps it alive while the visitor types. onSave(code) after "keep it"; onDrop when they put the food aside. */
export function mountNew(host, code, { onSave, onDrop, onRetry, late = false, signal } = {}) {
  const st = NEW.get(code) || blank(); NEW.set(code, st);
  const product = () => ownProduct(code, cleanFix({ ...st, at: Date.now() }) || { n: {}, at: Date.now(), basis: st.basis, kind: 'general' }), any = () => Object.keys(st.n).length > 0;
  const answer = () => { if (!any()) return null; const p = product(), a = assess(p), v = judge({ product: p, grade: a.grade, held: false, check: check(p, profile()), me: me() }), w = sayIt(v, p); return w.must || w.pack ? { ...w, grade: a.grade } : a.grade ? { ...w, grade: a.grade } : ownWords(v, p); };
  paint(host, html`<section class="d-new" data-new="${code}"><div class="d-rail" data-nrail role="status" aria-live="polite"></div>
    <div class="d-new__b"><div data-confirm></div><div data-shot></div><div class="d-lab"><div class="d-lab__h"><b>${u('On its label', 'Στην ετικέτα')}</b>${seg(st, 'x:basis')}</div>
      ${ROW().map(([k, w, at]) => html`<label class="d-lab__r"><span><b>${w}</b><small>${at}</small></span><input data-q="${k}" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="–" value="${show(st.n[k])}" aria-label="${w}, g"><i>g</i><em data-b="${k}"></em></label>`)}</div>
      <p class="d-bad" role="alert" data-bad></p><div data-extra></div></div>
    <div class="d-bar" data-nbar></div></section>`);
  const $ = q => host.querySelector(q);
  function live() {
    const a = answer(), r = $('[data-nrail]'); r.className = `d-rail d-t-${a?.tone || 'unknown'} ${a?.h.length > 84 ? 'is-xlong' : a?.h.length > 44 ? 'is-long' : ''}`; paint(r, a ? html`${icon(MARK[a.tone], 28)}<b>${a.h}</b>${a.grade ? badge(a.grade, '', true) : ''}` : st.busy ? html`${icon('photo', 28)}<b>${st.busy}</b>` : html`${icon('barcode', 28)}<b>${!late ? u('We do not have it. Three numbers are enough', 'Δεν το έχουμε. Φτάνουν τρεις αριθμοί') : navigator.onLine ? u('Not found right now. Three numbers are enough', 'Δεν το βρήκαμε τώρα. Φτάνουν τρεις αριθμοί') : u('No signal. Three numbers are enough', 'Χωρίς σήμα. Φτάνουν τρεις αριθμοί')}</b>`);
    const p = product(); for (const e of host.querySelectorAll('[data-b]')) { const b = finite(st.n[e.dataset.b]) ? bandOf(p, e.dataset.b) : ''; e.className = b && b !== 'unknown' ? 'is-' + b : ''; e.textContent = BAND(b); }
    const bad = impossible(st.n).filter(x => x.why !== 'mismatch'); $('[data-bad]').textContent = bad.length ? why(bad[0]) : '';
    const key = `${any()}|${!!st.busy}|${st.basis}|${!!st.read}|${st.note}|${!!a?.grade}`; if (live.key === key) return; live.key = key;
    paint($('[data-extra]'), html`${anyMust() ? html`<p class="d-lead">${s('These numbers do not show allergens. Read the ingredients on the pack.', 'Οι αριθμοί δεν δείχνουν αλλεργιογόνα. Διάβασε τα συστατικά στη συσκευασία.')}</p>` : ''}${st.note ? html`<p class="d-sub">${st.note}</p>` : ''}${st.read ? html`<button type="button" class="n-line" data-act="x:compare">${icon('photo', 20)}<span>${u('Compare with what we read from the photo', 'Σύγκρινε με ό,τι διαβάσαμε από τη φωτογραφία')}</span>${icon('right', 18)}</button>` : ''}${any() ? html`<label class="d-new__s"><span>${u('Name (optional)', 'Όνομα (αν θέλεις)')}</span><input data-name autocomplete="off" value="${st.name}"></label>${a?.grade ? '' : html`<button type="button" class="n-line" data-act="x:all">${icon('columns', 20)}<span>${u('Write the whole table for a Nutri-Score', 'Γράψε όλο τον πίνακα για Nutri-Score')}</span>${icon('right', 18)}</button>`}` : html`<ul class="d-new__w">${late && onRetry ? html`<li><button type="button" data-act="x:again">${icon('refresh', 22)}${u('Try again', 'Δοκίμασε ξανά')}</button></li>` : html`<li><a href="#/s/">${icon('search', 22)}${u('Search by name', 'Ψάξε με το όνομα')}</a></li>`}${onDrop ? html`<li><button type="button" data-act="x:drop">${icon('x', 22)}${u('Leave it', 'Άσ’ το')}</button></li>` : html`<li><a href="#/scan">${icon('scan', 22)}${u('Scan another', 'Σκάναρε άλλο')}</a></li>`}</ul><p class="d-rec">${u('Barcode {c}. The photo is read on your phone and goes nowhere.', 'Κωδικός {c}. Η φωτογραφία διαβάζεται στο κινητό σου και δεν πάει πουθενά.', { c: code })}</p>`}`);
    paint($('[data-nbar]'), any() ? html`<button type="button" class="n-btn n-btn--main" data-act="x:keep">${icon('check', 24)}${u('Keep it', 'Κράτα το')}</button>${photoBtn('n-btn--soft', u('Photo', 'Φωτογραφία'))}` : html`<button type="button" class="n-btn n-btn--main" data-act="x:write">${icon('columns', 24)}${u('Write them', 'Γράψε τους')}</button>${photoBtn('n-btn--soft', u('Photo', 'Φωτογραφία'))}`);
  }
  const shot = () => paint($('[data-shot]'), st.pic ? html`<div class="d-shot" tabindex="0" role="group" aria-label="${u('Your photo. Tap it to make it larger.', 'Η φωτογραφία σου. Πάτα τη για να μεγαλώσει.')}"><img src="${st.pic}" alt="" data-act="x:big"></div>` : ''); shot();
  const fill = () => { for (const i of host.querySelectorAll('[data-q]')) if (i !== document.activeElement) i.value = show(st.n[i.dataset.q]); };
  host.oninput = e => { const t = e.target; if (t.dataset.q) { const v = toNum(t.value); st.typed = true; if (v === null) delete st.n[t.dataset.q]; else st.n[t.dataset.q] = v; live(); } else if (t.matches('[data-name]')) st.name = t.value; };
  host.onchange = async e => {
    const t = e.target; if (!t.matches('[data-table]') || !t.files?.[0]) return; const file = t.files[0]; st.busy = u('Reading the table…', 'Διαβάζω τον πίνακα…'); st.note = u('Copy them from your photo, or wait a little: we are trying to read it.', 'Αντίγραψέ τους από τη φωτογραφία σου, ή περίμενε λίγο: προσπαθούμε να τη διαβάσουμε.'); if (st.pic) URL.revokeObjectURL(st.pic); st.pic = URL.createObjectURL(file); st.read = null; st.typed = false; shot(); live();
    let over = false; try { const r = await readTable(file, w => { if (over) return; st.busy = w; if (host.isConnected) live(); }); if (readable(r)) { st.read = { file, r }; st.note = ''; } else st.note = u('We could not read it. Copy the three numbers from your photo.', 'Δεν μπορέσαμε να τη διαβάσουμε. Αντίγραψε τους τρεις αριθμούς από τη φωτογραφία σου.'); }
    catch { st.note = u('We could not read it. Copy the three numbers from your photo.', 'Δεν μπορέσαμε να τη διαβάσουμε. Αντίγραψε τους τρεις αριθμούς από τη φωτογραφία σου.'); }
    over = true; st.busy = ''; if (signal?.aborted || !host.isConnected) return; live.key = ''; live(); if (st.read && !st.typed) compare(); // somebody who is already typing is not interrupted: a line offers it
  };
  async function compare() {
    const { file, r } = st.read, page = host.querySelector('.d-new'); page.classList.add('is-confirm'); page.scrollIntoView({ block: 'start' }); const kept = await confirmIn($('[data-confirm]'), file, r); if (signal?.aborted || !host.isConnected) return; page.classList.remove('is-confirm'); page.scrollIntoView({ block: 'start' });
    st.read = null; if (kept) { st.n = { ...kept.n }; st.basis = kept.basis === 'ml' ? 'ml' : 'g'; st.how = 'photo'; } fill(); for (const b of host.querySelectorAll('[data-act="x:basis"]')) b.setAttribute('aria-checked', String(b.dataset.arg === st.basis)); live.key = ''; live(); $('[data-nbar] .n-btn')?.focus({ preventScroll: true });
  }
  on('x:basis', b => { st.basis = b.dataset.arg; for (const x of host.querySelectorAll('[data-act="x:basis"]')) x.setAttribute('aria-checked', String(x === b)); live(); }); on('x:drop', () => onDrop?.(code)); on('x:again', () => onRetry?.(code));
  const keep = () => { const bad = impossible(st.n).filter(x => x.why !== 'mismatch'); if (bad.length) { host.querySelector('[data-q]')?.focus(); return; } if (setFix(code, { ...st, at: Date.now() })) { NEW.delete(code); toast(u('Kept on this device', 'Κρατήθηκε στη συσκευή σου'), { tone: 'good' }); tell(code); onSave?.(code); } };
  on('x:write', () => { const i = [...host.querySelectorAll('[data-q]')].find(x => !x.value) || $('[data-q]'); i.focus(); i.scrollIntoView({ block: 'center' }); }); on('x:big', b => { const box = b.parentElement, r = b.getBoundingClientRect(), x = r.width / 2, big = b.classList.toggle('is-big'); if (big) { box.scrollLeft = x * 0.6; box.scrollTop = box.scrollHeight / 4; } });
  on('x:compare', compare); on('x:keep', keep); on('x:all', () => openFix(code, product(), { fresh: true, onSaved: () => { NEW.delete(code); onSave?.(code); } })); live();
  return () => { host.oninput = host.onchange = null; if (st.pic) { URL.revokeObjectURL(st.pic); st.pic = ''; } };
}
const tell = code => dispatchEvent(new CustomEvent('fs:next', { detail: 'fix', code }));

/* ---- "something is wrong" ---- */
/** "What kind is it?": one tap, for a food whose record has every number but no kind. Kept on this device like every correction. */
export const kindChips = () => html`<div class="n-chips d-kinds" role="group" aria-label="${u('What kind is it?', 'Τι είδος είναι;')}"><b>${u('What kind is it?', 'Τι είδος είναι;')}</b>${KIND().map(([k, w]) => html`<button type="button" class="n-chip" data-act="n:kind" data-arg="${k}">${w}</button>`)}</div>`;
export const setKind = (code, kind) => { const ok = setFix(code, { ...(fixOf(code) || {}), at: Date.now(), kind, asKind: true }); if (ok) tell(code); return ok; };
const FULL = ['kcal', 'fat', 'saturatedFat', 'carbohydrates', 'sugars', 'fiber', 'protein', 'salt'], KIND = () => [['general', u('Food', 'Τρόφιμο')], ['beverage', u('Drink', 'Ποτό')], ['water', u('Water', 'Νερό')], ['cheese', u('Cheese', 'Τυρί')], ['fat', u('Oil, butter, seeds', 'Λάδι, βούτυρο, σπόροι')], ['nuts', u('Nuts', 'Ξηροί καρποί')]];
/** The whole table and the ingredient list, with what we have now already in it. Only what the visitor changes is kept. */
export function openFix(code, p, { onSaved, fresh = false } = {}) {
  const old = fixOf(code), start = {}; for (const k of FULL) start[k] = finite(p?.nutrition?.[k]) ? p.nutrition[k] : null; let how = 'typed', warned = '';
  sheet(fresh ? u('The whole table', 'Όλος ο πίνακας') : u('What does the pack say?', 'Τι γράφει η συσκευασία;'), html`<div data-confirm></div><form class="d-fix" data-fix novalidate><p class="d-sub">${u('Change only what is different. It stays on this device and counts at once.', 'Άλλαξε μόνο ό,τι διαφέρει. Μένει στη συσκευή σου και μετράει αμέσως.')}</p>
    ${photoBtn('n-btn--soft n-btn--wide', u('Read the table from a photo', 'Διάβασε τον πίνακα από φωτογραφία'))}<p class="d-sub" data-say role="status"></p>
    <div class="d-lab"><div class="d-lab__h"><b>${u('In', 'Στα')} 100 ${p?.basis === 'ml' ? 'ml' : 'g'}</b></div>${FULL.map(k => html`<label class="d-lab__r ${['saturatedFat', 'sugars'].includes(k) ? 'is-sub' : ''}"><span>${NAME(k)}</span><input data-f="${k}" inputmode="decimal" autocomplete="off" value="${show(start[k])}" placeholder="–"><i>${k === 'kcal' ? 'kcal' : 'g'}</i></label>`)}</div>
    <p class="d-bad" role="alert" data-bad></p>
    ${fresh ? html`<label class="d-new__s"><span>${u('What kind is it?', 'Τι είδος είναι;')}</span><select data-kind>${KIND().map(([v, w]) => html`<option value="${v}">${w}</option>`)}</select></label>` : ''}
    <label class="d-new__s"><span>${u('How much of it is fruit, vegetables or pulses?', 'Πόσο από αυτό είναι φρούτα, λαχανικά ή όσπρια;')}</span><select data-fvl><option value="">${u('Less than 40%, or not written', 'Λιγότερο από 40% ή δεν το γράφει')}</option><option value="50">40–60%</option><option value="70">60–80%</option><option value="90">${u('More than 80%', 'Πάνω από 80%')}</option></select></label>
    <label class="d-new__s is-tall"><span>${u('Ingredients, as they are printed', 'Συστατικά, όπως είναι γραμμένα')}</span><textarea data-ing rows="4">${p?.ingredients || ''}</textarea></label>
    <label class="d-new__s"><span>${u('Name', 'Όνομα')}</span><input data-nm autocomplete="off" value="${p?.nameMissing ? '' : p?.name || ''}"></label>
    <div class="n-acts"><button class="n-btn n-btn--main">${icon('check', 22)}${u('Keep it', 'Κράτα το')}</button>${old ? html`<button type="button" class="n-btn n-btn--soft" data-act="x:back">${icon('undo', 20)}${u('Undo my correction', 'Βγάλε τη διόρθωσή μου')}</button>` : ''}</div></form>`);
  const box = document.querySelector('[data-fix]'), $ = q => box.querySelector(q), vals = () => { const n = {}; for (const i of box.querySelectorAll('[data-f]')) { const v = toNum(i.value); if (v !== null) n[i.dataset.f] = v; } return n; };
  if (old?.fvl) $('[data-fvl]').value = old.fvl > 80 ? '90' : old.fvl > 60 ? '70' : old.fvl > 40 ? '50' : ''; if (fresh && p?.basis === 'ml') $('[data-kind]').value = 'beverage';
  box.addEventListener('change', async e => { if (!e.target.matches('[data-table]') || !e.target.files?.[0]) return; const say = $('[data-say]'); say.textContent = u('Reading the table…', 'Διαβάζω τον πίνακα…'); const file = e.target.files[0]; try { const r = await readTable(file, w => { say.textContent = w; }); if (!box.isConnected) return; if (!readable(r)) say.textContent = u('The photo was not clear.', 'Η φωτογραφία δεν ήταν καθαρή.'); else { say.textContent = ''; box.hidden = true; const kept = await confirmIn(box.previousElementSibling, file, r); if (!box.isConnected) return; box.hidden = false; if (kept && (kept.basis === 'ml') !== (p?.basis === 'ml')) say.textContent = u('The photo is for 100 {a}, this food is kept for 100 {b}. Write the numbers yourself.', 'Η φωτογραφία είναι για 100 {a}, το τρόφιμο για 100 {b}. Γράψε εσύ τους αριθμούς.', { a: kept.basis, b: p?.basis === 'ml' ? 'ml' : 'g' }); else if (kept) { how = 'photo'; for (const i of box.querySelectorAll('[data-f]')) if (finite(kept.n[i.dataset.f])) i.value = show(kept.n[i.dataset.f]); say.textContent = u('Your numbers from the photo are in. Press Keep it.', 'Οι αριθμοί από τη φωτογραφία μπήκαν. Πάτα «Κράτα το».'); } } } catch { say.textContent = u('The photo could not be read.', 'Η φωτογραφία δεν διαβάστηκε.'); } });
  box.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation(); const n = vals(), bad = impossible(n), hard = bad.find(x => !['mismatch', 'units'].includes(x.why)), key = JSON.stringify(n);
    if (hard || (bad.length && warned !== key)) { warned = key; $('[data-bad]').textContent = why(hard || bad[0]) + (hard ? '' : ' ' + u('If the pack says so, press again.', 'Αν έτσι γράφει η συσκευασία, πάτα ξανά.')); $('[data-bad]').scrollIntoView({ block: 'center' }); return; }
    const diff = {}; for (const k of FULL) if (finite(n[k]) && (fresh || show(n[k]) !== show(start[k]))) diff[k] = n[k]; const ing = $('[data-ing]').value.trim(), nm = $('[data-nm]').value.trim(), fvl = Number($('[data-fvl]').value) || null;
    const f = { at: Date.now(), how, n: { ...(old?.n || {}), ...diff }, ingredients: ing && ing !== (p?.ingredients || '').trim() ? ing : old?.ingredients || '', name: nm && nm !== p?.name ? nm : old?.name || '', brand: old?.brand || '', basis: p?.basis === 'ml' ? 'ml' : 'g', kind: fresh ? $('[data-kind]').value : old?.kind || 'general', asKind: old?.asKind === true, fvl: fvl ?? (fresh ? null : old?.fvl ?? null) };
    if (!setFix(code, f)) { toast(u('Nothing was changed', 'Δεν άλλαξε κάτι')); return; } closeSheet(); toast(u('Kept. The answer now uses your numbers', 'Κρατήθηκε. Η απάντηση μετράει τους δικούς σου αριθμούς'), { tone: 'good' }); tell(code); onSaved?.(code);
  });
  on('x:back', () => { dropFix(code); closeSheet(); toast(u('Back to the recorded numbers', 'Ξανά οι καταγεγραμμένοι αριθμοί')); tell(code); onSaved?.(code); });
}
export { title, s };
