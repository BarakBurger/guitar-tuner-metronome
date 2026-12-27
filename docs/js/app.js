// Shell: navigation, the page's own identity and the one piece of state the tools share,
// the reference pitch.

import { initTuner } from './tuner.js';
import { initMetronome } from './metronome.js';
import { initDrone } from './drone.js';
import { initEar } from './ear.js';
import { initChords } from './chords.js';
import { initSing } from './sing.js';
import { initRiffs } from './riffs.js';
import { initChanges } from './changes.js';
import { LANGUAGES, t as tr, language, setLanguage, translateDom } from './i18n.js';
import { isPublicWeb } from './platform.js';
import { renderShell } from './shell.js';

const ICON = {
  tuner: '<path d="M12 3v12.5"/><circle cx="9" cy="18" r="3"/><path d="M12 6l7-2v11.5"/><circle cx="16" cy="15.5" r="3"/>',
  metronome: '<path d="M9 3h6l4 18H5L9 3z"/><path d="M7.5 14h9"/><path d="M12 17V7"/>',
  riffs: '<path d="M3 6h18"/><path d="M3 10h18"/><path d="M3 14h18"/><path d="M3 18h18"/><circle cx="8" cy="10" r="1.6" fill="currentColor"/><circle cx="15" cy="14" r="1.6" fill="currentColor"/>',
  ear: '<path d="M6 8a6 6 0 1 1 12 0c0 3-2 4-3 6s-1 4-3 4a3 3 0 0 1-3-3"/><path d="M9 9a3 3 0 0 1 5 2"/>',
  chords: '<path d="M4 4v16"/><path d="M9 4v16"/><path d="M15 4v16"/><path d="M20 4v16"/><path d="M4 9h16"/><path d="M4 15h16"/>',
  song: '<circle cx="8" cy="17" r="3"/><path d="M11 17V5l4-1"/><path d="M16.5 8.5a4 4 0 0 1 0 6"/><path d="M19.5 6a8 8 0 0 1 0 11"/>',
};

const TOOLS = ['tuner', 'metronome', 'riffs', 'ear', 'chords'];

// ------------------------------------------------------------------- page

// Every tool is a page of its own at an address of its own. It used to be one page with the
// other four behind #metronome, #riffs and the rest, and a fragment is not an address: a search
// engine indexes music.cmein.com and has no way to index, let alone rank, the metronome that
// lives inside it. One page per tool is also one title, one description and one subject each.
//
// The page states which tool it is rather than having it worked out from the path, because the
// same files answer to four different roots: the domain, Android's https://localhost, iOS's
// capacitor://localhost and a dev server.
const tool = TOOLS.includes(document.body.dataset.tool || '') ? document.body.dataset.tool : 'tuner';

// Where each tool lives relative to the site root, and the way back to that root from here.
// Relative rather than root absolute, for the same four-roots reason.
const HOME = { tuner: '', metronome: 'metronome/', riffs: 'riffs/', ear: 'ear/', chords: 'chords/' };
const UP = tool === 'tuner' ? '' : '../';

// A web server turns metronome/ into metronome/index.html. Neither app's WebView does, and
// Capacitor does something worse than fail: any address without a file extension is answered
// with the ROOT index.html, whatever folder was asked for. So inside the app a tap on Metro
// served the tuner, at the address metronome/, where its own stylesheets and scripts resolve
// one folder too deep and all 404. The tuner again, unstyled, with no way back. Caught on the
// emulator before the first build with the split in it went to a store.
//
// So the file is named wherever the address is not the public web, which covers both apps and
// a dev server, and left out on the site, where the clean address is the entire reason the
// five pages exist.
const PAGE = isPublicWeb() ? '' : 'index.html';
const hrefFor = (id) => UP + HOME[id] + PAGE;

// A link or a bookmark made before the split still carries #metronome. Send it where it meant
// to go rather than dropping it on the tuner. The skip link's own #tool-heading is not a tool,
// so the lookup leaves it alone. Also on hashchange, because an old link clicked from a page
// that is already open changes nothing but the fragment and never reloads anything.
function staleHash() {
  const id = location.hash.replace('#', '');
  return id && id !== tool && HOME[id] !== undefined ? id : '';
}
const leaving = Boolean(staleHash());
if (leaving) location.replace(hrefFor(staleHash()));
window.addEventListener('hashchange', () => {
  const id = staleHash();
  if (id) location.replace(hrefFor(id));
});

const main = document.getElementById('main');
renderShell(main, UP);

// What the HTML says, which is written for this page and for search. Kept so switching back to
// English can put it back.
const PAGE_TITLE = document.title;

// ------------------------------------------------------------ shared state

const STORE_KEY = 'guitar-tuner-metronome';

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
  catch { return {}; }
}

function save(patch) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...load(), ...patch }));
  } catch { /* private browsing, or storage is off. The app works without it. */ }
}

const saved = load();
let a4 = Number(saved.a4) || 440;
const getA4 = () => a4;
const setA4 = (next) => {
  a4 = Math.min(466, Math.max(415, Math.round(next)));
  save({ a4 });
};

// -------------------------------------------------------------------- nav

const navList = document.getElementById('nav-list');

function buildNav() {
  navList.innerHTML = '';
  TOOLS.forEach((id) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'nav-link';
    a.href = hrefFor(id);
    a.dataset.tool = id;
    // Record the choice as it is made, not when the next page finishes loading, because the
    // apps resume on the saved tool and that rule reads this value the moment the tuner page
    // opens. Saved late, a tap on Tuner from any other tool loaded the tuner, read "you were
    // last on the metronome" and sent itself straight back: the Tuner tab did nothing at all,
    // from anywhere. Saved here, the tuner is already the last tool chosen by the time the
    // page it opens asks the question.
    a.addEventListener('click', () => save({ tool: id }));
    if (id === tool) a.setAttribute('aria-current', 'page');
    a.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>` +
      `<span>${tr('nav.' + id)}</span>`;
    li.appendChild(a);
    navList.appendChild(li);
  });

  // The listening lab is an unfinished experiment, so it belongs on the website and nowhere
  // else. isPublicWeb keeps it out of the two shipped apps, which must not offer a lab page to
  // store reviewers or to anyone who counted the "five tools" in the description. It carries no
  // data-tool, so it is never the current page as far as the rest of the nav is concerned.
  if (isPublicWeb()) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'nav-link';
    a.href = UP + 'lab/song.html';
    a.rel = 'nofollow';
    a.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON.song}</svg>` +
      `<span>Song</span>`;
    li.appendChild(a);
    navList.appendChild(li);
  }

  // The bar is a fixed grid, so it has to be told how many columns to cut itself into.
  navList.dataset.count = String(navList.children.length);
}
buildNav();

const tools = {};

// The title in the HTML is written for this page and for search, so it is left alone on the
// English site. In any other language the tool's own name is more use than an English title.
function paintTitle() {
  document.title = language() === 'en'
    ? PAGE_TITLE
    : `${tr('title.' + tool)} \u00B7 Guitar Tuner & Metronome`;
}

// ------------------------------------------------------------------ boot

// Only the tools whose panel is on this page, because the others' controls are not in this
// document at all and their init would find nothing to wire up. Two pages carry two tools: the
// drone sits under the tuner and the chord change trainer under the riff trainer, each pair
// being used in the same sitting.
const onPage = (id) => Boolean(document.getElementById('panel-' + id));

if (onPage('tuner')) {
  tools.tuner = initTuner(main, getA4, setA4);
  tools.drone = initDrone(main, getA4);
}
if (onPage('metronome')) tools.metronome = initMetronome(main);
if (onPage('riffs')) {
  tools.riffs = initRiffs(main, getA4);
  tools.changes = initChanges(main, getA4);
}
if (onPage('ear')) tools.ear = initEar(main, getA4);
if (onPage('chords')) {
  tools.chords = initChords(main, getA4);
  tools.sing = initSing(main, getA4);
}

translateDom();
paintTitle();
if (tools.tuner) tools.tuner.paintA4();

// The apps open on the tool you were last using, which is what they did when the five shared
// one page. Never on the website: a visitor who arrived from a search asked for THIS page, and
// a crawler must not be sent somewhere other than the address it requested.
if (!leaving && tool === 'tuner' && !isPublicWeb()
    && saved.tool && saved.tool !== 'tuner' && HOME[saved.tool] !== undefined) {
  location.replace(hrefFor(saved.tool));
}
save({ tool });

// ----------------------------------------------------------------- about

const dialog = document.getElementById('about-dialog');
// Language picker. Changing it rewrites the document in place rather than reloading, so
// whatever you had running keeps running.
const langSelect = document.getElementById('lang-select');
LANGUAGES.forEach((l) => {
  const o = document.createElement('option');
  o.value = l.code;
  o.textContent = l.name;
  langSelect.appendChild(o);
});
langSelect.value = language();
langSelect.addEventListener('change', () => {
  setLanguage(langSelect.value);
  save({ lang: langSelect.value });
  translateDom();
  buildNav();
  // Each tool redraws the strings it builds itself: option lists, status lines, buttons.
  Object.values(tools).forEach((one) => {
    if (one && typeof one.retranslate === 'function') one.retranslate();
  });
  paintTitle();
});

document.getElementById('about-btn').addEventListener('click', () => dialog.showModal());
document.getElementById('about-close').addEventListener('click', () => dialog.close());

// Hiding the page stops every tool that is listening or holding a note: an open microphone in
// the background is worse than useless, and so is a drone nobody can hear.
// The metronome is the exception. You start it on purpose and play along to it, so it has to
// survive a phone call, a glance at another app and the screen going dark, which is exactly
// when you would otherwise lose your place. It keeps its own time in the background by writing
// its clicks much further ahead than the throttled timer can be relied on; see metronome.js.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  Object.entries(tools).forEach(([toolId, t]) => {
    if (toolId === 'metronome' || !t || typeof t.stop !== 'function') return;
    t.stop();
  });
});

// ----------------------------------------------------------------- promo

// A light CMeIn strip under the tool. The prompts are real: the first one is what
// started this app, the rest are the kind of scene CMeIn is asked for.
const PROMPTS = [
  'Build me a metronome and a guitar tuner, and a few more things to do with music. Dark, focused, works on a phone.',
  'Two photos off my phone. Put me at a Paris cafe corner with a coffee, late afternoon light, like someone I was with took it.',
  'Me working the grill at a block party, mid sentence, nobody posing.',
  'On a porch with a golden retriever, morning, same face I have now.',
  'At an easel in an art class, paint on my hands, caught between brushstrokes.',
];

// The whole CMeIn strip, prompt and link, appears in the browser and never inside the iOS or
// Android build. Barak's call, and a sound one: in an app it is an advert, and a free utility
// whose most prominent outbound link is a commercial site is exactly what store review treats
// as one. On the web nobody is reviewing it and it belongs there.
//
// isPublicWeb lives in platform.js because the tuner needs the same answer: the "allow the
// microphone" instructions differ between a browser and an app.

// Flip a store to true on the day its app is actually released. Both badges already carry
// the real store URL, so nothing else changes: the "Coming soon" pill disappears and the
// badge starts navigating. A badge that links to a store page which does not exist yet is
// worse than one that visibly waits, which is why they start disabled.
const STORE_LIVE = { ios: true, android: false };

// Visitor counting for music.cmein.com. GitHub Pages keeps no server logs, so a count has to
// come from the page itself. This is the cmein.com GA4 property, which means the subdomain
// shows up there under hostname music.cmein.com with no new account and no new stream.
//
// It is OFF until Barak says otherwise, because turning it on changes what the About box can
// honestly claim: the app says "no account, no tracking and no server", and that stays true
// inside the app either way (isPublicWeb gates this, exactly like the CMeIn strip), but on the
// website the sentence would need a line about the visit count, and GA4 cookies bring a consent
// banner with them in the EU. One word and this becomes true, plus the wording in privacy.html.
const ANALYTICS = { enabled: true, id: 'G-RMYCTZSXJY' };

function startAnalytics() {
  if (!ANALYTICS.enabled || !isPublicWeb() || leaving) return;
  // The About box says the app has no tracking. That stays true because of the gate above, and
  // this line is what makes the website's own sentence true, so the two move together.
  document.getElementById('about-webcount').hidden = false;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ANALYTICS.id;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', ANALYTICS.id);
}

startAnalytics();

const stores = document.getElementById('stores');

if (isPublicWeb()) {
  stores.hidden = false;
  for (const [key, id] of [['ios', 'store-ios'], ['android', 'store-android']]) {
    const badge = document.getElementById(id);
    if (STORE_LIVE[key]) continue;
    badge.setAttribute('aria-disabled', 'true');
    badge.removeAttribute('href');
    badge.addEventListener('click', (e) => e.preventDefault());
  }
}

const promo = document.getElementById('promo');

if (isPublicWeb()) {
  promo.hidden = false;
  const promptEl = document.getElementById('promo-prompt');
  let promptIndex = Math.floor(Math.random() * PROMPTS.length);
  const paintPrompt = () => { promptEl.textContent = PROMPTS[promptIndex % PROMPTS.length]; };
  document.getElementById('promo-next').addEventListener('click', () => {
    promptIndex++;
    paintPrompt();
  });
  paintPrompt();
}
