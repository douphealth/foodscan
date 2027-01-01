/* Three real breakfast cereals per country for the first screen, chosen so that the best one changes with the person.
 * Numbers per 100 g and letters as Open Food Facts reported them on 24 December 2026; a touch opens the food's own screen, which reads the live record.
 * Pictures: Open Food Facts contributors, CC BY-SA, cropped, made smaller and with clean edges (assets/packs, tools/clean-packs.mjs). Fields: code, short name, brand, letter, points, [sugars, salt, saturated fat, protein, fibre, kcal]. */
const ROWS = {
  US: [['0038000214141', 'Frosted Mini-Wheats', 'Kellogg’s', 'B', 2, [20, 0.04, 0, 8.3, 10, 350]], ['0016000170032', 'Cheerios', 'General Mills', 'C', 8, [5.1, 1.22, 1.3, 12.8, 10.3, 359]], ['0041192102110', 'Raisin Bran', 'Kellogg’s', 'D', 11, [28.8, 0.85, 0, 8.5, 11.9, 322]]],
  GB: [['7613287152183', 'Shreddies', 'Nestlé', 'B', 1, [13, 0.72, 0.3, 11, 12, 364]], ['5010029226133', 'Alpen Original', 'Weetabix', 'C', 6, [21, 0.25, 0.9, 11, 7.7, 374]], ['5059319030517', 'Corn Flakes', 'Kellogg’s', 'D', 11, [8, 1.1, 0.2, 7, 3, 378]]],
  DE: [['20159917', 'Corn Flakes', 'Crownfield', 'A', 0, [3, 0.78, 0.6, 8, 8, 386]], ['4056489296805', 'Bio Crunchy Müsli', 'Crownfield', 'C', 7, [14, 0.2, 4.2, 9.9, 8.4, 441]], ['5053827101424', 'Smacks', 'Kellogg’s', 'D', 11, [34, 0.02, 0.3, 7.1, 5, 377]]],
  FR: [['7613287514325', 'Fitness', 'Nestlé', 'A', 0, [8.8, 0.56, 0.6, 9.4, 10.3, 368]], ['3168930010265', 'Cruesli noix', 'Quaker', 'B', null, [12, 0, 2, 8.5, 10, 462]], ['3159470000120', 'Corn Flakes', 'Kellogg’s', 'D', null, [8, 1.1, 0.2, 7, 3, 377]]],
  ES: [['20621469', 'Special Flakes', 'Crownfield', 'A', null, [8.8, 0.51, 0.3, 8.9, 8.1, 386]], ['3168930010265', 'Cruesli', 'Quaker', 'B', null, [12, 0, 2, 8.5, 10, 462]], ['8410188012092', 'Corn Flakes', 'Kellogg’s', 'D', null, [8, 1.1, 0.2, 7, 3, 383]]],
  IT: [['5900020043481', 'Fitness Protein', 'Nestlé', 'A', -1, [0.8, 0.89, 1.4, 12.1, 12.4, 351]], ['4056489296805', 'Bio Crunchy Müsli', 'Crownfield', 'C', 7, [14, 0.2, 4.2, 9.9, 8.4, 441]], ['8010265640202', 'Corn Flakes', 'Kellogg’s', 'D', null, [8, 1.1, 0.2, 7, 3, 378]]],
  GR: [['5201024865353', 'Τραγανές Μπουκιές', 'Quaker', 'A', -1, [5, 0.15, 1.9, 7.5, 24, 428]], ['5900020043481', 'Fitness Protein', 'Nestlé', 'A', -1, [0.8, 0.89, 1.4, 12.1, 12.4, 351]], ['5201049840168', 'Cocoa Bites', 'Χαΐτογλου', 'E', 20, [39.4, 0.5, 6.6, 4.9, 7, 451]]]
};
/* width and height of each picture, so that nothing moves when it arrives */
const SIZE = {'20159917':[252,340],'20621469':[260,339],'0016000170032':[206,334],'0038000214141':[245,333],'0041192102110':[239,340],'3159470000120':[224,340],'3168930010265':[252,317],'4056489296805':[192,340],'5010029226133':[251,340],'5053827101424':[186,333],'5059319030517':[260,333],'5201024865353':[186,340],'5201049840168':[242,340],'5900020043481':[238,340],'7613287152183':[213,340],'7613287514325':[211,332],'8010265640202':[260,332],'8410188012092':[195,340]};
/* a second file, twice as large, for a computer's screen */
const LARGE = new Set(['5201024865353', '5900020043481', '5201049840168']);
/* Four real foods to try, two that surprise. Letters as Open Food Facts reports them (read 23 Dec 2026); the food's own screen always reads the live record. */
export const TRY = [
  { barcode: '3017620422003', pic: '/assets/packs/try-3017620422003.webp?v=1150', name: 'Nutella', brand: 'Ferrero', grade: 'E',},
  { barcode: '5449000000439', pic: '/assets/packs/try-5449000000439.webp?v=1150', name: 'Coca-Cola', brand: 'Coca-Cola', grade: 'E',},
  { barcode: '8076800195057', pic: '/assets/packs/try-8076800195057.webp', name: 'Spaghetti', brand: 'Barilla', grade: 'A',},
  { barcode: '5000157024671', pic: '/assets/packs/try-5000157024671.webp?v=1150', name: 'Baked Beans', brand: 'Heinz', grade: 'A',}
];
const photos = new Map(TRY.map(p => [p.barcode, p.pic]));
export const packPhoto = code => typeof code === 'string' && Object.hasOwn(SIZE, code) ? `/assets/packs/${code}.webp?v=1150` : photos.get(code) || '';
/* Places without their own three see the nearest ones (113: on the continent the three of Germany, which Lidl and Kellogg’s sell there too); when the country is not known, the language decides. */
const NEAR = { CA: 'US', MX: 'US', PR: 'US', IE: 'GB', AU: 'GB', NZ: 'GB', MT: 'GB', CY: 'GR', AT: 'DE', CH: 'DE', LI: 'DE', LU: 'FR', BE: 'FR', MC: 'FR', PT: 'ES', AD: 'ES', SM: 'IT', ...Object.fromEntries('NL PL DK SE FI CZ SK HU SI HR RO BG RS EE LV LT'.split(' ').map(c => [c, 'DE'])) }, BY_LANG = { el: 'GR', de: 'DE', fr: 'FR', es: 'ES', it: 'IT' };
export function placeOf(country = '', lang = 'en') { const c = String(country || '').toUpperCase(); return ROWS[c] ? c : NEAR[c] || BY_LANG[lang] || (c ? 'GB' : 'US'); }
export function localShelf(country, lang) {
  return ROWS[placeOf(country, lang)].map(([barcode, name, brand, grade, score, [sugars, salt, saturatedFat, protein, fiber, kcal]]) => ({ grade, score, held: false, family: 'cereal', doubts: [],
    product: { barcode, name, brand, basis: 'g', categories: [], nutrition: { sugars, salt, saturatedFat, protein, fiber, kcal } }, image: packPhoto(barcode), large: LARGE.has(barcode) ? `/assets/packs/${barcode}-l.webp` : '', size: SIZE[barcode] }));
}
export const PLACES = Object.keys(ROWS);
