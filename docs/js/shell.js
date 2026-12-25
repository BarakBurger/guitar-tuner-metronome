// The parts of the page that are identical on every tool's page: the top bar, the app store
// strip, the CMeIn footer and the About box.
//
// Each tool is its own page now, one real address each, so this markup would otherwise be
// copied into five files and drift apart within a week: the About text gets a sentence on one
// page and not the others, a store link is updated in four places out of five. It is injected
// from here instead, which is already how the navigation bar works. Every string keeps the
// data-i18n attribute it had when it was written by hand, so translateDom() still finds it.
//
// `up` is the way back to the site root from the page being rendered: '' at the root and '../'
// one folder down. Relative rather than root absolute on purpose, because the same files are
// served from four different places: a real domain, Android's https://localhost, iOS's
// capacitor://localhost and a dev server.

const topbarAndNav = `
  <header class="topbar">
    <span class="wordmark">Guitar&nbsp;Tuner <span class="wordmark-amp">&amp;</span> Metronome</span>
    <button type="button" class="ghost-btn" id="about-btn" aria-haspopup="dialog" data-i18n="shell.about">About</button>
  </header>

  <nav class="nav" aria-label="Tools" data-i18n-attr="aria-label:nav.label">
    <ul class="nav-list" id="nav-list"></ul>
  </nav>
`;

const storesAndPromo = `
  <section class="stores" id="stores" hidden aria-labelledby="stores-title">
    <h2 class="stores-title" id="stores-title" data-i18n="store.title">Get the app</h2>
    <p class="stores-note" data-i18n="store.note">The same five tools on your phone, offline, with nothing to sign up for.</p>
    <div class="stores-row">
      <a class="store-badge" id="store-ios" href="https://apps.apple.com/app/id6846354186" rel="noopener">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M16.3 12.8c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.8-2.2.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.6zM14 5.9c.6-.8 1-1.9.9-3-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.7-1.3z"/></svg>
        <span class="store-badge-text">
          <span class="store-badge-sub" data-i18n="store.on">Download on the</span>
          <span class="store-badge-name">App Store</span>
        </span>
        <span class="store-soon" data-i18n="store.soon">Coming soon</span>
      </a>
      <a class="store-badge" id="store-android" href="https://play.google.com/store/apps/details?id=com.cmein.music" rel="noopener">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M3.6 2.3c-.3.3-.5.8-.5 1.4v16.6c0 .6.2 1.1.5 1.4l.1.1 9.3-9.3v-.2L3.7 2.2l-.1.1z"/><path fill="currentColor" opacity=".75" d="M16.1 15.6l-3.1-3.1v-.2l3.1-3.1.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1-.1z"/><path fill="currentColor" opacity=".55" d="M16.2 15.5L13 12.3 3.6 21.7c.4.4 1 .4 1.7.1l10.9-6.3z"/><path fill="currentColor" opacity=".9" d="M16.2 8.5L5.3 2.2c-.7-.4-1.3-.3-1.7.1l9.4 9.4 3.2-3.2z"/></svg>
        <span class="store-badge-text">
          <span class="store-badge-sub" data-i18n="store.get">Get it on</span>
          <span class="store-badge-name">Google Play</span>
        </span>
        <span class="store-soon" data-i18n="store.soon">Coming soon</span>
      </a>
    </div>
  </section>

  <footer class="promo" id="promo" hidden aria-labelledby="promo-title">
    <p class="promo-kicker" id="promo-title">Built by CMeIn</p>
    <blockquote class="promo-prompt num" id="promo-prompt"></blockquote>
    <div class="promo-foot">
      <button type="button" class="promo-next" id="promo-next">Another prompt</button>
      <a class="promo-link" id="promo-link"
         href="https://cmein.com?utm_source=guitar-tuner&amp;utm_medium=web&amp;utm_campaign=footer" rel="noopener">
        What CMeIn makes from a few selfies
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13"/><path d="M13 6l6 6-6 6"/></svg>
      </a>
    </div>
  </footer>
`;

const aboutDialog = (up) => `
<dialog class="about" id="about-dialog" aria-labelledby="about-title">
  <h2 id="about-title" data-i18n="about.title">About this app</h2>
  <p data-i18n="about.what">Five free tools for practising: a tuner with a drone, a metronome, a riff trainer, an interval trainer and a chord book. Everything runs on your device. There is no account, no server and no tracking in the app, and the microphone is read locally and never leaves it.</p>
  <p data-i18n="about.copyright">The riff trainer ships original exercises and traditional tunes that are out of copyright. Tablature of copyrighted songs needs a licence from the music publisher, so none is included. Paste your own instead.</p>
  <p id="about-webcount" hidden data-i18n="about.webcount">This website counts visits, so we know how many people come. The app itself does not: it has no analytics at all.</p>
  <p id="about-credit" data-i18n="about.made">Made by the people behind CMeIn.</p>
  <label class="field about-lang">
    <span class="field-label" data-i18n="shell.language">Language</span>
    <select id="lang-select" class="select"></select>
  </label>
  <p><a href="${up}privacy.html" data-i18n="about.privacy">Privacy</a> &middot; <a href="https://github.com/BarakBurger/guitar-tuner-metronome" rel="noopener" data-i18n="about.source">Source on GitHub</a></p>
  <button type="button" class="btn btn-primary" id="about-close" data-i18n="about.close">Close</button>
</dialog>
`;

/** Put the shared chrome around the one panel this page carries. */
export function renderShell(main, up) {
  main.insertAdjacentHTML('beforebegin', topbarAndNav);
  main.insertAdjacentHTML('afterend', storesAndPromo);
  document.body.insertAdjacentHTML('beforeend', aboutDialog(up));
}
