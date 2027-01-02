/* 110: every place that shows a letter or an amount beside a food that somebody at home must not eat (see must110.shared.mjs) */
import test from 'node:test'; import { assert, LANGS, speak, advice, plain, ALL, setMe, home, said, read, fs, path, ROOT, T, C, ST, M } from './must110.shared.mjs';
import * as W from '../assets/fs-answer-v119.js'; import * as UI from '../assets/fs-ui-v119.js';
const text = x => plain(x).replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const SETS = [{ avoids: ['gluten', 'nuts'], diet: 'none' }, { avoids: ['milk', 'soy', 'eggs', 'sesame'], diet: 'none' }, { avoids: ['nuts'], diet: 'vegan' }];
/* one food for each combination of what is contained, traces, not known, letter */
const reps = r => { const m = new Map(); for (const f of ALL) { const l = C.labelOf(T.o(f.p, { ...r, country: 'greece' })), k = [l.state, l.hits.map(h => h.key), l.traces.map(h => h.key), l.open.avoids, l.open.diet, f.a.grade ? 1 : 0].join('|'); if (!m.has(k)) m.set(k, { f, l }); } return [...m.values()]; };
test('contained, traces and not known: each of them is named, on the page and in the row, for me and for someone at home', async t => {
  let both = 0; const G = SETS.map(r => [r, reps(r)]);
  for (const who of ['me', 'home']) for (const [r, l] of G) {
    if (who === 'me') { setMe(r); home([]); } else { setMe({ avoids: [], diet: 'none' }); home([{ id: 'p1', name: 'Ελένη', needs: [], ...r }]); }
    for (const lang of LANGS) { await speak(lang); for (const { f, l: label } of l) { if (!C.isOpen(label) || label.state === 'unknown') continue; const { x } = said(f), page = x.ans.h + ' ' + x.ans.sub, row = text(W.fullLine(f.p)), gaps = [...label.open.avoids, ...(label.state === 'hit' ? label.traces.map(h => h.key) : [])];
      for (const k of label.open.avoids) assert.ok(!label.hits.some(h => h.key === k) && !label.traces.some(h => h.key === k), 'what was found is not also "not known"');
      if (gaps.length) both++; for (const k of gaps) { assert.ok(page.includes(UI.listWords([k])), [who, lang, f.p.barcode, k, page].join(' | ')); assert.ok(row.includes(UI.listWords([k])), [who, lang, f.p.barcode, k, row].join(' | ')); }
      if (label.open.avoids.length) assert.match(page, new RegExp(UI.s('Not known: {w}.', 'Άγνωστο: {w}.', { w: '@' }).split('@')[0].trim())); assert.ok(!advice(page + ' ' + row, lang), page + ' ' + row); } }
  } t.diagnostic(both + ' answers with two kinds'); assert.ok(both > 500, String(both));
});
test('a row beside the letter: warning, "read the pack", or nothing when no such setting exists', async () => {
  for (const lang of LANGS) { await speak(lang); setMe({ avoids: ['gluten'], diet: 'none' }); home([]);
    for (const { f, l } of reps({ avoids: ['gluten'], diet: 'none' })) { const row = text(UI.packRow(f.p, { flag: W.rowLine(f.p) })), name = UI.listWords(['gluten']); if (C.isOpen(l)) { assert.match(plain(W.rowLine(f.p)), /class="d-flag /); assert.ok(row.includes(name), row); assert.equal(plain(W.rowLine(f.p)).includes('is-stop'), l.state === 'hit'); } else assert.ok(row.includes(UI.s('Read the pack', 'Διάβασε τη συσκευασία')), row); }
    assert.ok(text(W.flagSlot('5000000000000')).includes(UI.s('Read the pack', 'Διάβασε τη συσκευασία')), 'before the food is looked up'); }
  setMe({ avoids: [], diet: 'none' }); assert.equal(plain(W.rowLine(ALL[0].p)), ''); assert.equal(plain(W.flagSlot('1')), '');
});
test('a row has room for two lines: what it contains is always named, the rest is named or counted, no "how often", and a picture names nobody', async () => {
  const names = ['Ελένη', 'Κωνσταντίνος-Αλέξανδρος'], many = { avoids: ['gluten', 'nuts', 'milk', 'soy', 'azo_dyes', 'seed_oil', 'sweeteners', 'mustard', 'crustaceans'], diet: 'vegetarian' }; let n = 0;
  for (const r of [...SETS, many, { avoids: ['crustaceans', 'molluscs', 'sulphites'], diet: 'none' }]) { const all_ = reps(r), step = Math.ceil(all_.length / 120), l = all_.filter((x, i) => i % step === 0); for (const who of ['me', 'home']) { setMe(who === 'me' ? r : { avoids: [], diet: 'none' }); home(who === 'me' ? [] : [{ id: 'p1', name: names[r.avoids.length % 2], needs: [], ...r }]);
    for (const lang of LANGS) { await speak(lang); for (const { f, l: label } of l) { if (!C.isOpen(label)) { assert.equal(W.shortWarn(f.p), null); assert.equal(W.sharedWarn(f.p).h, UI.s('Read the pack', 'Διάβασε τη συσκευασία') + '.'); continue; }
      const { h, stop } = W.shortWarn(f.p), pic = W.sharedWarn(f.p), found = label.hits.filter(x => x.kind !== 'diet' || x.key === 'milk').map(x => x.key), rest = label.traces.length + label.open.avoids.length + (label.open.diet !== 'none' ? 1 : 0); n++;
      assert.ok(h.length <= 72, h); assert.equal(stop, label.state === 'hit'); assert.ok(!advice(h + ' ' + pic.h, lang), h); for (const x of names) assert.ok(!pic.h.includes(x), pic.h); assert.ok(pic.h.length <= 100, pic.h);
      if (found.length) for (const t of [h, pic.h]) assert.ok(found.some(k => t.includes(UI.orWords([k]))), [t, found].join(' | '));
      const all = [...found, ...label.traces.map(x => x.key), ...label.open.avoids]; if (!all.every(k => h.includes(UI.orWords([k])))) assert.match(h, /\d/, 'what is not named is counted: ' + h); if (rest && !/\d/.test(h)) assert.ok([...label.traces.map(x => x.key), ...label.open.avoids].every(k => h.includes(UI.orWords([k]))), h); } } } }
  assert.ok(n > 1500, String(n)); setMe({ avoids: [], diet: 'none' }); home([]); assert.equal(W.sharedWarn(ALL[0].p), null);
});
test('someone at home cannot have it and for me it is only not known: the row says what is known to be in it', async () => {
  await speak('el'); setMe({ avoids: ['nuts'], diet: 'none' }); home([{ id: 'p1', name: 'Ελένη', needs: [], avoids: ['gluten'], diet: 'none' }]);
  const f = ALL.find(x => C.labelOf(T.o(x.p, { avoids: ['nuts'], diet: 'none', country: 'greece' })).state === 'unknown' && C.labelOf(T.o(x.p, { avoids: ['gluten'], diet: 'none', country: 'greece' })).state === 'hit'), w = W.shortWarn(f.p); assert.ok(w.stop); assert.match(w.h, /Περιέχει γλουτένη/); home([]);
});
test('the prices page asks this device only: no setting, nothing loaded; the pictures and texts that are sent carry the line', () => {
  const P = f => fs.readFileSync(path.join(ROOT, 'prices', f), 'utf8'), m = P('must-v110.mjs'), v = P('prices-v83.js'); assert.match(m, /if \(!wanted\(\)\)/); assert.doesNotMatch(m.replace(/\/\*[^]*?\*\//g, ''), /fetch\(|sendBeacon|XMLHttp/); assert.doesNotMatch(m, /^import /m); assert.equal((v.match(/data-fp-must=/g) || []).length, 2);
  assert.doesNotMatch(P('index.html'), /γλουτένη|data-fp-must/, 'nothing of it in the page that is sent to everyone'); assert.ok(fs.existsSync(path.join(ROOT, 'prices/must-v110.mjs')), 'prices/must-v110.mjs exists and is cached on demand when /prices/ opens'); assert.match(P('swaps-ui-v88.js'), /foodscan:family:v1/);
  const r = read('fs-report-v119.js'); assert.match(r, /must = sharedWarn\(e\)/); assert.match(r, /ut\(t, must\.h/); assert.match(r, /function Ae\(e, o, n\) \{ let must = sharedWarn\(e\); if \(must\)/); assert.match(read('fs-product-v119.js'), /sharedWarn\(p\)\?\.h/); const c = read('chunk-AMKGV521-v119.js'); assert.match(c, /sharedWarn\(col\.product\)/); assert.ok(c.indexOf('data-must') > 0 && c.indexOf('data-must') < c.indexOf('${Q(t.left)}'), 'the comparison page says it before the two letters'); assert.match(c, /if\(win&&!mustOpen\(col\.product\)\)/);
});
test('every list of foods with letters uses it', () => {
  assert.equal((read('fs-list-v119.js').match(/fillFlags\(box, signal\)/g) || []).length, 2, 'also when the list is empty: the usual foods stand there');
  for (const [f, re, n] of [['fs-search-v119.js', /flag: rowLine\(p\)/g, 1], ['fs-home-v119.js', /flag: rowLine\(h\.product\)|flagSlot\(p\.barcode\)/g, 2], ['fs-list-v119.js', /flag: rowLine\(h\.product\)/g, 2], ['fs-usual-v119.js', /flagSlot\(b\.code\)/g, 1], ['fs-day-v119.js', /freshFlag\(foodOf\(e\.ref\)\)\}<\/span>` : flagSlot\(e\.ref\)/g, 1]]) assert.equal((read(f).match(re) || []).length, n, f);
  for (const f of ['fs-search-v119.js', 'fs-home-v119.js', 'fs-list-v119.js']) assert.equal((read(f).match(/packRow\((?!p, \{ sub)/g) || []).length, (read(f).match(/packRow\([^\n]{0,40}flag:/g) || []).length, f);
});
test('portions and "I had it" are not beside such a food; an amount can still be written in the day', () => {
  const p = read('fs-product-v119.js'), ui = read('fs-ui-v119.js'); for (const l of p.split('\n').filter(l => l.includes('data-act="n:eat"'))) assert.match(l, /\$\{(?:silent\(x\)|no) \? '' : html`<button[^>]*data-act="n:eat"/);
  for (const l of p.split('\n').filter(l => l.includes('class="n-ports"'))) assert.match(l, /\$\{(?:quiet|no) \? raw\('hidden'\) : ''\}/); assert.match(read('fs-v119.css'), /\.n-ports\[hidden\]\{display:none\}/, 'display:flex would show a hidden group'); assert.match(ui, /const opts = quiet \? \[\] : f \?/); assert.match(read('fs-day-v119.js'), /\(v \|\| !silent\(p\)\)/);
});
test('the explanation sheets leave out every amount a day', async () => {
  const P = await import('../assets/fs-product-v119.js'), I = await import('../assets/fs-ingredients-v119.js'), K = await import('../assets/fs-know-v119.mjs'), src = read('fs-product-v119.js'), learn = src.slice(src.indexOf('export function learn('), src.indexOf('/* ---- the screen ---- */'));
  assert.match(learn, /\$\{quiet \? '' : html`<p>\$\{why\}<\/p>`\}/); assert.match(learn, /!quiet && t && v <= t\[1\]/); assert.match(learn, /!quiet && child/); assert.ok(P.learn);
  for (const t of ['WHO: less than 5 g of salt a day, just under a teaspoon.', 'ΠΟΥ: κάτω από 5 g αλάτι τη μέρα, λίγο λιγότερο από ένα κουταλάκι.']) assert.equal(I.noAmounts(t), ''); assert.ok(K.explain);
});
test('the full report: the line beside the letter, no portion card, no good sound, choices for everyone at home', () => {
  const r = read('fs-report-v119.js'); assert.match(r, /silent\(r\) \? h `<p class="banner banner--warn" role="status" data-must>/); assert.match(r, /silent\(r\) \? "" : h `<div id="portion">/); assert.match(r, /jt\(silent\(r\) \? "" : f\.grade/); assert.match(read('chunk-I3TRV521-v119.js'), /o = !silent\(a\) && \["g", "ml"\]/, 'no column per serving'); assert.equal((r.match(/homeRules\(\)/g) || []).length, 2);
  setMe({ avoids: ['milk'], diet: 'vegetarian' }); home([{ id: 'p1', name: 'Ε', needs: [], avoids: ['gluten'], diet: 'vegan' }]); const h = M.homeRules(); assert.deepEqual([...h.avoids].sort(), ['gluten', 'milk']); assert.equal(h.diet, 'vegan'); assert.equal(h.country, ST.profile().country); home([]); setMe({ avoids: [], diet: 'none' }); assert.equal(M.homeRules().diet, 'none');
});
test('a food with a warning always has the amount 100, also when one serving is exactly 100 g', () => {
  const lost = ALL.filter(f => !C.portions(f.p).some(o => o.kind === 'hundred')); assert.ok(lost.length > 0, 'such foods exist, so it may not be picked out of portions()');
  for (const f of ALL) assert.deepEqual(C.hundred(f.p), [{ kind: 'hundred', amount: 100, unit: f.p.basis === 'ml' ? 'ml' : 'g' }]);
  assert.match(read('fs-product-v119.js'), /opts = quiet \? hundred\(p\) : portions\(p\)/); for (const n of ['fs-product-v119.js', 'fs-ui-v119.js', 'fs-day-v119.js', 'fs-report-v119.js']) assert.doesNotMatch(read(n), /portions\([^)]*\)\.f(ilter|ind)\(/, n);
});
