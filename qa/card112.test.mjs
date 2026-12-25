/* 112.0.0: the grading card on the product page. Its colour may never say something nicer than the answer, its numbers are the record's, and every word exists in six languages. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { ROOT, read } from './helpers.mjs';
const mem = new Map(); globalThis.localStorage ||= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const load = f => import(pathToFileURL(path.join(ROOT, f)).href);
const src = read('assets/fs-product-v119.js'), css = read('assets/fs-v119.css'), code = read('assets/fs-card-v119.js'), { WORDS } = await load('assets/fs-words-v119.mjs');
let K = null, C = null; try { K = await load('assets/fs-card-v119.js'); C = await load('assets/fs-core-v119.mjs'); } catch (e) { K = { error: e }; }
const nu = (o = {}) => ({ kcal: 500, protein: 5, carbohydrates: 50, sugars: 40, fat: 20, saturatedFat: 8, salt: 0.2, fiber: 1, ...o }), P = (o = {}) => ({ barcode: '5200000000001', name: 'Food', basis: 'g', categories: [], additives: [], nutrition: nu(), ...o });
const str = x => String(x?.__raw ?? x);

test('the card module loads outside a browser', () => assert.ifError(K.error));
test('the colour is the letter only when the answer is about the letter', () => {
  const v = (head, label = {}) => ({ head, label, points: [] }), sk = o => K.skin({ p: P(), a: { grade: 'A' }, ans: {}, tone: 'good', v: v('gradeA'), ...o });
  assert.equal(sk({}), 'A'); assert.equal(sk({ a: { grade: 'E' }, v: v('gradeE'), tone: 'care' }), 'E');
  assert.equal(sk({ ans: { must: true }, tone: 'stop' }), 'stop', 'food that must not be eaten is never green'); assert.equal(sk({ ans: { must: true }, tone: 'care' }), 'care'); assert.equal(sk({ ans: { must: true }, tone: 'unknown' }), 'calm');
  assert.equal(sk({ ans: { pack: true }, tone: 'ok' }), 'calm', '"it does not list milk" is no green light');
  assert.equal(sk({ a: { grade: 'B' }, v: v('careSalt'), tone: 'care' }), 'care', 'a lot of salt for blood pressure wins over a B'); assert.equal(sk({ a: { grade: null }, v: v('noGrade'), tone: 'unknown' }), 'calm');
  assert.equal(sk({ p: P({ nutrition: {} }) }), 'calm', 'a letter without one number behind it');
});
test('no letter on the seal when somebody at home must not eat it', () => {
  const x = str(K.seal({ grade: 'A' }, { must: true, skin: 'stop' }, false)); assert.doesNotMatch(x, />A</); assert.doesNotMatch(x, /<button/);
  assert.match(str(K.seal({ grade: 'E' }, { must: false, skin: 'E' }, false)), /aria-label="Nutri-Score E\. /);
  assert.match(src, /\$\{quiet \? '' : pointsPod\(a, est\)\}/); assert.match(src, /\$\{stopped \|\| quiet \? '' : tiles\(p, v\.points\)\}/);
});
test('points: below zero, one, a range, and none are all told as they are', () => {
  const pod = o => str(K.pointsPod({ grade: 'A', confidence: 'high', anatomy: { negative: { points: 6 }, positive: { points: 7 } }, ...o }, false)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(pod({ score: -1 }), /−1 point fewer is better 6 against 7 in its favour/); assert.match(pod({ score: 31 }), /31 points/); assert.match(pod({ score: null, scoreRange: [1, 2] }), /1 – 2 points/); assert.equal(pod({ score: null }), ''); assert.equal(str(K.pointsPod({ grade: null }, false)), '');
});
test('tiles: the record’s numbers, the word of the UK bands, what the person watches first', () => {
  const x = str(K.tiles(P(), [{ key: 'salt', focus: true }])), t = x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); assert.ok(t.indexOf('Salt') < t.indexOf('Sugar')); assert.match(t, /40 g a lot Sugar/); assert.match(t, /0\.2 g little Salt/); assert.match(t, /500 kcal/); assert.match(t, /in 100 g/);
  assert.match(str(K.tiles(P({ nutrition: nu({ salt: null }) }))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /– not stated Salt/, 'a missing number stays missing'); assert.equal(str(K.tiles(P({ nutrition: {} }))), ''); assert.match(str(K.tiles(P({ basis: 'ml' }))), /in 100 ml/);
});
test('the scale: the food’s own letter stands out, drinks have their own points', () => {
  const x = str(K.scale(P(), { grade: 'D', anatomy: null })); assert.equal(x.split('is-on').length, 2); assert.match(x, /is-on"><b class="n-g-D"/); assert.match(x, /aria-hidden="true"/); assert.equal(str(K.scale(P(), { grade: null })), '');
});
test('the swap on the card is the engine’s own offer and goes away with it', () => { assert.match(src, /swap\(l\[0\]\)/); assert.match(src, /st\.alt = null; swap\(null\)/); assert.equal(src.split('data-swap').length >= 3, true); });
test('six languages for every new sentence; motion only when wanted; no text cut', () => {
  for (const m of code.matchAll(/\b[us]\('((?:[^'\\]|\\.)+)',/g)) { const w = WORDS[m[1]]; assert.ok(Array.isArray(w) && w.length === 4 && w.every(Boolean), 'words for: ' + m[1]); }
  const a = css.indexOf('/* 112: the grading card.'), b = css.indexOf('/* end of the grading card */'); assert.ok(a > 0 && b > a); const own = css.slice(a, b); assert.match(own, /@media \(prefers-reduced-motion:no-preference\)\{\.gc-seal\{animation/); assert.doesNotMatch(own.replace(/@media \(prefers-reduced-motion:no-preference\)\{[^\n]*\n/, ''), /animation:/);
  assert.match(own, /forced-colors:active/);
});
