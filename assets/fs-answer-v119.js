/* The first line about one food, for the visitor and for everyone at home, in the same words on every screen: product page, scan, list, search, history, day, full report. Small on purpose: the first screen loads it. */
import { o as check, foundIn } from './chunk-TTXUOT36-v119.js';
import { html, s, u, icon, paint, known, know, listWords, orWords, twoWords, GRADE_WORD, assess, NAME } from './fs-ui-v119.js';
import { ROWS, missingWords, record, doubtWords } from './fs-facts-v119.mjs';
import { judge, isOpen, finite } from './fs-core-v119.mjs';
import { clashes } from './fs-shelf-v119.mjs';
import { me, profile } from './fs-store-v119.mjs';
import { openFor, atHome, rulesOf, silent, anyMust } from './fs-must-v119.mjs';
export const LETTER = g => ({ A: s('Nutri-Score A, the best of five.', 'Nutri-Score A, ο καλύτερος από τους πέντε.'), B: s('Nutri-Score B, second best of five.', 'Nutri-Score B, ο δεύτερος καλύτερος από τους πέντε.'), C: s('Nutri-Score C, in the middle.', 'Nutri-Score C, στη μέση.'), D: s('Nutri-Score D, second lowest of five.', 'Nutri-Score D, ο δεύτερος πιο χαμηλός.'), E: s('Nutri-Score E, the lowest of five.', 'Nutri-Score E, ο πιο χαμηλός από τους πέντε.') })[g] || '';
const DIET = d => ({ vegetarian: s('vegetarian', 'χορτοφαγικό'), vegan: s('vegan', 'βίγκαν') })[d] || '';
const gapWhy = (p, open) => [String(p?.ingredients || '').trim() ? s('Its record is not enough for a sure answer.', 'Τα στοιχεία του δεν φτάνουν για σίγουρη απάντηση.') : s('Its record has no ingredient list.', 'Τα στοιχεία του δεν έχουν λίστα συστατικών.'), open.avoids.length > 2 ? s('Not known: {w}.', 'Άγνωστο: {w}.', { w: listWords(open.avoids) }) : '', open.avoids.length && open.diet !== 'none' ? s('We do not know if it is {diet}.', 'Δεν ξέρουμε αν είναι {diet}.', { diet: DIET(open.diet) }) : ''].filter(Boolean).join(' ');
/** The record names none of what is avoided. That is no yes: the line says what the record does not name, and to look at the pack. */
export const packLine = (avoids, diet = 'none', home = false) => avoids.length > 2 || (avoids.length && diet !== 'none') ? (home ? s('It lists nothing that you avoid at home. Check the pack too.', 'Δεν γράφει κάτι που αποφεύγετε στο σπίτι. Κοίτα και τη συσκευασία.') : s('It lists nothing you avoid. Check the pack too.', 'Δεν γράφει κάτι που αποφεύγεις. Κοίτα και τη συσκευασία.'))
  : avoids.length ? s('It does not list {w}. Check the pack too.', 'Δεν γράφει {w}. Κοίτα και τη συσκευασία.', { w: orWords(avoids) }) : s('It lists nothing that is not {w}. Check the pack too.', 'Δεν γράφει κάτι που δεν είναι {w}. Κοίτα και τη συσκευασία.', { w: DIET(diet) });
/** What may be there as traces, or is not known, beside something that was found: all are named. */
const also = ({ open: o, traces = [], state }) => [state === 'hit' && traces.length ? s('May contain traces of {what}', 'Μπορεί να έχει ίχνη: {what}', { what: listWords(traces.map(t => t.key)) }) + '.' : '', o.avoids.length ? s('Not known: {w}.', 'Άγνωστο: {w}.', { w: listWords(o.avoids) }) : '', o.diet !== 'none' ? s('We do not know if it is {diet}.', 'Δεν ξέρουμε αν είναι {diet}.', { diet: DIET(o.diet) }) : ''].filter(Boolean).join(' ');
/** The food itself as a fact, never how often or how much. */
const quality = (v, p, person) => /^grade/.test(v.head) ? LETTER(v.head.slice(-1)) : headline(v, p, person)[0] + '.';
/** What the screen says first. When the food has, may have, or may silently have something that anyone at home must not eat, that is the first line and `must` is true:
 *  then nothing on the screen speaks of how often or how much. When such a setting exists and the record names none of it, `pack` is true: packLine() is the title and the quality stands second. Otherwise it is the ordinary headline. */
export function answer(v, p, person = me()) {
  if (isOpen(v.label)) { const [h, sub] = headline(v, p, person); return { must: true, mine: true, tone: v.tone, h, sub, also: v.label.state === 'unknown' ? '' : also(v.label) }; }
  const l = openFor(p).filter(x => x.person); if (!l.length) {
    const set = atHome(p); if (set.length) { const r = set.map(x => rulesOf(x.person)), k = [...new Set(r.flatMap(x => x.avoids))], d = r.some(x => x.diet === 'vegan') ? 'vegan' : r.find(x => x.diet !== 'none')?.diet || 'none', home = set.some(x => x.person); return { must: false, pack: true, tone: 'ok', h: packLine(k, d, home), sub: [quality(v, p, person), home && k.length > 2 ? s('We did not find {w} in its record.', 'Δεν βρήκαμε στα στοιχεία του: {w}.', { w: listWords(k) }) : ''].filter(Boolean).join(' ') }; }
    const [h, sub] = headline(v, p, person); return { must: false, tone: bareLetter(v, p) ? 'unknown' : v.tone, h, sub }; }
  const by = k => l.filter(x => x.label.state === k), hit = by('hit'), tr = by('traces'), un = by('unknown'), names = a => a.map(x => x.person.name).join(', '), say = [];
  if (hit.length) { const k = [...new Set(hit.flatMap(x => x.label.hits.filter(h => h.kind !== 'diet' || h.key === 'milk').map(h => h.key)))]; say.push((hit.length > 2 ? s('Not for {n} of you.', 'Όχι για {n} από εσάς.', { n: hit.length }) : s('Not for: {n}.', 'Όχι για: {n}.', { n: names(hit) })) + ' ' + (k.length ? s('Has {w}.', 'Έχει {w}.', { w: twoWords(k) }) : s('Does not fit the diet.', 'Δεν ταιριάζει στη διατροφή.'))); }
  if (tr.length) say.push(s('{n}: may contain traces of {w}. Read the pack.', '{n}: μπορεί να έχει ίχνη: {w}. Διάβασε τη συσκευασία.', { n: tr.length > 2 ? s('{n} of you', '{n} από εσάς', { n: tr.length }) : names(tr), w: twoWords([...new Set(tr.flatMap(x => x.label.traces.map(h => h.key)))]) }));
  if (un.length) { const o = un[0].label.open, one = un.length === 1, n = un.length > 2 ? s('{n} of you', '{n} από εσάς', { n: un.length }) : names(un); say.push(one && o.avoids.length && o.avoids.length < 3 ? s('{n}: I do not know if it has {w}. Read the pack.', '{n}: δεν ξέρω αν έχει {w}. Διάβασε τη συσκευασία.', { n, w: orWords(o.avoids) }) : one && !o.avoids.length ? s('{n}: I do not know if it is {w}. Read the pack.', '{n}: δεν ξέρω αν είναι {w}. Διάβασε τη συσκευασία.', { n, w: DIET(o.diet) }) : s('{n}: I do not know if it suits. Read the pack.', '{n}: δεν ξέρω αν κάνει. Διάβασε τη συσκευασία.', { n })); }
  const f = [...hit, ...tr].map(x => x.label), o = f.map(x => x.open), gap = also({ state: hit.length ? 'hit' : '', traces: [...new Map(hit.flatMap(x => x.label.traces).map(t => [t.key, t])).values()], open: { avoids: [...new Set(o.flatMap(x => x.avoids))], diet: o.find(x => x.diet === 'vegan')?.diet || o.find(x => x.diet !== 'none')?.diet || 'none' } }); if (gap) say.push(gap);
  const own = quality(v, p, person);
  return { must: true, mine: false, tone: hit.length ? 'stop' : tr.length ? 'care' : 'unknown', h: say[0], also: say.slice(1).join(' '), sub: [...say.slice(1), s('For you: {w}', 'Για σένα: {w}', { w: own })].join(' ') };
}
/** For one person's own sheet. */
export function forPerson(v, p, x = null) {
  const rules = rulesOf(x), person = x || me();
  if (v.label.state === 'nohit') return [packLine(rules.avoids, rules.diet), quality(v, p, person)];
  if (anyMust() && !isOpen(v.label) && /^grade/.test(v.head)) return [`Nutri-Score ${v.head.slice(-1)}`, LETTER(v.head.slice(-1))];
  return headline(v, p, person, x?.name || '');
}
/** One line for a list row. */
export const warnLine = p => { const a = answer(judge({ product: p, check: check(p, profile()), me: me() }), p); return { h: a.also ? a.h.replace(/\.?$/, '. ') + a.also : a.h, stop: a.tone === 'stop' }; };
/** Why a food has no letter: 'scope' (this kind never gets one), 'none' (no numbers at all), 'numbers' (some are missing), 'range' (two letters are possible), 'kind' (every number is there, the kind of food is not). */
export function lacking(p) {
  const a = assess(p), n = ROWS.filter(k => finite(p?.nutrition?.[k])).length; if (a.status === 'exempt' || (p?.categories || []).some(c => /^en:(baby-|infant|dietary-supplements|bodybuilding|protein-powders|pet-)/.test(c))) return 'scope';
  return !n ? 'none' : Array.isArray(a.range) && a.range.length === 2 && a.range.every(x => /^[A-E]$/.test(x)) ? 'range' : n < ROWS.length ? 'numbers' : 'kind';
}
/** A letter from the source and not one number to show for it, or numbers that contradict each other. */
export const bareLetter = (v, p) => /^grade/.test(v.head) && (clashes(p).length > 0 || !ROWS.some(k => finite(p?.nutrition?.[k])));
const noLetter = p => { const h = s('It has no grade yet', 'Δεν έχει βαθμό ακόμα'); switch (lacking(p)) {
  case 'scope': return [u('This kind of food gets no letter', 'Αυτό το είδος δεν παίρνει γράμμα'), u('Nutri-Score is not made for it. Read the pack.', 'Το Nutri-Score δεν είναι γι’ αυτό. Διάβασε τη συσκευασία.')];
  case 'range': { const [a, b] = assess(p).range; return [u('{a} or {b}', '{a} ή {b}', { a, b }), u('Its record is not enough to say which one.', 'Τα στοιχεία του δεν φτάνουν για να πούμε ποιο.')]; }
  case 'numbers': return [h, u('Not in its record: {w}. It is on the pack.', 'Λείπει από τα στοιχεία του: {w}. Είναι στη συσκευασία.', { w: missingWords({ ...record(p), ingredients: true }) })];
  case 'kind': return [h, u('All its numbers are here. Only the kind of food is missing.', 'Οι αριθμοί του υπάρχουν όλοι. Λείπει μόνο τι είδος είναι.')];
  default: return [h, s('Take a photo of the label and we will work it out.', 'Φωτογράφισε την ετικέτα και τον βρίσκουμε.')]; } };
/* which word of the ingredient list it was */
const which = (p, keys) => { const w = [...new Set((keys || []).flatMap(k => foundIn(p, k).slice(0, 2)))].slice(0, 3); return w.length ? u('Its ingredient list says: {w}.', 'Στα συστατικά του γράφει: {w}.', { w: w.join(', ') }) : ''; };
export function headline(v, p, person = me(), name = '') {
  const child = person.needs.includes('child'), who = name ? u('for {name}', 'για: {name}', { name }) : child ? s('for a child', 'για παιδί') : s('for you', 'για σένα'), what = v.vars.keys ? twoWords(v.vars.keys) : '';
  const more = l => l?.length > 2 ? ' ' + s('In its record: {w}.', 'Στα στοιχεία του: {w}.', { w: listWords(l) }) : '';
  const rest = also(v.label), and = rest ? ' ' + rest : '';
  switch (v.head) {
    case 'stopAllergen': return [s('Contains {what}. Not for you.', 'Περιέχει {what}. Όχι για σένα.', { what }), (which(p, v.vars.keys) || s('That is what the product record says.', 'Έτσι γράφουν τα στοιχεία του προϊόντος.')) + more(v.vars.keys) + and];
    case 'stopDiet': return [s('Does not fit your diet', 'Δεν ταιριάζει στη διατροφή σου'), s('Going by its recorded ingredients.', 'Σύμφωνα με τα συστατικά του.') + and];
    case 'stopWish': return [s('Has {what}, which you avoid', 'Έχει {what}, που αποφεύγεις', { what }), (which(p, v.vars.keys) || s('You asked us to tell you.', 'Μας ζήτησες να σου το λέμε.')) + and];
    case 'traces': return [s('May contain traces of {what}', 'Μπορεί να έχει ίχνη: {what}', { what }), s('Read the package before you decide.', 'Διάβασε τη συσκευασία πριν αποφασίσεις.') + and];
    case 'notKnown': { const o = v.label.open, k = o.avoids; return [k.length > 2 ? (name ? s('I do not know if it has something {n} avoids. Read the pack.', 'Δεν ξέρω αν έχει κάτι από όσα δεν κάνουν για: {n}. Διάβασε τη συσκευασία.', { n: name }) : s('I do not know if it has something you avoid. Read the pack.', 'Δεν ξέρω αν έχει κάτι που αποφεύγεις. Διάβασε τη συσκευασία.')) : k.length ? s('I do not know if it has {w}. Read the pack.', 'Δεν ξέρω αν έχει {w}. Διάβασε τη συσκευασία.', { w: orWords(k) }) : s('I do not know if it is {w}. Read the pack.', 'Δεν ξέρω αν είναι {w}. Διάβασε τη συσκευασία.', { w: DIET(o.diet) }), gapWhy(p, o)]; }
    case 'careSalt': return [s('Too much salt {who}', 'Πολύ αλάτι {who}', { who }), v.vars.good ? s('Its overall grade is good, but the salt is high.', 'Ο γενικός βαθμός του είναι καλός, αλλά το αλάτι του είναι πολύ.') : s('You asked us to watch the salt.', 'Μας ζήτησες να προσέχουμε το αλάτι.')];
    case 'careSugar': return [s('Too much sugar {who}', 'Πολλή ζάχαρη {who}', { who }), v.own ? s('Part of it is the food’s own sugar. It still counts for blood sugar.', 'Μέρος της είναι του ίδιου του τροφίμου. Μετράει όμως στο σάκχαρο.') : s('You asked us to watch the sugar.', 'Μας ζήτησες να προσέχουμε τη ζάχαρη.')];
    case 'careFat': return [u('Too much saturated fat {who}', 'Πολλά κορεσμένα λιπαρά {who}', { who }), v.vars.good ? u('Its overall grade is good, but it has a lot of saturated fat, the one that raises cholesterol.', 'Ο γενικός βαθμός του είναι καλός, αλλά έχει πολλά κορεσμένα: αυτά ανεβάζουν τη χοληστερίνη.') : u('That is the fat that raises cholesterol. You asked us to watch it.', 'Είναι τα λιπαρά που ανεβάζουν τη χοληστερίνη. Μας ζήτησες να τα προσέχουμε.')];
    case 'careMany': return [u('High in {w}', 'Έχει πολύ: {w}', { w: v.vars.high.map(k => NAME(k).toLowerCase()).join(', ') }), name || child ? u('That is what you asked us to watch {who}.', 'Αυτά μας ζήτησες να προσέχουμε {who}.', { who }) : u('That is what you asked us to watch.', 'Αυτά μας ζήτησες να προσέχουμε.')];
    case 'careBoth': return [s('Too much sugar and salt {who}', 'Πολλή ζάχαρη και πολύ αλάτι {who}', { who }), s('You asked us to watch both.', 'Μας ζήτησες να τα προσέχουμε.')];
    case 'held': return [s('We cannot answer for this one', 'Γι’ αυτό δεν μπορούμε να απαντήσουμε'), s('Its numbers contradict each other. Trust the package.', 'Οι αριθμοί του δεν συμφωνούν μεταξύ τους. Εμπιστέψου τη συσκευασία.')];
    case 'noGrade': return noLetter(p);
    // the last guard: with a "must not" setting nobody gets the words of the letter
    default: return v.label.state !== 'none' ? [s('Read the pack', 'Διάβασε τη συσκευασία'), ''] : bareLetter(v, p) ? [u('The source says {g}', 'Η πηγή λέει {g}', { g: v.head.slice(-1) }), clashes(p).length ? doubtWords(clashes(p), p) : u('We have no numbers to show why. Look at the pack.', 'Δεν έχουμε αριθμούς για να δούμε το γιατί. Δες τη συσκευασία.')] : [GRADE_WORD(v.head.slice(-1)), LETTER(v.head.slice(-1))];
  }
}

/* ---- one line beside the letter, wherever a food stands in a row ---- */
export const flagLine = w => html`<small class="d-flag ${w.stop ? 'is-stop' : ''}">${icon('alert', 16)}<span>${w.h}</span></small>`;
const READ = () => html`<small><span class="d-open">${s('Read the pack', 'Διάβασε τη συσκευασία')}</span></small>`;
/** The facts for everyone at home in one sentence or two: what it contains first, then traces, then what is not known. Things found are named; when there is no room the rest is counted.
 *  who: add for whom it is not. fit: how many letters there is room for. The product page has everything in full. */
function facts(p, { who = true, fit = 51 } = {}) {
  const l = openFor(p); if (!l.length) return null;
  const uniq = a => [...new Set(a)], hit = l.filter(x => x.label.state === 'hit'), has = uniq(l.flatMap(x => x.label.hits.filter(h => h.kind !== 'diet' || h.key === 'milk').map(h => h.key))), tr = uniq(l.flatMap(x => x.label.traces.map(h => h.key))).filter(k => !has.includes(k)), un = uniq(l.flatMap(x => x.label.open.avoids)).filter(k => !has.includes(k) && !tr.includes(k)), ds = l.map(x => x.label.open.diet), d = ds.find(x => x === 'vegan') || ds.find(x => x !== 'none') || 'none';
  const n = un.length + (d !== 'none' ? 1 : 0), pack = s('Read the pack', 'Διάβασε τη συσκευασία') + '.', of = p => (p ? p.name : ''), names = a => a.map(x => of(x.person)).join(', '), traceNames = a => s('May contain traces of {what}', 'Μπορεί να έχει ίχνη: {what}', { what: listWords(a).replace(/\s*\([^)]*\)/g, '') }) + '.', notKnown = n ? also({ open: { avoids: un, diet: d } }) : '';
  const count = (t, u) => (t && u ? s('Traces or not known: {n} more.', 'Ίχνη ή άγνωστα: {n} ακόμα.', { n: t + u }) : t ? s('Possible traces: {n} more.', 'Ίσως ίχνη: {n} ακόμα.', { n: t }) : u ? s('Not known: {n} more.', 'Άγνωστα: {n} ακόμα.', { n: u }) : ''), tail = [tr.length ? traceNames(tr) : '', notKnown].filter(Boolean).join(' '), short = count(tr.length, n), j = (...a) => a.filter(Boolean).join(' '), pick = c => c.find(t => t.length <= fit) || c.at(-1), more = k => (k ? s('{n} more: open it.', 'Άλλα {n}: άνοιξέ το.', { n: k }) : '');
  if (hit.length) {
    const own = hit.some(x => !x.person), diet = hit.map(x => rulesOf(x.person).diet).find(x => x !== 'none'), forWhom = !who ? '' : own ? s('Not for you', 'Όχι για σένα') + '.' : hit.length > 2 ? s('Not for {n} of you.', 'Όχι για {n} από εσάς.', { n: hit.length }) : s('Not for: {n}.', 'Όχι για: {n}.', { n: names(hit) });
    const one = k => orWords([k]), full = has.length ? s('Contains {w}.', 'Περιέχει {w}.', { w: listWords(has).replace(/\s*\([^)]*\)/g, '') }) : who ? (own ? s('Does not fit your diet', 'Δεν ταιριάζει στη διατροφή σου') + '.' : s('Does not fit the diet.', 'Δεν ταιριάζει στη διατροφή.')) : s('Not {diet}.', 'Δεν είναι {diet}.', { diet: DIET(diet) }), less = has.length > 1 ? s('Contains {w} and {n} more.', 'Περιέχει {w} και {n} ακόμα.', { w: one(has[0]), n: has.length - 1 }) : full, whom = has.length || !own ? forWhom : '';
    return { stop: true, h: pick([j(full, whom, tail), j(full, whom, short), j(full, tail), j(full, short), j(less, whom, short), j(less, short), j(has.length ? s('Contains {w}.', 'Περιέχει {w}.', { w: one(has[0]) }) : full, more(Math.max(0, has.length - 1) + tr.length + n))]) };
  }
  if (tr.length) return { stop: false, h: pick([j(traceNames(tr), notKnown, pack), j(traceNames(tr), count(0, n), pack), j(traceNames(tr), count(0, n)), j(traceNames(tr.slice(0, 1)), count(tr.length - 1, n)), j(traceNames(tr.slice(0, 1)), more(tr.length - 1 + n))]) };
  const w = l.length === 1 && l[0].person && who ? l[0].person.name : '', ask = un.length && un.length < 3 && d === 'none' ? (w ? s('{n}: I do not know if it has {w}. Read the pack.', '{n}: δεν ξέρω αν έχει {w}. Διάβασε τη συσκευασία.', { n: w, w: orWords(un) }) : s('I do not know if it has {w}. Read the pack.', 'Δεν ξέρω αν έχει {w}. Διάβασε τη συσκευασία.', { w: orWords(un) })) : '';
  return { stop: false, h: pick([ask, j(notKnown, pack), s('Not known: {n}. Read the pack.', 'Άγνωστα: {n}. Διάβασε τη συσκευασία.', { n })].filter(Boolean)) };
}
/** For a row: at most two lines on a screen of 360. */
export const shortWarn = (p, fit) => facts(p, { fit });
/** For a picture or a text that is sent to others: only what the record says, without "for you" and without anybody's name. */
export const sharedWarn = p => facts(p, { who: false, fit: 88 }) || (anyMust() ? { stop: false, plain: true, h: s('Read the pack', 'Διάβασε τη συσκευασία') + '.' } : null);
/** Contains, traces or not known for anyone at home: the warning. Nothing found: read the pack. No such setting: nothing. */
export const rowLine = p => (silent(p) ? flagLine(shortWarn(p)) : anyMust() ? READ() : '');
/** The same for a row that has only the barcode (usual foods, the day). fillFlags() looks the food up on the device; until then the row says to read the pack. */
export const flagSlot = code => (anyMust() ? html`<span class="d-slot" data-flag="${code}">${known(code) ? rowLine(known(code)) : READ()}</span>` : '');
export async function fillFlags(el, signal) {
  if (!anyMust()) return;
  for (const b of el.querySelectorAll('[data-flag]')) { const code = b.dataset.flag; if (known(code)) { paint(b, rowLine(known(code))); continue; } let p = null; try { p = know((await (await import('./fs-fast-v119.mjs')).first(code))?.product); } catch {} if (signal?.aborted) return; if (b.isConnected) paint(b, p ? rowLine(p) : flagLine({ h: s('Not known. Read the pack.', 'Άγνωστο. Διάβασε τη συσκευασία.') })); }
}
/** All of it, for a place with room: the "how much" sheet, the full report, the comparison. */
export const fullLine = p => (silent(p) ? flagLine(warnLine(p)) : rowLine(p));
export const answerIsOpen = silent;
