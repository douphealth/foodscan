/* 112.0.2: a barcode typed by hand, on the first page, in the search, on the camera screen and on the page of a wrong number: one rule, one plain answer. */
import { j as fits } from './chunk-6K6QREZY-v119.js';
import { s } from './fs-ui-v119.js';
/** the digits of what was typed when it is a number and nothing else; spaces and hyphens, as printed under the bars, are fine. '' for words */
export const typed = v => { const d = String(v ?? '').replace(/[\s\-\u2010-\u2013]/g, ''); return /^\d+$/.test(d) ? d : ''; };
/** the length of a barcode: 8, 12, 13 or 14 digits */
export const long = d => /^(\d{8}|\d{12,14})$/.test(d);
/** '' when the number can be a barcode, else what to do, in plain words */
export const wrongDigits = d => long(d) ? fits(d) ? '' : s('One of the digits looks wrong. Compare them with the ones under the bars.', 'Κάποιο ψηφίο μοιάζει λάθος. Σύγκρινέ τα με αυτά κάτω από τις γραμμές.')
  : d ? s('Digits so far: {n}. A barcode has 8, 12, 13 or 14, under the bars.', 'Ψηφία ως τώρα: {n}. Ο κωδικός έχει 8, 12, 13 ή 14, κάτω από τις γραμμές.', { n: d.length }) : s('Type the numbers under the bars.', 'Γράψε τους αριθμούς κάτω από τις γραμμές.');
