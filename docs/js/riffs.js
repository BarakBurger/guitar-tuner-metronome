// Riff trainer. Draws tablature, plays it back on the audio clock and walks a playhead
// across it so you can see where the beat is while you hear it.
//
// On copyright: tablature of a copyrighted song is a representation of a copyrighted
// composition, and the music publishers have taken that position since the OLGA takedown
// in 2006. The licensed sites pay for it. So nothing here is a copyrighted song. What ships
// is technical exercises, which are not compositions, and tunes whose copyright has expired.
// Anything else, you paste in yourself and it stays in your browser.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus, blip } from './audio.js';
import { midiToFreq } from './theory.js';
import { keepAwake, letSleep } from './wake.js';

const STANDARD = [40, 45, 50, 55, 59, 64];   // string 0 is the low E
const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'e'];

// Twenty five items in one flat list is a scroll, not a choice. The native picker stays,
// because on a phone the system one beats anything we could draw, but it gets groups.
export const GROUP_KEYS = {
  drill: 'riff.group.drill',
  ours: 'riff.group.ours',
  classical: 'riff.group.classical',
};

const n = (s, f, d = 0.5) => ({ s, f, d });

function chromatic() {
  const out = [];
  for (let s = 0; s < 6; s++) for (let f = 1; f <= 4; f++) out.push(n(s, f));
  return out;
}

function pentatonic() {
  const box = [[0, 5], [0, 8], [1, 5], [1, 7], [2, 5], [2, 7], [3, 5], [3, 7], [4, 5], [4, 8], [5, 5], [5, 8]];
  // Up and all the way back down, so it comes to a whole number of bars.
  return [...box, ...[...box].reverse()].map(([s, f]) => n(s, f));
}

function bluesE() {
  const bar = [n(0, 0, 1), n(1, 2, 1), n(0, 0, 1), n(1, 4, 1)];
  return [...bar, ...bar, ...bar, ...bar];
}

export const RIFFS = [
  {
    id: 'chromatic',
    group: 'drill',
    name: 'Chromatic warm up (1 2 3 4)',
    about: 'One finger per fret, across all six strings. The point is an even gap between every note, not speed. Start slow enough that the click and the note land together.',
    beatsPerBar: 4,
    notes: chromatic(),
  },
  {
    id: 'pentatonic',
    group: 'drill',
    name: 'A minor pentatonic, box 1',
    about: 'The first shape most people learn, up and back down. Keep the picking hand strict: down on the beat, up off it.',
    beatsPerBar: 4,
    notes: pentatonic(),
  },
  {
    id: 'sixteenths',
    group: 'drill',
    name: 'Sixteenth note picking drill',
    about: 'One note, sixteen times a bar, on one string. Nothing to think about except whether you are early or late.',
    beatsPerBar: 4,
    notes: Array.from({ length: 16 }, () => n(2, 5, 0.25)),
  },
  {
    id: 'skipping',
    group: 'drill',
    name: 'String skipping arpeggio',
    about: 'C major across skipped strings. The jump is where timing falls apart, so let the click tell you when it does.',
    beatsPerBar: 4,
    notes: [n(1, 3), n(3, 0), n(2, 2), n(4, 1), n(2, 2), n(3, 0), n(1, 3), n(1, 3)],
  },
  {
    id: 'blues',
    group: 'drill',
    name: 'Blues bass line in E',
    about: 'The shuffle bass figure, four bars of it, played straight. Add the swing yourself once the straight version is locked.',
    beatsPerBar: 4,
    notes: bluesE(),
  },
  {
    id: 'ode',
    group: 'classical',
    name: 'Ode to Joy, both halves (Beethoven, 1824)',
    about: 'Both halves, which differ only at the end: the first lands on D, the second comes home to C. Out of copyright and a good first melody, because it stays on two strings and every note is a beat long.',
    beatsPerBar: 4,
    notes: [
      n(5, 0, 1), n(5, 0, 1), n(5, 1, 1), n(5, 3, 1),
      n(5, 3, 1), n(5, 1, 1), n(5, 0, 1), n(4, 3, 1),
      n(4, 1, 1), n(4, 1, 1), n(4, 3, 1), n(5, 0, 1),
      n(5, 0, 1), n(4, 3, 1), n(4, 3, 2),
      n(5, 0, 1), n(5, 0, 1), n(5, 1, 1), n(5, 3, 1),
      n(5, 3, 1), n(5, 1, 1), n(5, 0, 1), n(4, 3, 1),
      n(4, 1, 1), n(4, 1, 1), n(4, 3, 1), n(5, 0, 1),
      n(4, 3, 1), n(4, 1, 1), n(4, 1, 2),
    ],
  },
  // --- Written for this app, so there is nothing to license. Take them. ---
  {
    id: 'drone-e',
    group: 'ours',
    name: 'Open E drone (original)',
    about: 'The open low E is the pulse and everything answers it. Four bars of eighth notes in E minor, and the third and fourth climb before coming home. Written for this app, so it is yours to keep.',
    beatsPerBar: 4,
    notes: [
      n(0, 0), n(0, 3), n(0, 0), n(1, 0), n(0, 0), n(0, 3), n(0, 2), n(0, 0),
      n(0, 0), n(0, 3), n(0, 0), n(1, 2), n(1, 0), n(0, 3), n(0, 0), n(0, 0),
      n(0, 0), n(0, 3), n(0, 0), n(1, 0), n(0, 0), n(1, 2), n(1, 0), n(0, 3),
      n(0, 0), n(1, 5), n(1, 2), n(1, 0), n(0, 3), n(0, 2), n(0, 0), n(0, 0),
    ],
  },
  {
    id: 'am-roll',
    group: 'ours',
    name: 'A minor roll (original)',
    about: 'A fingerpicked roll through A minor, F, C and G, twice around, three beats to each chord. Written for this app. Thumb on the bass note, the same two fingers on the rest, and the second time ends a step higher.',
    beatsPerBar: 3,
    notes: [
      n(1, 0), n(3, 2), n(4, 1), n(5, 0), n(4, 1), n(3, 2),
      n(2, 3), n(3, 2), n(4, 1), n(5, 0), n(4, 1), n(3, 2),
      n(1, 3), n(3, 0), n(4, 1), n(5, 0), n(4, 1), n(3, 0),
      n(0, 3), n(3, 0), n(4, 0), n(5, 3), n(4, 0), n(3, 0),
      n(1, 0), n(3, 2), n(4, 1), n(5, 0), n(4, 1), n(3, 2),
      n(2, 3), n(3, 2), n(4, 1), n(5, 0), n(4, 1), n(3, 2),
      n(1, 3), n(3, 0), n(4, 1), n(5, 0), n(4, 1), n(3, 0),
      n(0, 3), n(3, 0), n(4, 0), n(5, 3), n(4, 0), n(5, 0),
    ],
  },
  {
    id: 'd-groove',
    group: 'ours',
    name: 'D groove (original)',
    about: 'A single note riff on the D string and the one above it, built on D, E, F, G and A. Four bars, and the third one reaches up before falling back. Written for this app. Keep the picking hand moving even on the held notes.',
    beatsPerBar: 4,
    notes: [
      n(2, 0), n(2, 0), n(3, 0), n(2, 2), n(2, 0), n(2, 3), n(2, 2), n(2, 0),
      n(2, 0), n(3, 2), n(3, 0), n(2, 3), n(2, 2), n(2, 0), n(2, 0), n(2, 0),
      n(2, 0), n(2, 0), n(3, 0), n(2, 2), n(2, 0), n(2, 3), n(3, 0), n(3, 2),
      n(3, 0), n(2, 3), n(2, 2), n(2, 0), n(2, 2), n(2, 0), n(2, 0), n(2, 0),
    ],
  },
  {
    id: 'furelise',
    group: 'classical',
    name: 'F\u00FCr Elise, first section (Beethoven, 1810)',
    about: 'The whole first section, not just the famous nine notes, with the left hand bass folded into the same line. Mostly on the top string. Beethoven died in 1827, so there is nothing to license, and the arrangement is ours.',
    beatsPerBar: 3,
    notes: [
      n(5, 12), n(5, 11), n(5, 12), n(5, 11), n(5, 12), n(5, 7),
      n(5, 10), n(5, 8), n(5, 5, 1), n(4, 1), n(5, 0), n(5, 5),
      n(5, 7, 1.5), n(5, 0), n(5, 4), n(5, 7),
      n(5, 8, 1.5), n(5, 0),
      n(5, 12), n(5, 11), n(5, 12), n(5, 11), n(5, 12), n(5, 7),
      n(5, 10), n(5, 8), n(5, 5, 1), n(4, 1), n(5, 0), n(5, 5),
      n(5, 7, 1.5), n(5, 0), n(5, 8), n(5, 7),
      n(5, 5, 3),
    ],
  },
  {
    id: 'minuet',
    group: 'classical',
    name: 'Minuet in G, first phrase (Petzold, 1725)',
    about: 'The full eight bar phrase, from Bach\u2019s notebook, written by Petzold, who died in 1733. Long out of copyright. Three beats to the bar, and the first note of each bar is the one to land on. It climbs to the 15th fret, so it is also a reason to look further up the neck.',
    beatsPerBar: 3,
    notes: [
      n(5, 10, 1), n(5, 3, 0.5), n(5, 5, 0.5), n(5, 7, 0.5), n(5, 8, 0.5),
      n(5, 10, 1), n(5, 3, 1), n(5, 3, 1),
      n(5, 12, 1), n(5, 8, 0.5), n(5, 10, 0.5), n(5, 12, 0.5), n(5, 14, 0.5),
      n(5, 15, 1), n(5, 3, 1), n(5, 3, 1),
      n(5, 8, 1), n(5, 10, 0.5), n(5, 8, 0.5), n(5, 7, 0.5), n(5, 5, 0.5),
      n(5, 7, 1), n(5, 8, 0.5), n(5, 7, 0.5), n(5, 5, 0.5), n(5, 3, 0.5),
      n(5, 2, 1), n(5, 3, 0.5), n(5, 5, 0.5), n(5, 10, 1),
      n(5, 3, 3),
    ],
  },
  {
    id: 'canon',
    group: 'classical',
    name: 'Canon in D, bass line (Pachelbel, c. 1680)',
    about: 'Eight notes that hold up half the songs you know, played twice, because a ground bass is meant to come round again. Two beats each, on the three lowest strings, which makes it a clean drill for the picking hand.',
    beatsPerBar: 4,
    notes: [
      n(2, 0, 2), n(1, 0, 2), n(1, 2, 2), n(0, 2, 2),
      n(0, 3, 2), n(2, 0, 2), n(0, 3, 2), n(1, 0, 2),
      n(2, 0, 2), n(1, 0, 2), n(1, 2, 2), n(0, 2, 2),
      n(0, 3, 2), n(2, 0, 2), n(0, 3, 2), n(1, 0, 2),
    ],
  },
  {
    id: 'prelude',
    group: 'classical',
    name: 'Prelude in C, opening (Bach, 1722)',
    about: 'The first two bars of the first prelude, as the arpeggio it is. Bach died in 1750. Keep the picking hand even and let each note ring into the next.',
    beatsPerBar: 4,
    notes: [
      n(1, 3), n(2, 2), n(3, 0), n(4, 1), n(5, 0), n(3, 0), n(4, 1), n(5, 0),
      n(1, 3), n(2, 2), n(3, 0), n(4, 1), n(5, 0), n(3, 0), n(4, 1), n(5, 0),
      n(1, 3), n(2, 0), n(3, 2), n(4, 3), n(5, 1), n(3, 2), n(4, 3), n(5, 1),
      n(1, 3), n(2, 0), n(3, 2), n(4, 3), n(5, 1), n(3, 2), n(4, 3), n(5, 1),
    ],
  },
  {
    id: 'greensleeves',
    group: 'classical',
    name: 'Greensleeves, first phrase (traditional, 16th century)',
    about: 'Older than copyright itself. The tune is in A minor and the whole phrase stays on the top string. Three beats to the bar.',
    beatsPerBar: 3,
    notes: [
      n(5, 5, 1), n(5, 8, 1), n(5, 10, 0.5), n(5, 12, 1),
      n(5, 13, 0.5), n(5, 12, 1), n(5, 10, 1), n(5, 7, 0.5),
      n(5, 3, 1), n(5, 5, 0.5), n(5, 7, 1), n(5, 8, 1),
      n(5, 5, 1), n(5, 5, 0.5), n(5, 4, 1), n(5, 5, 2.5),
    ],
  },
  {
    id: 'blues-a',
    group: 'ours',
    name: 'Twelve bar blues in A (original)',
    about: 'The full twelve bars, four notes to each, written for this app. The twelve bar form is a form and not a song, so there is nothing here to license. Once this is steady, swing it.',
    beatsPerBar: 4,
    notes: [
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(2, 0, 1), n(3, 2, 1), n(2, 0, 1), n(3, 4, 1),
      n(2, 0, 1), n(3, 2, 1), n(2, 0, 1), n(3, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(0, 0, 1), n(1, 2, 1), n(0, 0, 1), n(1, 4, 1),
      n(2, 0, 1), n(3, 2, 1), n(2, 0, 1), n(3, 4, 1),
      n(1, 0, 1), n(2, 2, 1), n(1, 0, 1), n(2, 4, 1),
      n(0, 0, 1), n(1, 2, 1), n(0, 0, 1), n(1, 4, 1),
    ],
  },
  {
    id: 'moonlight',
    group: 'classical',
    name: 'Moonlight Sonata, opening (Beethoven, 1801)',
    about: 'The arpeggio the first movement is built on, in C sharp minor. Beethoven died in 1827. Let every note ring and do not rush the climb.',
    beatsPerBar: 3,
    notes: [
      n(3, 1), n(4, 2), n(5, 0), n(3, 1), n(4, 2), n(5, 0),
      n(3, 1), n(4, 2), n(5, 0), n(3, 1), n(4, 2), n(5, 0),
      n(3, 2), n(4, 2), n(5, 0), n(3, 2), n(4, 2), n(5, 0),
      n(3, 2), n(4, 3), n(5, 2), n(3, 2), n(4, 3), n(5, 2),
    ],
  },
  {
    id: 'chug-e',
    group: 'ours',
    name: 'Palm mute chug in E (original)',
    about: 'Four bars on the low E with the hand resting on the strings by the bridge. Nothing to learn and everything to get even. Written for this app.',
    beatsPerBar: 4,
    notes: [
      n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 3), n(0, 5),
      n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 0), n(0, 5), n(0, 3),
      n(0, 0), n(0, 0), n(1, 2), n(0, 0), n(0, 0), n(1, 0), n(0, 0), n(0, 3),
      n(0, 0), n(0, 0), n(0, 0), n(0, 3), n(0, 2), n(0, 0), n(0, 0), n(0, 0),
    ],
  },
  {
    id: 'folk-g',
    group: 'ours',
    name: 'Folk picking in G (original)',
    about: 'Thumb on the bass note, fingers on the three above it, through G, E minor, C and D. Written for this app. The bass note is the only one that moves between chords.',
    beatsPerBar: 3,
    notes: [
      n(0, 3), n(3, 0), n(4, 0), n(5, 3), n(4, 0), n(3, 0),
      n(0, 0), n(3, 0), n(4, 0), n(5, 0), n(4, 0), n(3, 0),
      n(1, 3), n(3, 0), n(4, 1), n(5, 0), n(4, 1), n(3, 0),
      n(2, 0), n(3, 2), n(4, 3), n(5, 2), n(4, 3), n(3, 2),
    ],
  },
  {
    id: 'harmonic-a',
    group: 'ours',
    name: 'A harmonic minor run (original)',
    about: 'The scale with the raised seventh, which is where its sound comes from: the step from G sharp up to A is a semitone and the one below it is a tone and a half. Up and down, twice. Written for this app.',
    beatsPerBar: 4,
    notes: [
      n(1, 0), n(1, 2), n(1, 3), n(2, 0), n(2, 2), n(2, 3), n(3, 1), n(3, 2),
      n(3, 1), n(2, 3), n(2, 2), n(2, 0), n(1, 3), n(1, 2), n(1, 0), n(1, 0),
      n(1, 0), n(1, 2), n(1, 3), n(2, 0), n(2, 2), n(2, 3), n(3, 1), n(3, 2),
      n(3, 1), n(2, 3), n(2, 2), n(2, 0), n(1, 3), n(1, 2), n(1, 0), n(1, 0),
    ],
  },
  {
    id: 'octaves-g',
    group: 'ours',
    name: 'Octave jumps in G (original)',
    about: 'The same note low and high, back to back, up the scale. The jump is the exercise: the fretting hand has to arrive without feeling for it. Written for this app.',
    beatsPerBar: 4,
    notes: [
      n(0, 3), n(3, 0), n(0, 3), n(3, 0), n(1, 0), n(3, 2), n(1, 0), n(3, 2),
      n(1, 2), n(3, 4), n(1, 2), n(3, 4), n(1, 3), n(4, 1), n(1, 3), n(4, 1),
      n(2, 0), n(4, 3), n(2, 0), n(4, 3), n(2, 2), n(5, 0), n(2, 2), n(5, 0),
      n(2, 4), n(5, 2), n(2, 4), n(5, 2), n(3, 0), n(5, 3), n(3, 0), n(5, 3),
    ],
  },
  {
    id: 'walking-c',
    group: 'ours',
    name: 'Walking bass in C (original)',
    about: 'One note a beat, walking through C, F and G and landing back on C. Written for this app. The point is that the first note of each bar is the chord and the rest are the way there.',
    beatsPerBar: 4,
    notes: [
      n(1, 3, 1), n(2, 2, 1), n(3, 0, 1), n(3, 2, 1),
      n(2, 3, 1), n(3, 2, 1), n(4, 1, 1), n(3, 2, 1),
      n(3, 0, 1), n(4, 0, 1), n(4, 3, 1), n(4, 0, 1),
      n(1, 3, 1), n(2, 0, 1), n(2, 2, 1), n(2, 3, 1),
    ],
  },
  {
    id: 'fifth',
    group: 'classical',
    name: 'Symphony No. 5, opening (Beethoven, 1808)',
    about: 'Three short and one long, twice, the second a step lower. Four notes that everyone on earth can hum. Beethoven died in 1827. Hold the long note its full length: the silence after it is half the effect.',
    beatsPerBar: 4,
    notes: [
      n(5, 3, 0.5), n(5, 3, 0.5), n(5, 3, 0.5), n(4, 4, 2.5),
      n(5, 1, 0.5), n(5, 1, 0.5), n(5, 1, 0.5), n(4, 3, 2.5),
      n(5, 3, 0.5), n(5, 3, 0.5), n(5, 3, 0.5), n(4, 4, 2.5),
      n(5, 1, 0.5), n(5, 1, 0.5), n(5, 1, 0.5), n(4, 3, 2.5),
    ],
  },
  {
    id: 'toccata',
    group: 'classical',
    name: 'Toccata in D minor, opening (Bach, c. 1704)',
    about: 'The turn, the long held note, then the run down. Bach died in 1750. Written an octave lower than the organ so it sits on the top two strings.',
    beatsPerBar: 4,
    notes: [
      n(5, 5, 0.5), n(5, 3, 0.5), n(5, 5, 3),
      n(5, 3, 0.5), n(5, 1, 0.5), n(5, 0, 0.5), n(4, 3, 0.5), n(4, 2, 0.5), n(4, 3, 1.5),
    ],
  },
  {
    id: 'funeral',
    group: 'classical',
    name: 'Funeral March, opening (Chopin, 1839)',
    about: 'From the second piano sonata, moved to A minor so it lies under the hand. Chopin died in 1849. Four on the spot, two steps up, two steps back, and home.',
    beatsPerBar: 4,
    notes: [
      n(5, 5, 1), n(5, 5, 1), n(5, 5, 1), n(5, 5, 1),
      n(5, 8, 1), n(5, 8, 1), n(5, 7, 1), n(5, 7, 1),
      n(5, 5, 4),
    ],
  },
  {
    id: 'twinkle',
    group: 'classical',
    name: 'Ah vous dirai-je, maman, whole tune (1761)',
    about: 'The tune everybody knows as Twinkle Twinkle. Published in 1761, so it is nobody’s property now.',
    beatsPerBar: 4,
    notes: [
      n(4, 1, 1), n(4, 1, 1), n(5, 3, 1), n(5, 3, 1),
      n(5, 5, 1), n(5, 5, 1), n(5, 3, 2),
      n(5, 1, 1), n(5, 1, 1), n(5, 0, 1), n(5, 0, 1),
      n(4, 3, 1), n(4, 3, 1), n(4, 1, 2),
      n(5, 3, 1), n(5, 3, 1), n(5, 1, 1), n(5, 1, 1),
      n(5, 0, 1), n(5, 0, 1), n(4, 3, 2),
      n(5, 3, 1), n(5, 3, 1), n(5, 1, 1), n(5, 1, 1),
      n(5, 0, 1), n(5, 0, 1), n(4, 3, 2),
      n(4, 1, 1), n(4, 1, 1), n(5, 3, 1), n(5, 3, 1),
      n(5, 5, 1), n(5, 5, 1), n(5, 3, 2),
      n(5, 1, 1), n(5, 1, 1), n(5, 0, 1), n(5, 0, 1),
      n(4, 3, 1), n(4, 3, 1), n(4, 1, 2),
    ],
  },
];

// --------------------------------------------------------------- ascii tab

/**
 * Parse six lines of ASCII tab into notes. Every column of the tab becomes one beat,
 * which is deliberate: this is a timing drill, not a transcription tool.
 * Returns { notes, warning } or throws with a message worth showing the user.
 */
export function parseTab(text) {
  const lines = text.split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
    .filter((l) => (l.match(/-/g) || []).length >= 3);

  if (lines.length < 6) {
    throw new Error(tr('riff.err.sixlines'));
  }
  const six = lines.slice(0, 6);

  // Work out which way up it is. Written tab normally puts the high E on top.
  const firstLabel = (six[0].trim()[0] || '').toLowerCase();
  const lastLabel = (six[5].trim()[0] || '').toLowerCase();
  let topIsHigh = true;
  if (firstLabel === 'e' && lastLabel === 'e') {
    // Both ends are E. The capital one is the low string in the usual convention.
    topIsHigh = six[0].trim()[0] === 'e';
  } else if ('ead'.includes(firstLabel) && firstLabel === 'e') {
    topIsHigh = false;
  }

  const bodies = six.map((line) => {
    const bar = line.indexOf('|');
    return bar >= 0 && bar <= 3 ? line.slice(bar + 1) : line.replace(/^[A-Ga-g#b]{1,2}/, '');
  });

  const width = Math.max(...bodies.map((b) => b.length));
  const notes = [];
  const skipUntil = new Array(6).fill(-1);

  for (let col = 0; col < width; col++) {
    const here = [];
    for (let row = 0; row < 6; row++) {
      if (col < skipUntil[row]) continue;
      const ch = bodies[row][col];
      if (!ch || ch < '0' || ch > '9') continue;
      let fretText = ch;
      const next = bodies[row][col + 1];
      if (next >= '0' && next <= '9') { fretText += next; skipUntil[row] = col + 2; }
      const fret = Number(fretText);
      if (fret > 24) continue;
      here.push({ row, fret });
    }
    if (!here.length) continue;
    here.forEach(({ row, fret }, i) => {
      const s = topIsHigh ? 5 - row : row;
      notes.push({ s, f: fret, d: 1, chord: i > 0 });
    });
  }

  if (!notes.length) throw new Error(tr('riff.err.nofrets'));
  if (notes.length > 256) throw new Error(tr('riff.err.toolong'));
  return { notes, topIsHigh };
}

// ----------------------------------------------------------------- module

export function initRiffs(root, getA4) {
  const $ = (id) => root.querySelector(id);

  const select = $('#riff-select');
  const about = $('#riff-about');
  const frame = $('#tab-frame');
  const grid = $('#tab-grid');
  const bpmSlider = $('#riff-bpm');
  const bpmValue = $('#riff-bpm-value');
  const clickBox = $('#riff-click');
  const notesBox = $('#riff-notes');
  const loopBox = $('#riff-loop');
  const playBtn = $('#riff-play');
  const status = $('#riff-status');
  const ownText = $('#own-tab-text');
  const ownLoad = $('#own-tab-load');
  const ownError = $('#own-tab-error');

  let current = RIFFS[0];
  let columns = [];        // one entry per visual column: { notes:[], beat }
  let playing = false;
  let timer = null;
  let raf = null;
  let startTime = 0;
  let totalBeats = 0;
  const marks = [];        // { col, time } waiting to be drawn
  let bus = null;

  function bars(riff) {
    const beats = riff.notes.reduce((a, b) => a + b.d, 0);
    return Math.round(beats / riff.beatsPerBar);
  }

  function fillSelect() {
    select.innerHTML = '';
    Object.entries(GROUP_KEYS).forEach(([key, labelKey]) => {
      const inGroup = RIFFS.filter((r) => r.group === key);
      if (!inGroup.length) return;
      const g = document.createElement('optgroup');
      g.label = tr(labelKey);
      inGroup.forEach((r) => {
        const o = document.createElement('option');
        o.value = r.id;
        const b = bars(r);
        o.textContent = `${r.name}  \u00B7  ${b === 1 ? tr('riff.bar1') : tr('riff.bars', { count: b })}`;
        g.appendChild(o);
      });
      select.appendChild(g);
    });
    // Anything without a group, which is only a pasted tab, goes at the end on its own.
    const loose = RIFFS.filter((r) => !r.group);
    if (loose.length) {
      const g = document.createElement('optgroup');
      g.label = tr('riff.group.yours');
      loose.forEach((r) => {
        const o = document.createElement('option');
        o.value = r.id; o.textContent = r.name;
        g.appendChild(o);
      });
      select.appendChild(g);
    }
  }
  fillSelect();

  function buildColumns(riff) {
    const cols = [];
    let beat = 0;
    riff.notes.forEach((note) => {
      if (note.chord && cols.length) {
        cols[cols.length - 1].notes.push(note);
        return;
      }
      cols.push({ notes: [note], beat, d: note.d });
      beat += note.d;
    });
    totalBeats = beat;
    return cols;
  }

  function render() {
    grid.innerHTML = '';
    columns = buildColumns(current);

    const labels = document.createElement('div');
    labels.className = 'tab-col tab-labels';
    for (let row = 5; row >= 0; row--) {
      const cell = document.createElement('span');
      cell.className = 'tab-cell';
      cell.textContent = STRING_LABELS[row];
      labels.appendChild(cell);
    }
    grid.appendChild(labels);

    let runningBeat = 0;
    columns.forEach((col, i) => {
      if (i > 0 && Math.floor(runningBeat) % current.beatsPerBar === 0 && runningBeat % current.beatsPerBar === 0) {
        const barline = document.createElement('div');
        barline.className = 'tab-barline';
        grid.appendChild(barline);
      }
      runningBeat += col.d;

      const el = document.createElement('div');
      el.className = 'tab-col';
      el.dataset.col = String(i);
      for (let row = 5; row >= 0; row--) {
        const cell = document.createElement('span');
        cell.className = 'tab-cell';
        const hit = col.notes.find((note) => note.s === row);
        cell.textContent = hit ? String(hit.f) : '·';
        if (hit) cell.dataset.hit = 'true';
        el.appendChild(cell);
      }
      grid.appendChild(el);
    });

    grid.setAttribute('aria-label',
      `${current.name}. ${columns.length} notes, ${totalBeats} beats.`);
    about.textContent = current.about;
  }

  function scheduleRun(when) {
    const c = audioCtx();
    const spb = 60 / Number(bpmSlider.value);
    const countIn = clickBox.checked ? current.beatsPerBar : 0;

    for (let b = 0; b < countIn; b++) {
      clickAt(when + b * spb, b === 0);
    }
    const t0 = when + countIn * spb;

    if (clickBox.checked) {
      for (let b = 0; b < Math.ceil(totalBeats); b++) {
        clickAt(t0 + b * spb, b % current.beatsPerBar === 0);
      }
    }

    columns.forEach((col, i) => {
      const at = t0 + col.beat * spb;
      if (notesBox.checked) {
        col.notes.forEach((note) => {
          const midi = STANDARD[note.s] + note.f;
          blip(midiToFreq(midi, getA4()), at, {
            duration: Math.max(0.25, col.d * spb * 0.95),
            type: 'triangle',
            gain: 0.22,
            destination: bus,
          });
        });
      }
      marks.push({ col: i, time: at });
    });

    return t0 + totalBeats * spb;
  }

  function clickAt(time, accent) {
    const c = audioCtx();
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(accent ? 1600 : 1100, time);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(accent ? 0.34 : 0.2, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    osc.connect(env).connect(bus);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  function highlight(col) {
    grid.querySelectorAll('.tab-col[data-col]').forEach((el) => {
      const on = Number(el.dataset.col) === col;
      el.dataset.now = String(on);
      if (on) {
        const left = el.offsetLeft - frame.clientWidth / 2 + el.clientWidth / 2;
        frame.scrollTo({ left, behavior: 'smooth' });
      }
    });
  }

  function paint() {
    const c = audioCtx();
    while (marks.length && marks[0].time <= c.currentTime) {
      highlight(marks.shift().col);
    }
    raf = requestAnimationFrame(paint);
  }

  function start() {
    ensureAudio();
    killBus(bus);
    bus = createBus();
    const c = audioCtx();
    playing = true;
    marks.length = 0;
    startTime = c.currentTime + 0.12;
    let end = scheduleRun(startTime);

    playBtn.textContent = tr('riff.stop');
    playBtn.dataset.on = 'true';
    // The playhead is on screen for the whole run and the player is reading it, not tapping.
    keepAwake();
    status.textContent = tr(clickBox.checked ? 'riff.countin' : 'riff.playing',
      { name: current.name, bpm: bpmSlider.value });
    raf = requestAnimationFrame(paint);

    timer = setInterval(() => {
      if (!playing) return;
      if (audioCtx().currentTime > end - 0.5) {
        if (loopBox.checked) {
          end = scheduleRun(end);
        } else if (audioCtx().currentTime > end) {
          stop(tr('riff.finished'));
        }
      }
    }, 120);
  }

  function stop(message) {
    if (playing) letSleep();
    playing = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    killBus(bus);
    bus = null;
    marks.length = 0;
    grid.querySelectorAll('.tab-col[data-col]').forEach((el) => { el.dataset.now = 'false'; });
    playBtn.textContent = tr('riff.play');
    playBtn.dataset.on = 'false';
    status.textContent = message || tr('riff.stopped');
  }

  select.addEventListener('change', () => {
    const was = playing;
    if (was) stop();
    current = RIFFS.find((r) => r.id === select.value) || RIFFS[0];
    render();
    frame.scrollTo({ left: 0 });
  });

  function setBpm(v) {
    const next = Math.min(240, Math.max(30, v));
    bpmSlider.value = String(next);
    bpmValue.textContent = String(next);
    if (playing) { stop(); start(); }
  }
  bpmSlider.addEventListener('input', () => { bpmValue.textContent = bpmSlider.value; });
  bpmSlider.addEventListener('change', () => setBpm(Number(bpmSlider.value)));
  $('#riff-bpm-up').addEventListener('click', () => setBpm(Number(bpmSlider.value) + 5));
  $('#riff-bpm-down').addEventListener('click', () => setBpm(Number(bpmSlider.value) - 5));

  playBtn.addEventListener('click', () => (playing ? stop() : start()));
  [clickBox, notesBox, loopBox].forEach((box) => {
    box.addEventListener('change', () => { if (playing) { stop(); start(); } });
  });

  ownLoad.addEventListener('click', () => {
    ownError.hidden = true;
    let parsed;
    try {
      parsed = parseTab(ownText.value);
    } catch (err) {
      ownError.hidden = false;
      ownError.textContent = err.message;
      return;
    }
    if (playing) stop();
    current = {
      id: 'own',
      name: tr('riff.yourtab'),
      about: `Loaded from what you pasted: ${parsed.notes.length} notes, one beat each, read with the ${parsed.topIsHigh ? 'high' : 'low'} E on top.`,
      beatsPerBar: 4,
      notes: parsed.notes,
    };
    const at = RIFFS.findIndex((r) => r.id === 'own');
    if (at === -1) RIFFS.push(current); else RIFFS[at] = current;
    fillSelect();
    select.value = 'own';
    render();
    frame.scrollTo({ left: 0 });
    status.textContent = tr('riff.loaded');
  });

  render();

  function retranslate() {
    const keep = select.value;
    fillSelect();
    select.value = keep;
    playBtn.textContent = tr(playing ? 'riff.stop' : 'riff.play');
    if (!playing) status.textContent = tr('riff.pick');
  }

  return { stop: () => { if (playing) stop(); }, retranslate };
}
