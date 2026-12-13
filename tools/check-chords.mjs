// Every chord shape the book can draw, checked against the chord it claims to be.
//
// A fingering diagram is a promise. If the dots sound a note the chord does not contain, or
// leave out one it does, the app is teaching the wrong thing and nobody can tell by looking.
// This walks all of them and fails loudly instead.
//
//   node tools/check-chords.mjs
//
// It checks four things per shape: the notes sounded are exactly the chord's notes, the root
// (or the written bass, for a slash chord) is the lowest note, the fretted span fits a hand,
// and nothing is unreachable.

import { NOTES, CHORD_TYPES, chordShape, shapeNotes } from '../docs/js/theory.js';
import { parseChordName } from '../docs/js/chords.js';

const MAX_SPAN = 5;        // frets from the lowest fretted note to the highest
const fails = [];
const warn = [];

// Notes a voicing is allowed to leave out. Six notes do not fit under six strings with a hand
// on them, so players drop the ones that carry the least: the fifth first, because it says
// nothing the root has not already said, and then the ninth in a 13 chord. The root, the third
// and the seventh are what make the chord that chord, and dropping one of those is a bug.
// The open C7 in this repo omits its fifth, which is the standard voicing, not a mistake.
const OPTIONAL = { dom13: [7, 2] };
const optionalFor = (typeId) => OPTIONAL[typeId] || [7];

function pcsOf(frets) {
  return new Set(shapeNotes(frets).map((m) => ((m % 12) + 12) % 12));
}

function checkBarre(name, shape) {
  if (!shape.barre) return;
  const { from, to } = shape.barre;
  if (to < from) { fails.push(`${name}: barre runs backwards`); return; }
  for (let i = from; i <= to; i++) {
    if (shape.frets[i] === null) fails.push(`${name}: barre covers string ${i + 1}, which is muted`);
  }
}

function check(name, frets, wantPcs, bassPc, droppable = new Set()) {
  const got = pcsOf(frets);
  const missing = [...wantPcs].filter((p) => !got.has(p) && !droppable.has(p));
  const dropped = [...wantPcs].filter((p) => !got.has(p) && droppable.has(p));
  const extra = [...got].filter((p) => !wantPcs.has(p));
  if (missing.length) fails.push(`${name}: missing ${missing.map((p) => NOTES[p]).join(',')}`);
  if (dropped.length) warn.push(`${name}: voicing omits ${dropped.map((p) => NOTES[p]).join(',')}`);
  if (extra.length) fails.push(`${name}: sounds ${extra.map((p) => NOTES[p]).join(',')} which is not in the chord`);

  const notes = shapeNotes(frets);
  if (!notes.length) { fails.push(`${name}: nothing is played`); return; }
  const lowestPc = ((notes[0] % 12) + 12) % 12;
  if (lowestPc !== bassPc) {
    warn.push(`${name}: lowest note is ${NOTES[lowestPc]}, expected ${NOTES[bassPc]}`);
  }

  const fretted = frets.filter((f) => f !== null && f > 0);
  if (fretted.length) {
    const span = Math.max(...fretted) - Math.min(...fretted) + 1;
    if (span > MAX_SPAN) fails.push(`${name}: span of ${span} frets is not playable`);
    if (Math.max(...fretted) > 15) fails.push(`${name}: fret ${Math.max(...fretted)} is off the neck`);
  }
}

// ------------------------------------------------------------ every root and type
let count = 0;
for (let pc = 0; pc < 12; pc++) {
  for (const type of CHORD_TYPES) {
    const name = NOTES[pc] + type.suffix;
    const want = new Set(type.intervals.map((i) => (pc + i) % 12));
    const drop = new Set(optionalFor(type.id).map((i) => (pc + i) % 12));
    const shape = chordShape(pc, type.id);
    check(name, shape.frets, want, pc, drop);
    checkBarre(name, shape);
    count += 1;
  }
}

// ------------------------------------------------------------------- slash chords
const SLASH = ['C/G', 'C/E', 'D/F#', 'G/B', 'Am/G', 'F/C', 'E/B', 'Dm/A', 'A/C#', 'G/F'];
for (const text of SLASH) {
  const hit = parseChordName(text);
  if (!hit) { fails.push(`${text}: will not parse`); continue; }
  const type = CHORD_TYPES.find((t) => t.id === hit.typeId);
  const want = new Set(type.intervals.map((i) => (hit.pc + i) % 12));
  want.add(hit.bassPc);   // the bass note may sit outside the chord, as in G/F
  const drop = new Set(optionalFor(hit.typeId).map((i) => (hit.pc + i) % 12));
  check(text, chordShape(hit.pc, hit.typeId, hit.bassPc).frets, want, hit.bassPc, drop);
  count += 1;
}

// ------------------------------------------------------------------- the spellings
const SPELLINGS = [
  ['C', 'maj'], ['Cm', 'min'], ['C7', 'dom7'], ['Cmaj7', 'maj7'], ['Cm7', 'min7'],
  ['Csus4', 'sus4'], ['Csus', 'sus4'], ['Csus2', 'sus2'], ['C6', 'maj6'], ['Cm6', 'min6'],
  ['Cadd9', 'add9'], ['Cadd2', 'add9'], ['C9', 'dom9'], ['Cmaj9', 'maj9'], ['Cm9', 'min9'],
  ['C13', 'dom13'], ['F#m', 'min'], ['Bb7', 'dom7'],
  // Lead sheet shorthand: the suspension written as the interval on its own.
  ['E4', 'sus4'], ['A4', 'sus4'], ['D4', 'sus4'], ['A2', 'sus2'], ['E2', 'sus2'],
  // Case is the whole meaning here, and getting it wrong gives a different chord rather than
  // an error, which is the kind of wrong nobody notices.
  ['CM7', 'maj7'], ['Cm7', 'min7'], ['CM9', 'maj9'], ['Cm9', 'min9'],
  ['CM', 'maj'], ['Cm', 'min'], ['CM6', 'maj6'], ['Cm6', 'min6'],
  ['C\u03947', 'maj7'], ['C^7', 'maj7'], ['F#M7', 'maj7'], ['BbM7', 'maj7'],
  ['Cdim', 'dim'], ['Co', 'dim'], ['C\u00B0', 'dim'],
  ['Cdim7', 'dim7'], ['Co7', 'dim7'], ['C\u00B07', 'dim7'],
  ['Caug', 'aug'], ['C+', 'aug'], ['Caug5', 'aug'],
  ['Cm7b5', 'm7b5'], ['C-7b5', 'm7b5'], ['C\u00F8', 'm7b5'], ['Cmin7b5', 'm7b5'],
  ['C7sus4', 'dom7sus4'], ['C7sus', 'dom7sus4'],
  ['C11', 'dom11'], ['C9sus4', 'dom11'],
  ['C6/9', 'maj69'], ['C69', 'maj69'], ['F#6/9', 'maj69'],
];

// The shorthand has to work on every root, not just the two that came up, sharps and flats
// included, and it has to give the same chord as spelling it out in full.
for (const letter of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
  for (const accidental of ['', '#', 'b']) {
    const root = letter + accidental;
    for (const [short, long, want] of [['4', 'sus4', 'sus4'], ['2', 'sus2', 'sus2']]) {
      const a = parseChordName(root + short);
      const b = parseChordName(root + long);
      if (!a) fails.push(`${root}${short}: will not parse`);
      else if (a.typeId !== want) fails.push(`${root}${short}: read as ${a.typeId}, expected ${want}`);
      else if (!b || a.pc !== b.pc || a.typeId !== b.typeId) {
        fails.push(`${root}${short} and ${root}${long} disagree`);
      }
      count += 1;
    }
  }
}

// A real chart Barak typed in, every token of it, so the whole line has to read.
const PROGRESSION = 'A | A/C# | F#m F#m/E | D E4 | E | A | A';
for (const token of PROGRESSION.split(/[\s|]+/).filter(Boolean)) {
  if (!parseChordName(token)) fails.push(`progression token ${token}: will not parse`);
  count += 1;
}
for (const [text, want] of SPELLINGS) {
  const hit = parseChordName(text);
  if (!hit) fails.push(`${text}: will not parse`);
  else if (hit.typeId !== want) fails.push(`${text}: read as ${hit.typeId}, expected ${want}`);
  count += 1;
}

console.log(`checked ${count} shapes and spellings`);
for (const w of warn) console.log('  note: ' + w);
if (fails.length) {
  console.log('\nFAILED:');
  for (const f of fails) console.log('  ' + f);
  process.exit(1);
}
console.log('all good');
