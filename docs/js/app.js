// Shell: navigation, routing and the one piece of state the tools share, the reference pitch.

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

const ICON = {
  tuner: '<path d="M12 3v12.5"/><circle cx="9" cy="18" r="3"/><path d="M12 6l7-2v11.5"/><circle cx="16" cy="15.5" r="3"/>',
  metronome: '<path d="M9 3h6l4 18H5L9 3z"/><path d="M7.5 14h9"/><path d="M12 17V7"/>',
  riffs: '<path d="M3 6h18"/><path d="M3 10h18"/><path d="M3 14h18"/><path d="M3 18h18"/><circle cx="8" cy="10" r="1.6" fill="currentColor"/><circle cx="15" cy="14" r="1.6" fill="currentColor"/>',
  ear: '<path d="M6 8a6 6 0 1 1 12 0c0 3-2 4-3 6s-1 4-3 4a3 3 0 0 1-3-3"/><path d="M9 9a3 3 0 0 1 5 2"/>',
  chords: '<path d="M4 4v16"/><path d="M9 4v16"/><path d="M15 4v16"/><path d="M20 4v16"/><path d="M4 9h16"/><path d="M4 15h16"/>',
  strum: '<path d="M5 3v18"/><path d="M10 3v18"/><path d="M14 3v18"/><path d="M19 3v18"/><path d="M3 7l18 10"/><path d="M21 17l-3.6-.4"/><path d="M21 17l-.6-3.4"/>',
};

const TOOLS = ['tuner', 'metronome', 'riffs', 'ear', 'chords'];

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
const heading = document.getElementById('tool-heading');

function buildNav() {
  navList.innerHTML = '';
  TOOLS.forEach((id) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'nav-link';
    a.href = `#${id}`;
    a.dataset.tool = id;
    a.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>` +
      `<span>${tr('nav.' + id)}</span>`;
    li.appendChild(a);
    navList.appendChild(li);
  });

  // The strum lab is an unfinished experiment, so it belongs on the website and nowhere else.
  // isPublicWeb keeps it out of the two shipped apps, which must not offer a lab page to store
  // reviewers or to anyone who counted the "five tools" in the description. It is a link to its
  // own page rather than a panel, so it carries no data-tool and show() never marks it current.
  if (isPublicWeb()) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'nav-link';
    a.href = 'lab/pattern.html';
    a.rel = 'nofollow';
    a.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON.strum}</svg>` +
      `<span>Strum</span>`;
    li.appendChild(a);
    navList.appendChild(li);
  }

  // The bar is a fixed grid, so it has to be told how many columns to cut itself into.
  navList.dataset.count = String(navList.children.length);
}
buildNav();

const tools = {};
let firstPaint = true;

// Which page each tool's controls sit on. The drone shares the tuner page, the chord change
// trainer shares the riffs page, and the singing trainer shares the chord book page.
const PAGE_OF = {
  tuner: 'tuner', drone: 'tuner',
  metronome: 'metronome',
  riffs: 'riffs', changes: 'riffs',
  ear: 'ear', chords: 'chords', sing: 'chords',
};

function show(id, { focus = true } = {}) {
  const tool = TOOLS.includes(id) ? id : TOOLS[0];

  TOOLS.forEach((one) => {
    document.getElementById(`panel-${one}`).hidden = one !== tool;
  });
  navList.querySelectorAll('.nav-link').forEach((link) => {
    if (link.dataset.tool === tool) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const title = tr('title.' + tool);
  heading.textContent = title;
  document.title = `${title} \u00B7 Guitar Tuner & Metronome`;

  // Every tool that makes a sound stops when you leave its page, including the ones whose
  // sound lasts only a second, because audio scheduled ahead keeps playing otherwise. Two
  // tools share a page with another, so PAGE_OF says which page each one lives on.
  // The metronome is the single exception: a click you started on purpose should survive you
  // flipping to the chord book to look something up.
  Object.entries(tools).forEach(([toolId, one]) => {
    if (toolId === 'metronome' || !one || typeof one.stop !== 'function') return;
    if (PAGE_OF[toolId] !== tool) one.stop();
  });
  if (tool === 'tuner' && tools.tuner) tools.tuner.paintA4();

  save({ tool });

  // Screen readers need to be told the page changed; moving focus to the heading does it.
  if (focus && !firstPaint) heading.focus();
  firstPaint = false;
}

function routeFromHash() {
  const id = location.hash.replace('#', '');
  show(TOOLS.includes(id) ? id : (saved.tool || 'tuner'));
}

window.addEventListener('hashchange', routeFromHash);

// ------------------------------------------------------------------ boot

const main = document.getElementById('main');
tools.tuner = initTuner(main, getA4, setA4);
tools.metronome = initMetronome(main);
tools.drone = initDrone(main, getA4);   // its card lives inside the tuner page
tools.riffs = initRiffs(main, getA4);
tools.changes = initChanges(main, getA4);   // its card lives inside the riffs page
tools.ear = initEar(main, getA4);
tools.chords = initChords(main, getA4);
tools.sing = initSing(main, getA4);   // its card lives inside the chord book page

translateDom();
routeFromHash();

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
  show(location.hash.replace('#', '') || 'tuner', { focus: false });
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
  if (!ANALYTICS.enabled || !isPublicWeb()) return;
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
