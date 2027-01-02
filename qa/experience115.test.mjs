/* FoodScan 115. Exercise the markup the worker serves and the one the app renders. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read, makeEnv, loadWorker } from './helpers.mjs';

const handlers = [];
globalThis.document = {
  documentElement: { dataset: {}, lang: 'en', classList: { toggle() {}, add() {}, remove() {} } },
  querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener(type, cb) { if (type === 'keydown') handlers.push(cb); }, body: {}
};
globalThis.location = { origin: 'https://x.test', hash: '', pathname: '/', search: '' };
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { languages: ['en-GB'], language: 'en', onLine: true } });
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

const { welcome } = await import('../assets/fs-home-v119.js');
const { shelfPacks } = await import('../assets/fs-first-v119.js');
const { bestTeaser } = await import('../assets/fs-best-teaser-v119.js');
const { loadWords, packImage, markTab } = await import('../assets/fs-ui-v119.js');
const { f: setLang } = await import('../assets/chunk-6K6QREZY-v119.js');
const { packPhoto, PLACES, localShelf, TRY } = await import('../assets/fs-local-v119.mjs');
const { why } = await import('../assets/fs-camera-v119.js');
const cache = new Set(JSON.parse(read('sw.js').match(/const PRECACHE = (\[.*?\]);/s)[1].replaceAll("'", '"')));

const open = async (language, country) => {
  const request = new Request('https://food-scan.gearuptofit.com/', { headers: { 'Accept-Language': language } });
  if (country) Object.defineProperty(request, 'cf', { value: { country } });
  const page = await (await loadWorker()).fetch(request, makeEnv(), { waitUntil() {} });
  assert.equal(page.status, 200);
  return (await page.text()).split('<!--boot-->')[1].split('<noscript>')[0];
};
/* What a visitor sees and hears of one shelf: address, picture, its size, the letter, the word under it, the sentence for a screen reader, and which one stands on green. */
const packs = h => [...h.matchAll(/<a class="f-pack([^"]*)" href="([^"]+)"[\s\S]*?<\/a>/g)].map(m => ({
  best: m[1].includes('is-best'), href: m[2], large: m[0].match(/srcset="([^"]+)"/)?.[1] || '', image: m[0].match(/src="([^"]+)"/)[1], size: m[0].match(/width="(\d+)" height="(\d+)"/).slice(1),
  letter: m[0].match(/class="n-g [^"]*"[^>]*>(?:<[^>]+>)*([A-E])</)[1], word: m[0].match(/<b[^>]*>([^<]+)<\/b>/)[1], say: m[0].match(/class="sr"[^>]*>([^<]+)</)[1].replaceAll('&#39;', "'")
}));

test('the first page says what the app does before any script, in all six languages, with the same words afterwards', async () => {
  for (const language of ['en', 'el', 'de', 'fr', 'es', 'it']) {
    await setLang(language);
    await loadWords();
    const boot = await open(language), hero = welcome().__raw;
    const search = hero.match(/id="hq"[^>]+placeholder="([^"]+)"/)[1];
    assert.ok(boot.includes(`placeholder="${search}"`), language + ' placeholder');
    assert.match(boot, /role="search" data-boot-search/);
    assert.doesNotMatch(boot, /<input[^>]* name=/, 'no search terms submitted to the document URL');
    for (const x of [boot, hero]) {
      assert.match(x, /href="#\/scan"/);
      assert.match(x, /href="\/credits\/"/);
      assert.ok(x.indexOf('<h1') < x.indexOf('class="f-shelf"') && x.indexOf('class="f-shelf"') < x.indexOf('href="#/scan"'), 'sentence, shelf, scan');
    }
    const parts = h => [...h.replace(/<div class="f-shelf"[\s\S]*?<div class="welcome-actions">/, '').split('class="welcome-text"')[1].matchAll(/<span>([^<]+)<\/span>/g)].map(m => m[1]);
    assert.equal(parts(boot).length, 7);
    assert.deepEqual(parts(boot).filter(x => !hero.includes(x)), [], language);
  }
  await setLang('en');
});

test('the shelf in the page is the shelf of the app, for every country and language', async () => {
  for (const language of ['en', 'el', 'de', 'fr', 'es', 'it']) {
    await setLang(language);
    await loadWords();
    for (const country of [...PLACES, 'CY', 'AT', 'BE', 'PT', 'PL', 'CA', 'IE', 'JP', '']) {
      const early = packs(await open(language, country)), late = packs(shelfPacks(localShelf(country, language)).__raw);
      assert.equal(early.length, 3);
      assert.deepEqual(early, late, language + ' ' + country);
      assert.deepEqual(early.map(x => x.best), [true, false, false], 'the one to take stands first');
    }
  }
  await setLang('en');
});

test('the category destinations match the foods in the photos and every image and font is valid and within budget (fonts & mark precached; photos cached on demand)', () => {
  const tiles = bestTeaser().__raw;
  const links = [...tiles.matchAll(/href="#\/best\/(\w+)"[^>]*><span[^>]*><img[^>]+src="\/assets\/market-v1\/(\w+)\.webp"/g)];
  assert.equal(links.length, 6);
  for (const [, kind, picture] of links) assert.equal(picture, kind);
  for (const [name, limit] of [['commissioner-v1', 45000], ['market-v1', 25000]]) {
    const dir = path.join(ROOT, 'assets', name);
    for (const file of fs.readdirSync(dir).filter(f => /\.(woff2|webp|svg)$/.test(f))) {
      if (file.endsWith('.woff2') || file === 'mark.svg') assert.ok(cache.has(`/assets/${name}/${file}`), file);
      const data = fs.readFileSync(path.join(dir, file));
      if (file.endsWith('.webp')) assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      if (file.endsWith('.woff2')) assert.equal(data.toString('ascii', 0, 4), 'wOF2');
      assert.ok(data.length < limit, file);
    }
  }
  for (const x of PLACES.flatMap(c => localShelf(c, 'en')).filter(x => x.large)) assert.ok(fs.existsSync(path.join(ROOT, x.large)) && fs.statSync(path.join(ROOT, x.large)).size < 65000, x.large);
  for (const f of ['assets/fs-v119.css', 'prices/prices-v109.css', 'index.html']) for (const [, file] of read(f).matchAll(/["'(](\/assets\/[\w-]+\/[\w.-]+\.woff2)/g)) assert.ok(fs.existsSync(path.join(ROOT, file)), f + ': ' + file);
});

test('only exact barcodes may substitute a local pack if a front photo is unavailable', () => {
  const codes = new Set([...PLACES.flatMap(c => localShelf(c, 'en').map(x => x.product.barcode)), ...TRY.map(x => x.barcode)]);
  assert.equal(codes.size, 22);
  for (const barcode of codes) {
    const file = packPhoto(barcode);
    assert.ok(file.includes(barcode + '.webp'));
    assert.ok(fs.existsSync(path.join(ROOT, file.split('?')[0])), file);
    assert.ok(packImage({ barcode }).__raw.includes(`src="${file}"`));
    const remote = packImage({ image: 'https://images.openfoodfacts.org/example.200.jpg', barcode }).__raw;
    assert.ok(remote.includes('src="https://images.openfoodfacts.org/example.200.jpg"'));
    assert.ok(remote.includes(`data-pack="${file}"`));
  }
  for (const barcode of ['5201024865354', 'apple', '__proto__', '', undefined]) {
    assert.equal(packPhoto(barcode), '');
    assert.equal(packImage({ barcode }), '');
  }
  assert.doesNotMatch(why(new Error('Internal device message')), /Internal device/);
});

test('a single selected tab remains in the tab order, with keyboard wrap and named panel', () => {
  let focused = '', clicked = '';
  const panel = { setAttribute(k,v) { this[k] = v; } };
  const group = { querySelectorAll: () => buttons, querySelector: () => panel };
  const buttons = ['goals', 'allergy', 'settings'].map(arg => ({
    dataset: { arg }, parentElement: group, closest() { return group; },
    setAttribute(k,v) { this[k] = v; }, focus() { focused = arg; }, click() { clicked = arg; }
  }));
  markTab(group, 'me', 'allergy');
  assert.deepEqual(buttons.map(b => b.tabIndex), [-1, 0, -1]);
  assert.deepEqual(buttons.map(b => b['aria-selected']), ['false', 'true', 'false']);
  assert.equal(panel['aria-labelledby'], 'me-allergy');
  for (const [i, key, expected] of [[0,'ArrowLeft','settings'],[2,'ArrowRight','goals'],[1,'End','settings'],[2,'Home','goals']]) {
    let prevented = false;
    document.activeElement = buttons[i];
    for (const handle of handlers) handle({ target: buttons[i], key, preventDefault() { prevented = true; } });
    assert.ok(prevented);
    assert.equal(focused, expected);
    assert.equal(clicked, expected);
  }
});
