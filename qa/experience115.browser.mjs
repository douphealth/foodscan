/* Optional end-to-end checks with Playwright and its Chromium installation.
 * Run node qa/experience115.browser.mjs. All requests are intercepted in a fresh browser context. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { ROOT, makeEnv, loadWorker } from './helpers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'https://food-scan.gearuptofit.com';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
const worker = await loadWorker();
const errors = [];
const capture = async (p, file) => {
  if (!process.env.FOODSCAN_SHOTS) return;
  await p.evaluate(async () => { await document.fonts.ready; });
  await p.screenshot({ path: path.join(ROOT, 'test-results/foodscan-115', file + '.png'), animations: 'disabled' });
};
async function freshPage({ block, width = 390, height = 844, locale = 'el-GR' } = {}) {
  const request = new Request(origin + '/', { headers: { 'Accept-Language': locale } });
  Object.defineProperty(request, 'cf', { value: { country: 'GR' } });
  const doc = await worker.fetch(request, makeEnv(), { waitUntil() {} });
  const html = await doc.text();
  const p = await browser.newPage({ viewport: { width, height }, locale, serviceWorkers: 'block', reducedMotion: 'reduce' });
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', async route => {
    const url = new URL(route.request().url()), name = url.pathname;
    if (url.origin !== origin || name.startsWith('/api/')) return route.fulfill({ status: 404, json: {} });
    if (name === '/') return route.fulfill({ headers: Object.fromEntries(doc.headers), contentType: 'text/html; charset=utf-8', body: html });
    if (name === '/prices/') return route.fulfill({ path: path.join(ROOT, 'prices/index.html'), contentType: 'text/html; charset=utf-8' });
    if (name.endsWith('/core.js') || name === '/prices/prices-v83.js') await block;
    const file = path.resolve(ROOT, '.' + name);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file, ...(/\.m?js$/.test(file) ? { contentType: 'application/javascript' } : {}) });
  });
  return p;
}
try {
  // A deliberately stalled app must keep a query and a pending submission through startup.
  for (const send of [false, true]) {
    let release;
    const block = new Promise(resolve => { release = resolve; });
    const p = await freshPage({ block });
    try {
      await p.goto(origin, { waitUntil: 'commit' });
      await p.waitForSelector('[data-boot-search] button:enabled');
      assert.equal(await p.getAttribute('#boot-q','placeholder'), 'Ή γράψε ένα τρόφιμο');
      await p.fill('#boot-q', send ? '5201024865353' : 'γιαούρτι');
      if (send) await p.keyboard.press('Enter');
      await capture(p, 'startup');
    } finally { release(); }
    if (send) {
      await p.waitForURL(/#\/p\/5201024865353/);
      await p.waitForSelector('.n-ph--xl.is-in img[src*="5201024865353.webp"]');
      await capture(p,"product");
      assert.match(await p.innerText('main'), /Quaker/);
    } else {
      await p.waitForSelector('main #hq:focus');
      assert.equal(await p.inputValue('#hq'), 'γιαούρτι');
      await p.keyboard.press('Enter');
      await p.waitForURL(/#\/s\//);
      assert.equal(decodeURIComponent(new URL(p.url()).hash), '#/s/γιαούρτι');
    }
    await p.close();
  }
  console.log('Search retained text, focus and submit during startup.');
  const p = await freshPage();
  const nav = key => p.click(`.n-dock [data-nav="${key}"]`);
  const act = (key, arg) => p.locator(`[data-act="${key}"]` + (arg ? `[data-arg="${arg}"]` : '')).first().click();
  await p.goto(origin);
  await p.waitForSelector('main #hq');
  await p.waitForFunction(() => [...document.querySelectorAll('.b-door img')].every(i => i.naturalWidth));
  await capture(p,'start');
  await p.locator('[data-try]').scrollIntoViewIfNeeded();
  await p.waitForFunction(() => [...document.querySelectorAll('[data-try] img')].every(i => i.naturalWidth));
  await capture(p, 'examples');
  await p.locator('[data-first]').scrollIntoViewIfNeeded();
  await p.waitForFunction(() => [...document.querySelectorAll('.f-pic img')].every(i => i.naturalWidth));
  assert.match(await p.innerText('.f-pack.is-best'), /Πάρε αυτό/);
  assert.equal(await p.innerText('[data-cap]'), '');
  await act('f:who', 'sugar');
  assert.equal(await p.innerText('[data-cap]'), 'Ζάχαρη στα 100 g');
  assert.match(await p.innerText('.f-pack.is-best'), /0,8 g/);
  assert.match(await p.innerText('[data-ans]'), /Fitness Protein/);
  await capture(p, 'cereals');
  await p.click('.f-pack.is-best');
  await p.waitForURL(/#\/p\/5900020043481/);
  await p.waitForSelector('.gc-acts[data-top] [data-act]');
  await nav('list');
  await p.waitForSelector('.list-start');
  await capture(p, 'list');
  await act('l:fresh', 'apple');
  assert.equal(await p.getAttribute('progress','value'), '0');
  await act('l:tick', 'fresh:apple');
  assert.equal(await p.getAttribute('progress','value'), '1');
  await p.press('#l-buy','ArrowRight');
  await p.waitForSelector('#l-mine[aria-selected="true"]:focus');
  await nav('day');
  await p.waitForSelector('.day-ring');
  await capture(p, 'day');
  await act('d:fresh','apple');
  await act('n:ate');
  await p.waitForSelector('.day-meals');
  assert.doesNotMatch(await p.innerText('.day-ring'), /^0\//);
  await act('d:go','-1');
  assert.equal(await p.locator('.day-meals').count(), 0);
  await act('d:today');
  await p.waitForSelector('.day-meals');
  await nav('me');
  assert.equal(await p.getAttribute('[data-act="me:need"][data-arg=sugar]', 'aria-checked'), 'true');
  await p.press('#me-goals', 'ArrowRight');
  await p.waitForSelector('#me-allergy[aria-selected=true]:focus');
  await act('n:avoid','milk');
  await act('me:tab','settings');
  await act('me:theme','dark');
  await p.waitForSelector('html[data-theme=dark]');
  await act('h:languages');
  await act('h:lang','de');
  await p.waitForSelector('html[lang=de] #me-settings[aria-selected=true]');
  await act('h:languages');
  await act('h:lang','el');
  await p.waitForSelector('html[lang=el] #me-settings[aria-selected=true]');
  await nav('home');
  await p.click('.welcome-actions a');
  await p.waitForSelector('.no-cam [data-type]');
  await capture(p,'manual');
  await p.fill('#digits','1234');
  await p.press('#digits','Enter');
  await p.waitForSelector('[data-bad]:not(:empty)');
  await p.fill('#digits','5201024865353');
  await p.press('#digits','Enter');
  await p.waitForSelector('.d-item__p.is-in img[src*="5201024865353.webp"]');
  assert.match(await p.innerText('.d-panel'), /γάλα/);
  await p.click('.no-cam header [data-act="d:more"]');
  await p.waitForSelector('#sheet [data-act="d:type"]');
  // A language chosen while the price page is still loading is kept.
  let loaded;
  const early = await freshPage({ block: new Promise(resolve => { loaded = resolve; }) });
  await early.goto(origin + '/prices/', { waitUntil: 'commit' });
  await early.selectOption('#fpLang', 'fr');
  loaded();
  await early.waitForSelector('html[lang=fr]');
  assert.ok((await early.innerText('.fp-hero h1')).includes('Les prix'));
  await early.close();
  // The standalone price comparison inherits the theme and language of the app.
  const prices = await freshPage();
  await prices.goto(origin);
  await prices.click('.asks a[href="/prices/"]');
  await prices.waitForSelector('#fpLookup');
  for (const [lang, heading] of [['fr','Les prix'], ['de','Preise'], ['es','Precios'], ['it','Prezzi'], ['en','Compare'], ['el','Τιμές']]) {
    await prices.selectOption('#fpLang', lang);
    await prices.waitForSelector(`html[lang=${lang}]`);
    assert.ok((await prices.innerText('.fp-hero h1')).includes(heading));
    await prices.click('#fpTabBasket');
    await prices.waitForSelector('#fpBasketPane:visible');
    await prices.click('#fpTabCompare');
    await prices.waitForSelector('#fpComparePane:visible');
  }
  await capture(prices, 'prices');
  await prices.click('.fp-nav a[href="/#/"]');
  await prices.waitForSelector('html[lang=el] main #hq');
  assert.deepEqual(errors, []);

  console.log('Localized navigation, lazy photos, preferences, list, day, manual scanner and pack fallback passed.');
} finally {
  await browser.close();
}
