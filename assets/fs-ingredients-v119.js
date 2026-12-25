/* What is inside, how it was made, and how it stands beside others of its kind. Three facts, each on its own: none of them enters the Nutri-Score letter and none is added up into a mark of ours. */
import { html, u, s, on, icon, sheet, num, NAME, grams, listWords, known, brandOf } from './fs-ui-v119.js';
import { pieces, explain, meaning, additivesOf } from './fs-know-v119.mjs';
import { NOVA, FAMILY, familyOf } from './fs-facts-v119.mjs';
import { MARKS } from './fs-kinds-v119.mjs';
import { profile } from './fs-store-v119.mjs';
import { finite } from './fs-core-v119.mjs';
import { silent } from './fs-must-v119.mjs';
let quiet = false;
import { b as lang } from './chunk-6K6QREZY-v119.js';

const el = () => lang() === 'el', ext = (href, t) => html`<a href="${href}" target="_blank" rel="noopener noreferrer">${t} ${icon('external', 14)}</a>`;
/* for a food that somebody at home must not eat, sentences with an amount a day are left out; every other sentence ("not for people with ...") stays */
const DAYLY = /τη μέρα|ημερήσι|συχνά|\ba day\b|\bdaily\b|\boften\b/i;
export const noAmounts = t => String(t || '').split(/(?<=\.)\s+/).filter(x => !DAYLY.test(x)).join(' ');
/* how sure: three steps, always with the words */
const STEP = { strong: 3, amount: 3, advice: 3, food: 0, open: 1, listed: 2 };
function word(m, raw) {
  const e = explain(m, el());
  if (!e.known) return sheet(raw || e.name, html`<p>${e.name && /^E\d/.test(e.name) ? u('{n} is not in our list yet.', 'Το {n} δεν είναι ακόμα στη λίστα μας.', { n: e.name }) : u('We do not know this one yet, so we say nothing about it.', 'Αυτό δεν το ξέρουμε ακόμα, οπότε δεν λέμε τίποτα γι’ αυτό.')}</p><p class="d-sub">${u('Not known does not mean bad, and it does not mean good.', 'Άγνωστο δεν σημαίνει κακό, ούτε καλό.')}</p>`);
  if (quiet) { e.said = noAmounts(e.said) || s('For this food read the pack first.', 'Γι’ αυτό το τρόφιμο διάβασε πρώτα τη συσκευασία.'); e.note = noAmounts(e.note); e.why = noAmounts(e.why); }
  const mine = e.allergen && profile().avoids.includes(e.allergen), n = STEP[e.sure] || 0;
  sheet(e.name, html`<div class="d-know">${e.tag || e.why ? html`<p class="d-know__t">${e.tag ? html`<b>${e.tag}</b>` : ''}<span>${e.tag ? e.what : ''}</span></p>` : ''}
    ${mine ? html`<p class="d-one d-t-stop">${icon('x', 22)}<b>${u('You avoid this: {w}', 'Το αποφεύγεις: {w}', { w: listWords([e.allergen]) })}</b></p>` : ''}
    <p>${e.why || e.what}</p>${e.note && !e.note.startsWith('EFSA') ? html`<p>${e.note}</p>` : ''}
    <section><h3>${u('What official bodies say', 'Τι λένε οι επίσημοι φορείς')}</h3><p>${e.said}</p>${e.note?.startsWith('EFSA') ? html`<p>${e.note}</p>` : ''}${e.adi && e.adi < 1000 && !quiet ? html`<p class="d-sub">${u('For a person of 70 kg that is {a} a day, every day of a life.', 'Για άνθρωπο 70 κιλών είναι {a} τη μέρα, κάθε μέρα σε όλη τη ζωή.', { a: e.adi * 70 >= 1000 ? num(e.adi * 70 / 1000, 1) + ' g' : num(e.adi * 70, 0) + ' mg' })} ${u('The label does not say how much is inside.', 'Η ετικέτα δεν γράφει πόσο έχει μέσα.')}</p>` : ''}
    ${e.sureWord ? html`<p class="d-sure">${n ? html`<span aria-hidden="true">${[1, 2, 3].map(i => html`<i class="${i <= n ? 'is-on' : ''}"></i>`)}</span>` : ''}${e.sureWord}</p>` : ''}</section>
    ${e.links.length ? html`<p class="n-src">${e.links.map(([h, who]) => ext(h, who))}</p>` : ''}</div>`);
}
on('i:word', b => { const p = known(b.dataset.ref), x = p && pieces(p.ingredients)[Number(b.dataset.arg)]; if (x) word(x.m || meaning(x.s), x.s); });
on('i:add', b => word(meaning(b.dataset.arg) || { t: '?', asked: b.dataset.arg }, b.dataset.arg));
on('i:nova', b => { const N = NOVA(), g = Number(b.dataset.arg); sheet(u('How it was made', 'Πώς φτιάχτηκε'), html`<div class="d-know"><ol class="d-nova">${[1, 2, 3, 4].map(i => html`<li class="${i === g ? 'is-me' : ''}"><b>${i}</b><span><b>${N[i][0]}</b>${N[i][1]}</span></li>`)}</ol>
    <p>${u('NOVA sorts foods by how they are made, not by what they do to you. Studies link a lot of ultra-processed food with worse health; why, and for which foods, is still being studied.', 'Το NOVA χωρίζει τα τρόφιμα από το πώς φτιάχτηκαν, όχι από το τι σου κάνουν. Μελέτες συνδέουν το πολύ υπερεπεξεργασμένο φαγητό με χειρότερη υγεία· το γιατί, και για ποια τρόφιμα, ακόμα μελετάται.')} ${u('A wholemeal sliced bread can be in group 4 and still be a good choice.', 'Ένα ψωμί του τοστ ολικής μπορεί να είναι στην ομάδα 4 και να είναι καλή επιλογή.')}</p>
    <p class="d-sub">${u('Open Food Facts works the group out from the ingredient list and calls it experimental. It does not change the grade.', 'Την ομάδα τη βγάζει το Open Food Facts από τη λίστα συστατικών και τη λέει πειραματική. Δεν αλλάζει τον βαθμό.')}</p><p class="n-src">${ext('https://world.openfoodfacts.org/nova', 'Open Food Facts, NOVA')}</p></div>`); });

/** The ingredient list as printed, every word we know can be touched. */
export function inside(p) {
  quiet = silent(p);
  const list = pieces(p.ingredients), adds = additivesOf(p), g = Number(p.nova) || 0, N = NOVA(), n = list.filter(x => x.w).length;
  return html`<section class="d-in" aria-labelledby="in-h"><h2 id="in-h">${u('What is inside', 'Τι έχει μέσα')}</h2>
    ${n ? html`<p class="d-in__l">${list.map((x, i) => x.w && x.s.length <= 60 ? html`<button type="button" class="${x.m && x.m.t !== '?' ? x.m.t === 'e' || x.m.t === 'c' ? 'is-add' : '' : 'is-un'}" data-act="i:word" data-arg="${i}" data-ref="${p.barcode}">${x.s}</button>` : x.s)}</p><p class="d-sub">${u('In order of weight: the first is the most. Touch a word.', 'Με σειρά βάρους: το πρώτο είναι το περισσότερο. Άγγιξε μια λέξη.')}</p>` : html`<p class="d-sub">${u('Its record has no ingredient list. It is on the pack.', 'Τα στοιχεία του δεν έχουν λίστα συστατικών. Είναι στη συσκευασία.')}</p>`}
    <div class="d-two"><button type="button" class="d-fact" data-act="i:nova" data-arg="${g}"><small>${u('How it was made', 'Πώς φτιάχτηκε')}</small><b>${g ? N[g][0] : u('Not known', 'Άγνωστο')}</b><span class="d-dots4" aria-hidden="true">${[1, 2, 3, 4].map(i => html`<i class="${i <= g ? 'is-on' : ''}"></i>`)}</span></button>
      <div class="d-fact"><small>${u('Additives', 'Πρόσθετα')}</small><b>${adds.length ? num(adds.length) : n ? u('None in the list', 'Κανένα στη λίστα') : u('Not known', 'Άγνωστο')}</b>${adds.length ? html`<span class="d-adds">${adds.slice(0, 9).map(a => html`<button type="button" data-act="i:add" data-arg="${a.asked}">${a.asked}</button>`)}${adds.length > 9 ? html`<em>+${adds.length - 9}</em>` : ''}</span>` : ''}</div></div>
    <p class="d-sub">${u('These two stand beside the grade. They do not change it.', 'Αυτά τα δύο στέκονται δίπλα στον βαθμό. Δεν τον αλλάζουν.')}</p></section>`;
}
/** How many out of ten foods of the same kind have less of it; from the Greek catalogue, foods with strange numbers left out (tools/family-marks.mjs). */
export function place(family, basis, k, v) { const m = MARKS[family]; if (!m || m.basis !== (basis === 'ml' ? 'ml' : 'g') || !m[k] || !finite(v)) return null; const q = m[k]; let i = 0; while (i < q.length && v > q[i]) i++; return { less: i, n: m.n }; }
export function beside(p, skip = []) {
  const f = familyOf(p), rows = ['sugars', 'salt', 'saturatedFat', 'fiber'].filter(k => !skip.includes(k)).map(k => [k, place(f, p.basis, k, p.nutrition?.[k])]).filter(x => x[1]); if (rows.length < 2) return '';
  return html`<section class="d-by" aria-labelledby="by-h"><h2 id="by-h">${u('Beside others of its kind', 'Δίπλα στα όμοιά του')}</h2><ul>${rows.map(([k, r]) => { const at = Math.min(9, r.less), good = k === 'fiber' ? at >= 6 : at <= 3, bad = k === 'fiber' ? at <= 1 : at >= 7, W = k === 'fiber' ? at >= 5 ? u('more than {n} in 10', 'περισσότερες από {n} στα 10', { n: at }) : u('fewer than {n} in 10', 'λιγότερες από {n} στα 10', { n: 9 - at }) : at >= 5 ? u('more than {n} in 10', 'περισσότερο από {n} στα 10', { n: at }) : u('less than {n} in 10', 'λιγότερο από {n} στα 10', { n: 9 - at }); return html`<li><b>${NAME(k)}</b><span class="d-ten ${good ? 'is-good' : bad ? 'is-bad' : ''}" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => html`<i class="${i === at ? 'is-me' : ''}"></i>`)}</span><small>${W}</small></li>`; })}</ul><p class="d-sub">${u('Against {n} foods in the Greek catalogue: {f}. From the least to the most.', 'Απέναντι σε {n} τρόφιμα του ελληνικού καταλόγου: {f}. Από το λιγότερο στο περισσότερο.', { n: num(rows[0][1].n), f: FAMILY(f).toLowerCase() })}</p></section>`;
}
export { grams, s, brandOf };
