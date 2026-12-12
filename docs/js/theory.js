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
  { id: 'standard',   label: 'Guitar, standard (E A D G B E)', strings: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd',      label: 'Guitar, drop D (D A D G B E)',   strings: [38, 45, 50, 55, 59, 64] },
  { id: 'halfstep',   label: 'Guitar, half step down',         strings: [39, 44, 49, 54, 58, 63] },
  { id: 'fullstep',   label: 'Guitar, full step down',         strings: [38, 43, 48, 53, 57, 62] },
  { id: 'openg',      label: 'Guitar, open G (D G D G B D)',   strings: [38, 43, 50, 55, 59, 62] },
  { id: 'opend',      label: 'Guitar, open D (D A D F♯ A D)', strings: [38, 45, 50, 54, 57, 62] },
  { id: 'dadgad',     label: 'Guitar, DADGAD',                 strings: [38, 45, 50, 55, 57, 62] },
  { id: 'bass',       label: 'Bass, 4 string (E A D G)',       strings: [28, 33, 38, 43] },
  { id: 'bass5',      label: 'Bass, 5 string (B E A D G)',     strings: [23, 28, 33, 38, 43] },
  { id: 'ukulele',    label: 'Ukulele, standard (G C E A)',    strings: [67, 60, 64, 69] },
  { id: 'chromatic',  label: 'Chromatic (any note)',           strings: null },
];

// ------------------------------------------------------------------- intervals

export const INTERVALS = [
  { semitones: 1,  name: 'Minor 2nd',     common: false },
  { semitones: 2,  name: 'Major 2nd',     common: false },
  { semitones: 3,  name: 'Minor 3rd',     common: true  },
  { semitones: 4,  name: 'Major 3rd',     common: true  },
  { semitones: 5,  name: 'Perfect 4th',   common: true  },
  { semitones: 6,  name: 'Tritone',       common: false },
  { semitones: 7,  name: 'Perfect 5th',   common: true  },
  { semitones: 8,  name: 'Minor 6th',     common: false },
  { semitones: 9,  name: 'Major 6th',     common: false },
  { semitones: 10, name: 'Minor 7th',     common: false },
  { semitones: 11, name: 'Major 7th',     common: false },
  { semitones: 12, name: 'Octave',        common: true  },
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
  { id: 'maj',  label: 'Major',             suffix: '',      intervals: [0, 4, 7] },
  { id: 'min',  label: 'Minor',             suffix: 'm',     intervals: [0, 3, 7] },
  { id: 'dom7', label: 'Dominant 7th',      suffix: '7',     intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'Major 7th',         suffix: 'maj7',  intervals: [0, 4, 7, 11] },
  { id: 'min7', label: 'Minor 7th',         suffix: 'm7',    intervals: [0, 3, 7, 10] },
  { id: 'sus4', label: 'Suspended 4th',     suffix: 'sus4',  intervals: [0, 5, 7] },
];

// Movable shapes, written as frets relative to the barre. null means the string is not played.
// Index 0 is the lowest string.
const MOVABLE = {
  maj:  { E: [0, 2, 2, 1, 0, 0],    A: [null, 0, 2, 2, 2, 0] },
  min:  { E: [0, 2, 2, 0, 0, 0],    A: [null, 0, 2, 2, 1, 0] },
  dom7: { E: [0, 2, 0, 1, 0, 0],    A: [null, 0, 2, 0, 2, 0] },
  maj7: { E: [0, 2, 1, 1, 0, 0],    A: [null, 0, 2, 1, 2, 0] },
  min7: { E: [0, 2, 0, 0, 0, 0],    A: [null, 0, 2, 0, 1, 0] },
  sus4: { E: [0, 2, 2, 2, 0, 0],    A: [null, 0, 2, 2, 3, 0] },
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
};

const STANDARD = [40, 45, 50, 55, 59, 64];

/**
 * Pick a fingering for a chord on a standard-tuned guitar.
 * Returns { frets, baseFret, barre } where frets are absolute and baseFret is the
 * lowest fret the diagram should start on.
 */
export function chordShape(rootPc, typeId) {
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
  return {
    frets,
    baseFret: min > 4 ? min : 1,
    barre: { fret: barreFret, from: useE ? 0 : 1, to: 5 },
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
