#!/usr/bin/env node
/** The three files that the other branch also changed: only these small replacements, each must be found exactly once. Nothing is written when one is not found.
 *   node merge-small-edits.mjs <app folder>          look only
 *   node merge-small-edits.mjs <app folder> --write  write */
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2], write = process.argv.includes('--write'); if (!root) { console.log('node merge-small-edits.mjs <app folder> [--write]'); process.exit(2); }
const EDITS = {
  'assets/fs-product-v119.js': [
    ['whyNone, choiceWord, notThis,', 'whyNone, choiceWord, choiceLine, notThis,'],
    ['class="gc-swap ${o.step === \'small\' || o.similar ? \'is-small\' : \'\'}"', 'class="gc-swap ${o.step !== \'clear\' || o.similar ? \'is-small\' : \'\'}"'],
    ['<small>${betterWord(o)}</small>', '<small>${o.instead ? choiceLine(o) : betterWord(o)}</small>'],
    ["is-better ${l[0].step === 'small' || l[0].similar ? 'is-small' : ''}", "is-better ${l[0].step !== 'clear' || l[0].similar ? 'is-small' : ''}"],
    ['if (r.offers.length) pick(r.offers); else paint(box,', 'const l = r.offers.length ? r.offers : r.instead || []; if (l.length) pick(l); else paint(box,'],
    ['${st.alt ? `. ${s(\'Better\', \'Καλύτερο\')}', '${st.alt && !st.alt.instead ? `. ${s(\'Better\', \'Καλύτερο\')}']
  ],
  'assets/fs-scan-v119.js': [
    ['import { choice, whyNone, choiceWord, warm }', 'import { choice, whyNone, choiceLine, warm }'],
    [": choiceWord(x.alt)}", ": choiceLine(x.alt)}"],
    ['x.alt = r.offers[0] || null;', 'x.alt = r.offers[0] || r.instead?.[0] || null;']
  ],
  'assets/fs-words-v119.mjs': [['  "Similar, better letter": [', `  "We checked {n} foods of its kind: none is clearly better and easy to find.": ["Nous avons vérifié {n} produits de ce type : aucun n’est nettement meilleur et facile à trouver.","Wir haben {n} Produkte dieser Art geprüft: Keines ist deutlich besser und leicht zu finden.","Hemos revisado {n} productos de su tipo: ninguno es claramente mejor y fácil de encontrar.","Abbiamo controllato {n} prodotti di questo tipo: nessuno è chiaramente migliore e facile da trovare."],
  "No clearly better one of this kind that is easy to find.": ["Pas de produit de ce type nettement meilleur et facile à trouver.","Kein deutlich besseres Produkt dieser Art, das leicht zu finden ist.","Ninguno de su tipo claramente mejor y fácil de encontrar.","Nessun prodotto di questo tipo chiaramente migliore e facile da trovare."],
  "No clearly better one of this kind.": ["Rien de nettement meilleur dans ce type.","Nichts deutlich Besseres dieser Art.","Nada claramente mejor de su tipo.","Niente di chiaramente migliore di questo tipo."],
  "Try only nuts": ["Essaie juste des noix","Probier nur Nüsse","Prueba solo frutos secos","Prova solo frutta secca"],
  "Try another kind": ["Essaie un autre type","Probier eine andere Art","Prueba otro tipo","Prova un altro tipo"],
  "Same letter, a little better": ["Même lettre, un peu mieux","Gleicher Buchstabe, etwas besser","Misma letra, un poco mejor","Stessa lettera, un po’ meglio"],
  "Similar, better letter": [`]]
};
let bad = 0; const out = {};
for (const [f, list] of Object.entries(EDITS)) {
  const p = path.join(root, f), raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let t = raw.replace(/\r\n/g, '\n');
  for (const [a, b] of list) { if (t.includes(b)) { console.log('already there:', f, a.slice(0, 50)); continue; } const n = t.split(a).length - 1; if (n !== 1) { bad = 1; console.log(`NOT FOUND ONCE (${n}):`, f, a.slice(0, 80)); continue; } t = t.replace(a, () => b); }
  out[p] = crlf ? t.replace(/\n/g, '\r\n') : t; console.log('checked', f);
}
if (bad) { console.log('nothing written'); process.exit(1); } if (write) for (const [p, t] of Object.entries(out)) fs.writeFileSync(p, t); console.log(write ? 'written' : 'fits; add --write to write');
