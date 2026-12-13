// Note maths, tunings, intervals and chord shapes. No DOM, no audio: pure data and functions
// so the tuner, the drone, the ear trainer and the chord book all agree on what a note is.

export const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

// MIDI 69 is A4. Everything hangs off that and the chosen reference pitch.
export const A4_MIDI = 69;

export function midiToFreq(midi, a4 = 440) {
  return a4 * Math.pow(2, (midi - A4_MIDI) / 12);
}

export function freqToMidiFloat(freq, a4 = 440) {
  return A4_MIDI + 12 * Math.log2(freq / a4);
}

/** Nearest note plus how far off it is, in cents (-50..+50). */
export function describePitch(freq, a4 = 440) {
  const exact = freqToMidiFloat(freq, a4);
  const midi = Math.round(exact);
  const cents = Math.round((exact - midi) * 100);
  return {
    midi,
    cents,
    name: NOTES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    target: midiToFreq(midi, a4),
  };
}

export function noteLabel(midi) {
  return NOTES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

// --------------------------------------------------------------------- tunings

// Strings run low to high. Values are MIDI numbers.
export const TUNINGS = [
  { id: 'standard', labelKey: 'tune.standard', strings: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd', labelKey: 'tune.dropd', strings: [38, 45, 50, 55, 59, 64] },
  { id: 'halfstep', labelKey: 'tune.halfstep', strings: [39, 44, 49, 54, 58, 63] },
  { id: 'fullstep', labelKey: 'tune.fullstep', strings: [38, 43, 48, 53, 57, 62] },
  { id: 'openg', labelKey: 'tune.openg', strings: [38, 43, 50, 55, 59, 62] },
  { id: 'opend', labelKey: 'tune.opend', strings: [38, 45, 50, 54, 57, 62] },
  { id: 'dadgad', labelKey: 'tune.dadgad', strings: [38, 45, 50, 55, 57, 62] },
  { id: 'bass', labelKey: 'tune.bass', strings: [28, 33, 38, 43] },
  { id: 'bass5', labelKey: 'tune.bass5', strings: [23, 28, 33, 38, 43] },
  { id: 'ukulele', labelKey: 'tune.ukulele', strings: [67, 60, 64, 69] },
  { id: 'chromatic', labelKey: 'tune.chromatic', strings: null },
];

// ------------------------------------------------------------------- intervals

export const INTERVALS = [
  { semitones: 1, nameKey: 'int.1', common: false },
  { semitones: 2, nameKey: 'int.2', common: false },
  { semitones: 3, nameKey: 'int.3', common: true  },
  { semitones: 4, nameKey: 'int.4', common: true  },
  { semitones: 5, nameKey: 'int.5', common: true  },
  { semitones: 6, nameKey: 'int.6', common: false },
  { semitones: 7, nameKey: 'int.7', common: true  },
  { semitones: 8, nameKey: 'int.8', common: false },
  { semitones: 9, nameKey: 'int.9', common: false },
  { semitones: 10, nameKey: 'int.10', common: false },
  { semitones: 11, nameKey: 'int.11', common: false },
  { semitones: 12, nameKey: 'int.12', common: true  },
];

// ---------------------------------------------------------------------- tempo

export const TEMPO_NAMES = [
  [0,   'Grave'], [40,  'Largo'],   [52,  'Adagio'],  [68,  'Andante'],
  [88,  'Moderato'], [112, 'Allegro'], [144, 'Vivace'], [168, 'Presto'], [200, 'Prestissimo'],
];

export function tempoName(bpm) {
  let found = TEMPO_NAMES[0][1];
  for (const [floor, name] of TEMPO_NAMES) if (bpm >= floor) found = name;
  return found;
}

// --------------------------------------------------------------------- chords

export const CHORD_TYPES = [
  { id: 'maj', labelKey: 'type.maj', suffix: '',      intervals: [0, 4, 7] },
  { id: 'min', labelKey: 'type.min', suffix: 'm',     intervals: [0, 3, 7] },
  { id: 'dom7', labelKey: 'type.dom7', suffix: '7',     intervals: [0, 4, 7, 10] },
  { id: 'maj7', labelKey: 'type.maj7', suffix: 'maj7',  intervals: [0, 4, 7, 11] },
  { id: 'min7', labelKey: 'type.min7', suffix: 'm7',    intervals: [0, 3, 7, 10] },
  { id: 'sus4', labelKey: 'type.sus4', suffix: 'sus4',  intervals: [0, 5, 7] },
  { id: 'sus2', labelKey: 'type.sus2', suffix: 'sus2',  intervals: [0, 2, 7] },
  { id: 'maj6', labelKey: 'type.maj6', suffix: '6',     intervals: [0, 4, 7, 9] },
  { id: 'min6', labelKey: 'type.min6', suffix: 'm6',    intervals: [0, 3, 7, 9] },
  { id: 'add9', labelKey: 'type.add9', suffix: 'add9',  intervals: [0, 2, 4, 7] },
  { id: 'dom9', labelKey: 'type.dom9', suffix: '9',     intervals: [0, 2, 4, 7, 10] },
  { id: 'maj9', labelKey: 'type.maj9', suffix: 'maj9',  intervals: [0, 2, 4, 7, 11] },
  { id: 'min9', labelKey: 'type.min9', suffix: 'm9',    intervals: [0, 2, 3, 7, 10] },
  { id: 'dom13', labelKey: 'type.dom13', suffix: '13',  intervals: [0, 2, 4, 7, 9, 10] },
  { id: 'dim', labelKey: 'type.dim', suffix: 'dim',   intervals: [0, 3, 6] },
  { id: 'dim7', labelKey: 'type.dim7', suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { id: 'aug', labelKey: 'type.aug', suffix: 'aug',   intervals: [0, 4, 8] },
  { id: 'm7b5', labelKey: 'type.m7b5', suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  { id: 'dom7sus4', labelKey: 'type.dom7sus4', suffix: '7sus4', intervals: [0, 5, 7, 10] },
  // An 11 has no third: the third and the eleventh a semitone apart is the reason nobody
  // voices both. Its A form is a plain barre, which is exactly why a barre with no third in it
  // sounds suspended.
  { id: 'dom11', labelKey: 'type.dom11', suffix: '11', intervals: [0, 2, 5, 7, 10] },
  { id: 'maj69', labelKey: 'type.maj69', suffix: '6/9', intervals: [0, 2, 4, 7, 9] },
];

// Movable shapes, written as frets relative to the barre. null means the string is not played.
// Index 0 is the lowest string.
//
// These were not copied from memory, they were derived. With the barre at fret f, the interval
// each string sounds above the root is fixed by the tuning:
//   E form, root on string 6:  [r6, 5+r5, 10+r4, 3+r3, 7+r2, r1]  (mod 12)
//   A form, root on string 5:  [r5, 5+r4, 10+r3, 2+r2, 7+r1]      (mod 12)
// `npm run check:chords` walks every root and type and fails if a shape sounds anything the
// chord does not contain, or leaves out a note it does, so a wrong fingering cannot ship.
const MOVABLE = {
  maj:  { E: [0, 2, 2, 1, 0, 0],    A: [null, 0, 2, 2, 2, 0] },
  min:  { E: [0, 2, 2, 0, 0, 0],    A: [null, 0, 2, 2, 1, 0] },
  dom7: { E: [0, 2, 0, 1, 0, 0],    A: [null, 0, 2, 0, 2, 0] },
  maj7: { E: [0, 2, 1, 1, 0, 0],    A: [null, 0, 2, 1, 2, 0] },
  min7: { E: [0, 2, 0, 0, 0, 0],    A: [null, 0, 2, 0, 1, 0] },
  sus4: { E: [0, 2, 2, 2, 0, 0],    A: [null, 0, 2, 2, 3, 0] },
  sus2: { E: [0, 2, 4, 4, 0, 0],    A: [null, 0, 2, 2, 0, 0] },
  maj6: { E: [0, 2, 2, 1, 2, 0],    A: [null, 0, 2, 2, 2, 2] },
  min6: { E: [0, 2, 2, 0, 2, 0],    A: [null, 0, 2, 2, 1, 2] },
  add9: { E: [0, 2, 2, 1, 0, 2],    A: [null, 0, 2, 4, 2, 0] },
  dom9: { E: [0, 2, 0, 1, 0, 2],    A: [null, 0, 2, 4, 2, 3] },
  maj9: { E: [0, 2, 1, 1, 0, 2],    A: [null, 0, 2, 4, 2, 4] },
  min9: { E: [0, 2, 0, 0, 0, 2],    A: [null, 0, 2, 4, 1, 3] },
  // A 13 leaves out the 9th in the E form and the 5th in the A form. Both are the usual
  // omissions: six notes do not fit under six strings with a hand on them.
  dom13: { E: [0, 2, 0, 1, 2, 2],   A: [null, 0, 2, 0, 2, 2] },
  // The diminished triad has nowhere to put a note on the top two strings inside the hand, so
  // they are muted rather than stretched for.
  dim:  { E: [0, 1, 2, 0, null, null], A: [null, 0, 1, 2, 1, null] },
  dim7: { E: [0, 1, 2, 0, 2, 0],    A: [null, 0, 1, 2, 1, 2] },
  aug:  { E: [0, 3, 2, 1, 1, 0],    A: [null, 0, 3, 2, 2, 1] },
  m7b5: { E: [0, 1, 0, 0, 3, 0],    A: [null, 0, 1, 2, 1, 3] },
  dom7sus4: { E: [0, 2, 0, 2, 0, 0], A: [null, 0, 2, 0, 3, 0] },
  dom11: { E: [0, 2, 0, 2, 0, 2],   A: [null, 0, 0, 0, 0, 0] },
  maj69: { E: [0, 2, 2, 1, 2, 2],   A: [null, 0, 2, 4, 2, 2] },
};

// Open shapes people actually play, as absolute frets. These beat the movable form when present.
const OPEN = {
  'C-maj':  [null, 3, 2, 0, 1, 0],
  'A-maj':  [null, 0, 2, 2, 2, 0],
  'G-maj':  [3, 2, 0, 0, 0, 3],
  'E-maj':  [0, 2, 2, 1, 0, 0],
  'D-maj':  [null, null, 0, 2, 3, 2],
  'A-min':  [null, 0, 2, 2, 1, 0],
  'E-min':  [0, 2, 2, 0, 0, 0],
  'D-min':  [null, null, 0, 2, 3, 1],
  'A-dom7': [null, 0, 2, 0, 2, 0],
  'E-dom7': [0, 2, 0, 1, 0, 0],
  'D-dom7': [null, null, 0, 2, 1, 2],
  'G-dom7': [3, 2, 0, 0, 0, 1],
  'C-dom7': [null, 3, 2, 3, 1, 0],
  'B-dom7': [null, 2, 1, 2, 0, 2],
  'C-maj7': [null, 3, 2, 0, 0, 0],
  'A-maj7': [null, 0, 2, 1, 2, 0],
  'D-maj7': [null, null, 0, 2, 2, 2],
  'G-maj7': [3, 2, 0, 0, 0, 2],
  'E-maj7': [0, 2, 1, 1, 0, 0],
  'A-min7': [null, 0, 2, 0, 1, 0],
  'E-min7': [0, 2, 0, 0, 0, 0],
  'D-min7': [null, null, 0, 2, 1, 1],
  'A-sus4': [null, 0, 2, 2, 3, 0],
  'D-sus4': [null, null, 0, 2, 3, 3],
  'E-sus4': [0, 2, 2, 2, 0, 0],
  'D-sus2': [null, null, 0, 2, 3, 0],
  'A-sus2': [null, 0, 2, 2, 0, 0],
  'C-add9': [null, 3, 2, 0, 3, 3],
  'G-maj6': [3, 2, 0, 0, 0, 0],
};

const STANDARD = [40, 45, 50, 55, 59, 64];

/**
 * Pick a fingering for a chord on a standard-tuned guitar.
 * Returns { frets, baseFret, barre } where frets are absolute and baseFret is the
 * lowest fret the diagram should start on.
 */
/**
 * Put a different note in the bass, for a slash chord like C/G.
 *
 * The bass has to be the lowest note that sounds, so whichever string carries it, every string
 * below it is muted. Candidates are scored by how far the fret sits from the hand's position,
 * not by how low the string is: G/B wants B on the A string at the second fret, not on the low
 * E at the seventh, and the distance is what tells those two apart.
 */
function withBass(shape, bassPc) {
  let best = null;
  for (let s = 0; s < 3; s++) {
    for (let f = 0; f <= 12; f++) {
      if ((STANDARD[s] + f) % 12 !== bassPc) continue;
      const cost = Math.abs(f - shape.baseFret) + s * 0.5;
      if (!best || cost < best.cost) best = { s, f, cost };
    }
  }
  if (!best) return shape;

  const frets = shape.frets.map((x, i) => (i < best.s ? null : x));
  frets[best.s] = best.f;
  const played = frets.filter((f) => f !== null && f > 0);
  const min = played.length ? Math.min(...played) : 1;
  // A barre drawn at a fret that is now muted underneath would be a lie about the hand.
  const barre = shape.barre && best.s <= shape.barre.from
    ? shape.barre
    : (shape.barre ? { ...shape.barre, from: Math.max(shape.barre.from, best.s + 1) } : null);
  return {
    frets,
    baseFret: min > 4 ? min : 1,
    barre: barre && barre.from <= barre.to ? barre : null,
    bass: bassPc,
  };
}

export function chordShape(rootPc, typeId, bassPc = null) {
  const shape = baseShape(rootPc, typeId);
  if (bassPc === null || bassPc === rootPc) return shape;
  return withBass(shape, bassPc);
}

function baseShape(rootPc, typeId) {
  const openKey = `${NOTES[rootPc].replace('♯', '#')}-${typeId}`
    .replace('C#', 'Cs').replace('D#', 'Ds').replace('F#', 'Fs')
    .replace('G#', 'Gs').replace('A#', 'As');
  const plainKey = `${NOTES[rootPc]}-${typeId}`;
  const open = OPEN[plainKey] || OPEN[openKey];
  if (open) return { frets: open, baseFret: 1, barre: null };

  const eFret = ((rootPc - 4) % 12 + 12) % 12;   // string 6 open is E
  const aFret = ((rootPc - 9) % 12 + 12) % 12;   // string 5 open is A
  const useE = eFret > 0 && (eFret <= aFret || aFret === 0);
  const barreFret = useE ? eFret : (aFret === 0 ? 12 : aFret);
  const template = MOVABLE[typeId][useE ? 'E' : 'A'];

  const frets = template.map((f) => (f === null ? null : f + barreFret));
  const played = frets.filter((f) => f !== null);
  const min = Math.min(...played);
  const first = frets.findIndex((f) => f !== null);
  const last = frets.reduce((acc, f, i) => (f !== null ? i : acc), first);
  return {
    frets,
    baseFret: min > 4 ? min : 1,
    // Only as far as the strings that actually sound. A diminished triad mutes the top two,
    // and a barre drawn under them would be telling the player to hold something they are not
    // playing.
    barre: { fret: barreFret, from: Math.max(first, useE ? 0 : 1), to: last },
  };
}

/** The MIDI notes a fingering actually sounds, low to high. */
export function shapeNotes(frets) {
  const out = [];
  frets.forEach((f, i) => { if (f !== null) out.push(STANDARD[i] + f); });
  return out;
}

/** The pitch classes in the chord, named, in order. Flats when the player asked for flats. */
export function chordTones(rootPc, typeId, useFlats = false) {
  const names = useFlats ? FLAT_NAMES : NOTES;
  const type = CHORD_TYPES.find((t) => t.id === typeId);
  return type.intervals.map((i) => names[(rootPc + i) % 12]);
}

export function noteName(pc, useFlats = false) {
  return (useFlats ? FLAT_NAMES : NOTES)[((pc % 12) + 12) % 12];
}
