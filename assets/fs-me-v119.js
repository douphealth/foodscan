/* Me: what to watch, how it looks, and the visitor's own data. */
import { d as settings, e as setSettings } from './chunk-JOUXBJOG-v119.js';
import { l as countryName, m as countries, j as guess, i as edge } from './chunk-TTXUOT36-v119.js';
import { a as LANGS, c as pickLang, f as setLang } from './chunk-6K6QREZY-v119.js';
import { html, raw, s, u, tabs, markTab, on, icon, paint, toast, sheet, closeSheet, lang } from './fs-ui-v119.js';
import { me, setMe, profile, setProfile, exportAll, importAll, wipeAll, applyTheme } from './fs-store-v119.mjs';
import { allergyGrid, limitLine } from './fs-me-parts-v119.js';
import { guideLines, saveCopy } from './fs-links-v119.mjs';
import { askAge, NEED } from './fs-home-v119.js';
import { familyList, wireFamily } from './fs-family-v119.js';
import { offlineRow } from './fs-offline-v119.js';
const SAY = () => ({ salt: s('Salt comes first in every answer', 'Το αλάτι πρώτο σε κάθε απάντηση'), sugar: s('Sugar first, carbohydrates always shown', 'Η ζάχαρη πρώτη, οι υδατάνθρακες πάντα'), heart: u('Saturated fat comes first: it raises cholesterol', 'Τα κορεσμένα λιπαρά πρώτα: αυτά ανεβάζουν τη χοληστερίνη'), weight: s('Fibre and fullness, no calorie counting unless you want it', 'Φυτικές ίνες και χορταστικό φαγητό, θερμίδες μόνο αν θέλεις'), muscle: s('Protein comes first', 'Η πρωτεΐνη πρώτη'), child: s('Lower salt and sugar limits, by age', 'Μικρότερα όρια για αλάτι και ζάχαρη, ανά ηλικία') });
const sw = (act, isOn, t, d = '', arg = '') => html`<button type="button" class="n-sw" role="switch" aria-checked="${String(isOn)}" data-act="${act}" data-arg="${arg}">${act === 'me:need' ? html`<em class="pref-icon">${icon(({ salt: 'heart', heart: 'heart', sugar: 'columns', weight: 'leaf', muscle: 'bolt', child: 'user' })[arg], 20)}</em>` : ''}<span><b>${t}</b>${d ? html`<small>${d}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
const seg = (act, items, cur, label) => html`<div class="n-seg" role="radiogroup" aria-label="${label}">${items.map(([v, w, l]) => html`<button type="button" role="radio" aria-checked="${String(v === cur)}" data-act="${act}" data-arg="${v}" ${l ? raw(`lang="${l}"`) : ''}>${w}</button>`)}</div>`;
export function renderMe(el, query = new URLSearchParams()) {
  const menu = [['goals', u('Preferences', 'Προτιμήσεις')], ['allergy', u('Allergies', 'Αλλεργίες')], ['settings', u('Settings', 'Ρυθμίσεις')]];
  let tab = menu.some(([key]) => key === query.get('t')) ? query.get('t') : 'goals';
  const draw = () => {
    const m = me(), p = profile(), st = settings(), say = SAY(), auto = guess(navigator.languages, edge());
    const profileTitle = u('My profile', 'Το προφίλ μου');
    paint(el, html`<div class="n-page n-me">
      <header class="profile-head">
        <span>${icon('user', 31)}</span>
        <div><h1>${profileTitle}</h1>
          <p>${u('Your choices change what FoodScan highlights. They stay on this device.', 'Διάλεξε τι θα σου επισημαίνει το FoodScan. Οι προτιμήσεις σου μένουν στη συσκευή.')}</p>
        </div>
      </header>
      ${tabs('me', profileTitle, menu)}
      <div id="me-panel" class="profile-body" role="tabpanel">
      ${tab === 'goals' ? html`
      <section class="n-set profile-goals"><h2>${u('My priorities', 'Προτεραιότητες')}</h2>${NEED().filter(([k]) => k !== 'allergy').map(([k, , w]) => sw('me:need', m.needs.includes(k), w, k === 'child' && m.needs.includes('child') ? s('Age: {a}', 'Ηλικία: {a}', { a: m.age.replace('-', '–') }) : say[k], k))}${m.needs.includes('child') ? html`<button type="button" class="n-line" data-act="me:age">${icon('user', 20)}<span>${s('Change the age', 'Άλλαξε την ηλικία')}</span>${icon('right', 18)}</button>` : ''}<button type="button" class="n-line" data-act="n:limits">${icon('sliders', 20)}<span>${u('Your day’s limits', 'Τα όρια της ημέρας σου')}<small>${limitLine()}</small></span>${icon('right', 18)}</button></section>
      <p class="n-tip">${icon('info', 18)}<span>${s('FoodScan reads labels. It does not know your body or your medicines: follow what your doctor or dietitian tells you.', 'Το FoodScan διαβάζει ετικέτες. Δεν ξέρει το σώμα σου ούτε τα φάρμακά σου: ακολούθα ό,τι σου λέει ο γιατρός ή ο διαιτολόγος σου.')}</span></p>
      ${familyList()}
      <section><h2>${s('Your diet', 'Η διατροφή σου')}</h2>${seg('me:diet', [['none', s('Everything', 'Τρώω από όλα')], ['vegetarian', s('Vegetarian', 'Χορτοφαγική')], ['vegan', s('Vegan', 'Βίγκαν')]], p.diet, s('Your diet', 'Η διατροφή σου'))}</section>
      ` : tab === 'allergy' ? html`
      <section><h2>${s('Allergies and what you avoid', 'Αλλεργίες και τι αποφεύγεις')}</h2>${allergyGrid({ done: false })}</section>
      ` : html`
      <section class="n-set"><h2>${u('Language and country', 'Γλώσσα και χώρα')}</h2>
        <label class="n-pick"><span>${s('Language', 'Γλώσσα')}</span><select data-lang>${LANGS.map(([v, w]) => html`<option value="${v}" ${st.language === v ? 'selected' : ''}>${v ? w : s('Automatic', 'Αυτόματα')}</option>`)}</select></label>
        <label class="n-pick"><span>${s('Where you shop', 'Πού ψωνίζεις')}</span><select data-country><option value="" ${p.country === '' ? 'selected' : ''}>${s('Automatic', 'Αυτόματα')}${auto ? ` (${countryName(auto)})` : ''}</option><option value="any" ${p.country === 'any' ? 'selected' : ''}>${s('Anywhere', 'Οπουδήποτε')}</option>${countries().map(([v, w]) => html`<option value="${v}" ${p.country === v ? 'selected' : ''}>${w}</option>`)}</select></label></section>
      <section class="n-set"><h2>${s('How it looks', 'Εμφάνιση')}</h2>${sw('me:big', m.big, s('Larger text', 'Μεγαλύτερα γράμματα'))}${sw('me:kcal', m.kcal, s('Show calories', 'Δείχνε θερμίδες'), s('Off unless you want them', 'Κλειστό, εκτός αν τις θέλεις'))}${sw('me:sound', st.feedback, s('Sound and vibration', 'Ήχος και δόνηση'))}
        ${seg('me:theme', [['system', s('Like my phone', 'Όπως το κινητό')], ['light', s('Light', 'Φωτεινό')], ['dark', s('Dark', 'Σκούρο')]], st.theme, s('Light or dark', 'Φωτεινό ή σκούρο'))}
      </section>
      <section class="n-set"><h2>${u('In the shop', 'Στο μαγαζί')}</h2><div data-off></div></section>
      <section><h2>${s('Your data', 'Τα δεδομένα σου')}</h2><p class="n-mute">${s('No account. Your list, your day and your choices never leave this device. To find a food we send only its barcode or the words you type. We count anonymous events (such as “this product was found”), with no cookies and nothing that says who you are.', 'Χωρίς λογαριασμό. Η λίστα, η μέρα και οι επιλογές σου δεν φεύγουν από αυτή τη συσκευή. Για να βρεθεί ένα τρόφιμο στέλνουμε μόνο τον κωδικό του ή τις λέξεις που γράφεις. Μετράμε ανώνυμα γεγονότα (π.χ. «αυτό το προϊόν βρέθηκε»), χωρίς cookies και χωρίς τίποτα που να λέει ποιος είσαι.')}</p>
        <button type="button" class="n-line" data-act="me:save">${icon('bookmark', 20)}<span>${s('Save a copy', 'Κράτα αντίγραφο')}</span>${icon('right', 18)}</button><label class="n-line">${icon('undo', 20)}<span>${s('Bring back a copy', 'Φέρε πίσω ένα αντίγραφο')}</span><input type="file" accept="application/json,.json" data-restore>${icon('right', 18)}</label><button type="button" class="n-line is-danger" data-act="me:wipe">${icon('trash', 20)}<span>${s('Erase everything', 'Σβήσε τα όλα')}</span>${icon('right', 18)}</button></section>
      <section><h2>${s('About', 'Σχετικά')}</h2><a class="n-line" href="/how/">${icon('info', 20)}<span>${s('How the grade is worked out', 'Πώς βγαίνει ο βαθμός')}</span>${icon('right', 18)}</a><a class="n-line" href="/credits/">${icon('layers', 20)}<span>${s('Where the data comes from', 'Από πού είναι τα δεδομένα')}</span>${icon('right', 18)}</a><a class="n-line" href="#/demo">${icon('play', 20)}<span>${s('See an example', 'Δες ένα παράδειγμα')}</span>${icon('right', 18)}</a>${guideLines(['scanner', 'nutella', 'calculators', 'plan', 'vegan'])}<p class="n-mute">FoodScan 115.0.0. ${s('Food data © Open Food Facts contributors (ODbL). Fresh foods: USDA FoodData Central. Not medical advice.', 'Δεδομένα © συνεισφέροντες του Open Food Facts (ODbL). Φρέσκα τρόφιμα: USDA FoodData Central. Δεν είναι ιατρική συμβουλή.')}</p></section>`}
      </div>
    </div>`);
    markTab(el, 'me', tab);
    undo(); undo = tab === 'settings' ? offlineRow(el.querySelector('[data-off]'), paint) : () => {};
  }; let undo = () => {};
  on('me:tab', b => {
    if (tab === b.dataset.arg) return;
    tab = b.dataset.arg;
    try { history.replaceState(history.state, '', '#/me?t=' + tab); } catch {}
    draw(); keep('me:tab', tab);
  });
  wireFamily(); draw(); const keep = (act, arg) => el.querySelector(`[data-act="${act}"]${arg === undefined ? '' : `[data-arg="${arg}"]`}`)?.focus();
  on('me:need', b => { const k = b.dataset.arg, m = me(), has = m.needs.includes(k); setMe({ needs: has ? m.needs.filter(x => x !== k) : [...m.needs, k] }); keep('me:need', k); if (k === 'child' && !has) askAge(); });
  on('me:age', askAge); on('me:diet', b => { setProfile({ ...profile(), diet: b.dataset.arg }); draw(); keep('me:diet', b.dataset.arg); });
  on('me:big', () => { setMe({ big: !me().big }); keep('me:big'); }); on('me:kcal', () => { setMe({ kcal: !me().kcal }); keep('me:kcal'); });
  on('me:sound', () => { setSettings({ feedback: !settings().feedback }); draw(); keep('me:sound'); }); on('me:theme', b => { setSettings({ theme: b.dataset.arg }); applyTheme(); draw(); keep('me:theme', b.dataset.arg); });
  on('me:save', () => { try { saveCopy(exportAll()); toast(s('Copy saved in your downloads', 'Το αντίγραφο είναι στις λήψεις σου')); } catch { toast(s('The file is too large', 'Το αρχείο είναι πολύ μεγάλο'), { tone: 'bad' }); } });
  on('me:wipe', () => sheet(s('Erase everything?', 'Να σβηστούν όλα;'), html`<p>${s('Your list, your day, your foods and your choices leave this device. This cannot be undone.', 'Η λίστα, η μέρα, τα τρόφιμα και οι επιλογές σου φεύγουν από τη συσκευή. Δεν γίνεται αναίρεση.')}</p><div class="n-acts"><button type="button" class="n-btn n-btn--danger" data-act="me:wipe2">${s('Erase', 'Σβήσε')}</button><button type="button" class="n-btn n-btn--soft" data-act="n:close">${s('Keep them', 'Κράτησέ τα')}</button></div>`));
  on('me:wipe2', () => { const l = settings().language, th = settings().theme; wipeAll(); setSettings({ language: l, theme: th }); closeSheet(); draw(); toast(s('Erased', 'Σβήστηκαν')); });
  el.onchange = async e => {
    if (e.target.matches('[data-lang]')) { const v = e.target.value; setSettings({ language: v }); await setLang(pickLang(v)); dispatchEvent(new Event('fs:language')); }
    else if (e.target.matches('[data-country]')) { setProfile({ ...profile(), country: e.target.value }); toast(s('Saved', 'Αποθηκεύτηκε')); }
    else if (e.target.matches('[data-restore]') && e.target.files?.[0]) { try { const n = importAll(await e.target.files[0].text()); draw(); toast(s('Brought back: {n}', 'Επέστρεψαν: {n}', { n }), { tone: 'good' }); } catch (x) { toast(x.message === 'big' ? s('The file is too large', 'Το αρχείο είναι πολύ μεγάλο') : x.message === 'full' ? s('This device’s storage is full. Nothing was changed.', 'Ο χώρος της συσκευής γέμισε. Δεν άλλαξε τίποτα.') : s('This is not a FoodScan copy', 'Αυτό δεν είναι αντίγραφο του FoodScan'), { tone: 'bad' }); } e.target.value = ''; }
  };
  const heard = e => { if (e.detail === 'me' || e.detail === 'family') draw(); }; addEventListener('fs:next', heard);
  return () => { undo(); removeEventListener('fs:next', heard); el.onchange = null; };
}
