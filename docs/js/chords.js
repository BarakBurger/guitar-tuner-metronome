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

// "Cmaj7", "F#m", "Bb7", "Asus4", "g". Returns { pc, typeId } or null.
export function parseChordName(text) {
  const clean = text.trim().replace(/\u266F/g, '#').replace(/\u266D/g, 'b');
  const m = clean.match(/^([A-Ga-g])\s*([#b]?)\s*(.*)$/);
  if (!m) return null;

  const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()];
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const pc = ((base + shift) % 12 + 12) % 12;

  // Longest suffix first, so "maj7" is not read as "maj" and "min7" not as "min".
  const suffix = m[3].replace(/\s+/g, '').toLowerCase();
  const table = [
    ['maj7', 'maj7'], ['ma7', 'maj7'], ['m7', 'min7'], ['min7', 'min7'], ['-7', 'min7'],
    ['sus4', 'sus4'], ['sus', 'sus4'],
    ['dom7', 'dom7'], ['7', 'dom7'],
    ['maj', 'maj'], ['major', 'maj'],
    ['min', 'min'], ['minor', 'min'], ['m', 'min'], ['-', 'min'],
    ['', 'maj'],
  ];
  // Check the specific spellings before the one letter ones.
  for (const [written, id] of table.sort((a, b) => b[0].length - a[0].length)) {
    if (suffix === written) return { pc, typeId: id };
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

  function render() {
    const pc = Number(rootSel.value);
    const type = CHORD_TYPES.find((t) => t.id === typeSel.value);
    shape = chordShape(pc, type.id);

    stage.innerHTML = '';
    const svg = chordDiagram(shape);
    const fingering = shape.frets.map((f) => (f === null ? 'x' : f)).join(' ');
    svg.setAttribute('aria-label', tr('chord.diagram', { name: noteName(pc, useFlats) + type.suffix, frets: fingering }));
    stage.appendChild(svg);

    nameEl.textContent = `${noteName(pc, useFlats)} ${tr(type.labelKey).toLowerCase()}`;
    notesEl.textContent = chordTones(pc, type.id, useFlats).join('  ');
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

  rootSel.addEventListener('change', () => { search.value = ''; searchNote.hidden = true; useFlats = false; render(); });
  typeSel.addEventListener('change', () => { search.value = ''; searchNote.hidden = true; useFlats = false; render(); });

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
