// Chord book. Draws a fretboard diagram in SVG and can play the shape.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus, blip } from './audio.js';
import { NOTES, CHORD_TYPES, chordShape, shapeNotes, chordTones, noteName, midiToFreq } from './theory.js';

const W = 190, H = 230;
const LEFT = 30, TOP = 44;
const STRING_GAP = 26, FRET_GAP = 34, FRETS = 5;

export function chordDiagram(shape) {
  const { frets, baseFret, barre } = shape;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('class', 'chord-svg');
  svg.setAttribute('role', 'img');

  const add = (tag, attrs, text) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    svg.appendChild(el);
    return el;
  };

  const x = (s) => LEFT + s * STRING_GAP;
  const y = (f) => TOP + f * FRET_GAP;

  // Nut, or the fret number when the shape sits further up the neck.
  if (baseFret === 1) {
    add('rect', { x: LEFT - 2, y: TOP - 6, width: STRING_GAP * 5 + 4, height: 6, rx: 2, fill: '#A8A8B3' });
  } else {
    add('text', { x: LEFT - 14, y: TOP + 20, fill: '#A8A8B3', 'font-size': 13, 'text-anchor': 'end', 'font-family': 'ui-monospace, monospace' }, String(baseFret));
  }

  for (let f = 0; f <= FRETS; f++) {
    add('line', { x1: x(0), y1: y(f), x2: x(5), y2: y(f), stroke: '#2E2E36', 'stroke-width': 2 });
  }
  for (let s = 0; s < 6; s++) {
    add('line', { x1: x(s), y1: TOP, x2: x(s), y2: y(FRETS), stroke: '#3A3A44', 'stroke-width': 2 });
  }

  if (barre) {
    const rel = barre.fret - baseFret;
    if (rel >= 0 && rel < FRETS) {
      add('rect', {
        x: x(barre.from) - 9, y: y(rel) + FRET_GAP / 2 - 9,
        width: (barre.to - barre.from) * STRING_GAP + 18, height: 18,
        rx: 9, fill: '#F5A524',
      });
    }
  }

  frets.forEach((fret, s) => {
    if (fret === null) {
      add('text', { x: x(s), y: TOP - 14, fill: '#71717A', 'font-size': 14, 'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace' }, 'x');
      return;
    }
    if (fret === 0) {
      add('circle', { cx: x(s), cy: TOP - 19, r: 5, fill: 'none', stroke: '#A8A8B3', 'stroke-width': 2 });
      return;
    }
    const rel = fret - baseFret;
    if (rel < 0 || rel >= FRETS) return;
    const isBarreNote = barre && fret === barre.fret && s >= barre.from && s <= barre.to;
    if (isBarreNote) return;
    add('circle', { cx: x(s), cy: y(rel) + FRET_GAP / 2, r: 9, fill: '#F5A524' });
  });

  return svg;
}

const LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** "C", "F#", "Bb" into a pitch class. Null for anything else. */
function noteToPc(text) {
  const m = text.trim().match(/^([A-Ga-g])\s*([#b]?)$/);
  if (!m) return null;
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return ((LETTER[m[1].toLowerCase()] + shift) % 12 + 12) % 12;
}

// "Cmaj7", "F#m", "Bb7", "Asus4", "Cadd9", "G13", "C/G", "g".
// Returns { pc, typeId, bassPc } or null. bassPc is null unless a slash was written.
export function parseChordName(text) {
  const clean = text.trim().replace(/\u266F/g, '#').replace(/\u266D/g, 'b')
    .replace(/6\s*\/\s*9/g, '69');   // the one slash on a chart that is not a bass note

  // A slash chord is the chord, then the note that goes in the bass.
  const parts = clean.split('/');
  if (parts.length > 2) return null;
  let bassPc = null;
  if (parts.length === 2) {
    bassPc = noteToPc(parts[1]);
    if (bassPc === null) return null;
  }

  const m = parts[0].match(/^([A-Ga-g])\s*([#b]?)\s*(.*)$/);
  if (!m) return null;

  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const pc = ((LETTER[m[1].toLowerCase()] + shift) % 12 + 12) % 12;

  const raw = m[3].replace(/\s+/g, '');

  // One letter where case is the whole meaning. On a chart CM7 is a major seventh and Cm7 is a
  // minor one, and everything below lowercases, so CM7 was silently coming out as Cm7: not a
  // rejection the player would notice, a different chord. This has to be read before the
  // lowercasing. The triangle is the same thing written the other common way.
  const UPPER = {
    'M': 'maj', 'M7': 'maj7', 'M9': 'maj9', 'M6': 'maj6',
    '\u0394': 'maj7', '\u03947': 'maj7', '^': 'maj7', '^7': 'maj7',
  };
  if (UPPER[raw]) return { pc, typeId: UPPER[raw], bassPc };

  // Longest suffix first, so "maj7" is not read as "maj" and "min7" not as "min". The same
  // sort is why "maj9" is not read as "m" plus the rest, and why "add9" beats "a".
  const suffix = raw.toLowerCase();
  const table = [
    ['maj7', 'maj7'], ['ma7', 'maj7'], ['m7', 'min7'], ['min7', 'min7'], ['-7', 'min7'],
    ['sus4', 'sus4'], ['sus2', 'sus2'], ['sus', 'sus4'],
    ['dom7', 'dom7'], ['7', 'dom7'],
    ['add9', 'add9'], ['add2', 'add9'],
    ['maj9', 'maj9'], ['ma9', 'maj9'],
    ['min9', 'min9'], ['m9', 'min9'], ['-9', 'min9'],
    ['9', 'dom9'],
    ['6', 'maj6'], ['maj6', 'maj6'],
    ['m6', 'min6'], ['min6', 'min6'], ['-6', 'min6'],
    ['13', 'dom13'],
    // Lead sheet shorthand. On a chart a suspension is written as the interval alone, so E4 is
    // Esus4 and A2 is Asus2. It is how the chords in a worship or pop chart are actually
    // spelled, and it has to be read before the single letter qualities below.
    ['4', 'sus4'], ['2', 'sus2'],
    ['dim7', 'dim7'], ['o7', 'dim7'], ['\u00B07', 'dim7'],
    ['dim', 'dim'], ['o', 'dim'], ['\u00B0', 'dim'],
    ['aug', 'aug'], ['+', 'aug'], ['+5', 'aug'], ['aug5', 'aug'],
    ['m7b5', 'm7b5'], ['min7b5', 'm7b5'], ['-7b5', 'm7b5'], ['\u00F8', 'm7b5'], ['\u00F87', 'm7b5'],
    ['7sus4', 'dom7sus4'], ['7sus', 'dom7sus4'],
    ['11', 'dom11'], ['9sus4', 'dom11'], ['9sus', 'dom11'],
    ['69', 'maj69'],
    ['maj', 'maj'], ['major', 'maj'],
    ['min', 'min'], ['minor', 'min'], ['m', 'min'], ['-', 'min'],
    ['', 'maj'],
  ];
  // Check the specific spellings before the one letter ones.
  for (const [written, id] of table.sort((a, b) => b[0].length - a[0].length)) {
    if (suffix === written) return { pc, typeId: id, bassPc };
  }
  return null;
}

export function initChords(root, getA4) {
  const $ = (id) => root.querySelector(id);
  const rootSel = $('#chord-root');
  const typeSel = $('#chord-type');
  const stage = $('#chord-diagram');
  const nameEl = $('#chord-name');
  const notesEl = $('#chord-notes');
  const playBtn = $('#chord-play');

  NOTES.forEach((n, i) => {
    const o = document.createElement('option');
    o.value = String(i); o.textContent = n;
    rootSel.appendChild(o);
  });
  CHORD_TYPES.forEach((t) => {
    const o = document.createElement('option');
    o.value = t.id; o.textContent = tr(t.labelKey);
    typeSel.appendChild(o);
  });

  let shape = null;
  let bus = null;
  let useFlats = false;   // a player who types Bb should be shown B flat, not A sharp
  // Only the search box can set a slash bass, because the two dropdowns have nowhere to say it.
  // Touching either dropdown therefore clears it, or C/G would quietly become Dm/G.
  let bassPc = null;

  function render() {
    const pc = Number(rootSel.value);
    const type = CHORD_TYPES.find((t) => t.id === typeSel.value);
    shape = chordShape(pc, type.id, bassPc);

    stage.innerHTML = '';
    const svg = chordDiagram(shape);
    const fingering = shape.frets.map((f) => (f === null ? 'x' : f)).join(' ');
    svg.setAttribute('aria-label', tr('chord.diagram', { name: noteName(pc, useFlats) + type.suffix, frets: fingering }));
    stage.appendChild(svg);

    const plain = `${noteName(pc, useFlats)} ${tr(type.labelKey).toLowerCase()}`;
    nameEl.textContent = bassPc === null || bassPc === pc
      ? plain
      : tr('chord.overbass', { chord: plain, bass: noteName(bassPc, useFlats) });
    const tones = chordTones(pc, type.id, useFlats);
    notesEl.textContent = bassPc === null || bassPc === pc
      ? tones.join('  ')
      : `${noteName(bassPc, useFlats)}  ${tones.join('  ')}`;
  }

  playBtn.addEventListener('click', () => {
    if (!shape) return;
    ensureAudio();
    killBus(bus);
    bus = createBus();
    const c = audioCtx();
    const t = c.currentTime + 0.06;
    shapeNotes(shape.frets).forEach((midi, i) => {
      blip(midiToFreq(midi, getA4()), t + i * 0.055, { duration: 1.4, type: 'triangle', gain: 0.16, destination: bus });
    });
  });

  const fromDropdown = () => { search.value = ''; searchNote.hidden = true; useFlats = false; bassPc = null; render(); };
  rootSel.addEventListener('change', fromDropdown);
  typeSel.addEventListener('change', fromDropdown);

  const search = root.querySelector('#chord-search');
  const searchNote = root.querySelector('#chord-search-miss');
  search.addEventListener('input', () => {
    const text = search.value.trim();
    if (!text) { searchNote.hidden = true; return; }
    const hit = parseChordName(text);
    if (!hit) {
      searchNote.hidden = false;
      searchNote.textContent = tr('chord.notfound', { text });
      return;
    }
    searchNote.hidden = true;
    useFlats = /b/.test(text.slice(1, 2));
    bassPc = hit.bassPc;
    rootSel.value = String(hit.pc);
    typeSel.value = hit.typeId;
    render();
  });

  render();

  function retranslate() {
    const keepRoot = rootSel.value, keepType = typeSel.value;
    typeSel.innerHTML = '';
    CHORD_TYPES.forEach((ty) => {
      const o = document.createElement('option');
      o.value = ty.id; o.textContent = tr(ty.labelKey);
      typeSel.appendChild(o);
    });
    rootSel.value = keepRoot; typeSel.value = keepType;
    render();
  }

  return { stop: () => { killBus(bus); bus = null; }, retranslate };
}
