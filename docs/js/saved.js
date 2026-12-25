// Sequences a player saves, kept on their own device and nowhere else.
//
// Two screens let you type a sequence of chords: the change trainer and the voice trainer. Both
// of them lose it the moment the app closes, which is the wrong behaviour for the one piece of
// text a player types over and over.
//
// There is no account and no server in this app, so saving means localStorage and nothing else.
// That is a promise worth printing on the screen rather than leaving implied, so every saved
// list carries a line saying the sequence stays on the device. It also sets the expectation
// that clearing the browser's data, or reinstalling, takes the list with it.
//
// The settings go in with the text. A sequence practised at 70bpm over two bars is a different
// exercise from the same chords at 140 over one, and restoring the chords without the tempo
// would throw away the half of it the player actually tuned.

import { t as tr } from './i18n.js';

const STORE_KEY = 'guitar-tuner-metronome';   // the same object the shell keeps a4 in
const MAX = 24;                               // a practice list, not an archive

function readAll() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
  catch { return {}; }
}

function writeAll(patch) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...readAll(), ...patch })); }
  catch { /* private browsing, or storage is off. The app still works, it just forgets. */ }
}

/**
 * One remembered setting, and the matching write.
 *
 * Each tool is its own page now, so leaving one and coming back is a real page load and
 * everything the player typed into it is gone. For most controls that is fine, but not for the
 * ones you set to match the song you are working on: a tempo of 76 is the whole point of
 * sitting down with the metronome, and finding 100 again on the way back is the app forgetting
 * the one thing it was told.
 */
export function readSetting(key, fallback) {
  const value = (readAll().settings || {})[key];
  return value === undefined ? fallback : value;
}

export function writeSetting(key, value) {
  writeAll({ settings: { ...(readAll().settings || {}), [key]: value } });
}

/** Every sequence saved under one slot, newest first. */
export function listSaved(slot) {
  const bucket = readAll().saved;
  const rows = bucket && Array.isArray(bucket[slot]) ? bucket[slot] : [];
  return rows.filter((r) => r && typeof r.text === 'string' && r.text.trim());
}

function putSaved(slot, rows) {
  const bucket = { ...(readAll().saved || {}) };
  bucket[slot] = rows.slice(0, MAX);
  writeAll({ saved: bucket });
}

const tidy = (text) => String(text || '').trim().replace(/\s+/g, ' ');

/**
 * Save one sequence. The text is the identity: saving the same chords twice updates the entry
 * and moves it to the front rather than filling the list with near duplicates.
 */
export function rememberSequence(slot, entry) {
  const text = tidy(entry.text);
  if (!text) return listSaved(slot);
  const rows = listSaved(slot).filter((r) => tidy(r.text).toLowerCase() !== text.toLowerCase());
  rows.unshift({ ...entry, text, at: Date.now() });
  putSaved(slot, rows);
  return listSaved(slot);
}

export function forgetSequence(slot, text) {
  const want = tidy(text).toLowerCase();
  putSaved(slot, listSaved(slot).filter((r) => tidy(r.text).toLowerCase() !== want));
  return listSaved(slot);
}

/**
 * Wire up one saved list.
 *
 *   slot      where these live in storage, 'prog' or 'sing'
 *   saveBtn   the button that saves what is on screen now
 *   listEl    where the saved entries are drawn
 *   noteEl    a line for "saved" and "nothing to save"
 *   collect   returns the entry to save, or null when there is nothing worth saving
 *   apply     puts a saved entry back on screen
 *   describe  the label on an entry's button
 */
export function initSavedList({ slot, saveBtn, listEl, noteEl, collect, apply, describe }) {
  let noteTimer = null;

  function say(key) {
    if (!noteEl) return;
    noteEl.hidden = false;
    noteEl.textContent = tr(key);
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { noteEl.hidden = true; noteEl.textContent = ''; }, 4000);
  }

  function paint() {
    const rows = listSaved(slot);
    listEl.innerHTML = '';
    if (!rows.length) {
      const empty = document.createElement('span');
      empty.className = 'hint';
      empty.textContent = tr('saved.none');
      listEl.appendChild(empty);
      return;
    }
    rows.forEach((row) => {
      const item = document.createElement('span');
      item.className = 'saved-item';

      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'preset-btn saved-open';
      open.textContent = describe ? describe(row) : row.text;
      open.setAttribute('aria-label', tr('saved.load', { text: row.text }));
      open.addEventListener('click', () => apply(row));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'saved-del';
      del.textContent = '×';
      del.setAttribute('aria-label', tr('saved.remove', { text: row.text }));
      del.addEventListener('click', () => { forgetSequence(slot, row.text); paint(); });

      item.append(open, del);
      listEl.appendChild(item);
    });
  }

  saveBtn.addEventListener('click', () => {
    const entry = collect();
    if (!entry || !tidy(entry.text)) { say('saved.nothing'); return; }
    rememberSequence(slot, entry);
    paint();
    say('saved.done');
  });

  paint();
  return { retranslate: paint };
}
