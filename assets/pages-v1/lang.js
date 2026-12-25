/* 112.0.3: the language of the two pages that stand beside the app, /challenge/ and /credits/. In the page: English, for everybody without a script and for search engines.
 * Another language: the one chosen in the app (fs13:profile), else the browser's, as in the app (chunk-6K6QREZY). Its words are one file, <page>-<language>.mjs, beside this one.
 *   data-t="id"        the text of the element. <0>word</0> in the words is the first element inside it, <0/> the same one unchanged: links and drawings stay as the page has them.
 *   data-t-label, data-t-hint   its aria-label, its placeholder
 *   fsPage.t(english, values)   for the page's own script, after await fsPage.ready; fsPage.locale for numbers
 * The page waits for its words, 1.5 s at most, so nobody sees it change language. These files are kept for a year by the browser: change the folder's name (pages-v1) when you change one. */
(() => {
  const LANGS = ['el', 'fr', 'de', 'es', 'it'], root = document.documentElement, me = document.currentScript; let lang = '';
  try { lang = JSON.parse(localStorage.getItem('fs13:profile') || '{}').language || ''; } catch {}
  if (lang !== 'en' && !LANGS.includes(lang)) lang = (navigator.languages || []).map(l => String(l).slice(0, 2).toLowerCase()).find(l => l === 'en' || LANGS.includes(l)) || 'en';
  let words = {}; const page = window.fsPage = { lang: 'en', locale: 'en-GB', missing: [], ready: Promise.resolve(), t: (en, v) => (words[en] || en).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)) };
  if (lang === 'en') return;
  const show = () => { root.style.visibility = ''; }, late = setTimeout(show, 1500); root.style.visibility = 'hidden';
  const put = (el, text) => { const kids = [...el.children], out = document.createDocumentFragment(); let at = 0;
    for (const m of text.matchAll(/<(\d)>(.*?)<\/\1>|<(\d)\/>/g)) { const kid = kids[m[1] ?? m[3]]; out.append(text.slice(at, m.index)); if (kid) { if (m[1]) kid.textContent = m[2]; out.append(kid); } at = m.index + m[0].length; }
    out.append(text.slice(at)); el.replaceChildren(out); };
  const parsed = new Promise(ok => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok, { once: true }) : ok()));
  page.ready = Promise.all([import(new URL(me.dataset.page + '-' + lang + '.mjs', me.src).href), parsed]).then(([m]) => {
    words = m.default; page.lang = lang; page.locale = { el: 'el-GR', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT' }[lang]; root.lang = lang; const say = k => words[k] || (page.missing.push(k), '');
    document.title = say('title') || document.title; const d = document.querySelector('meta[name=description]'); if (d && words.description) d.content = words.description;
    for (const el of document.querySelectorAll('[data-t]')) { const w = say(el.dataset.t); if (w) put(el, w); }
    for (const [at, name] of [['data-t-label', 'aria-label'], ['data-t-hint', 'placeholder']]) for (const el of document.querySelectorAll('[' + at + ']')) { const w = say(el.getAttribute(at)); if (w) el.setAttribute(name, w); }
  }).catch(() => {}).then(() => { clearTimeout(late); show(); });
})();
