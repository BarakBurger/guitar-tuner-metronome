// Hearing which chords a song is playing.
//
// This is the opposite problem from the strumming reader next door, and a kinder one. A strum's
// DIRECTION is barely in the sound at all, which is why that experiment had to work it out from
// where each strum landed in the bar. A chord's NOTES are right there in the sound: the whole
// question is which pitches are ringing, and a spectrum answers that directly.
//
// What makes it hard is that a plucked string does not produce one frequency, it produces a
// fundamental and a stack of harmonics, and two of those harmonics land on other notes of the
// chord. The third harmonic of C is a G, and the fifth is an E. So a lone C string already
// looks a bit like a C major chord, and every major chord looks like a stronger major chord
// than it is. That is the whole reason naive chord detectors call everything major.
//
// The shape of the answer here:
//
//   1. Chop the recording into overlapping frames and take a spectrum of each.
//   2. Turn each spectrum into twelve numbers, one per note name, by adding up the energy of
//      every octave of that note. Which octave a note is played in does not change the chord.
//   3. Compare those twelve numbers against a template for each of the 24 chords.
//   4. Smooth the answer over time, because a chord lasts a second or two and a frame lasts a
//      twentieth of one. This step does more for the result than any of the others: a single
//      frame is often wrong, and twenty frames in a row rarely are.
//
// Everything here is pure: samples in, chord names out, no DOM and no audio API, so it runs in
// node and can be tested against songs it has never heard.

import { fftInPlace, spectralFlux, pickOnsets } from './pattern.js';

export const FFT_SIZE = 8192;
export const HOP = 2048;
export const MIN_MIDI = 40;   // E2, the guitar's lowest open string
export const MAX_MIDI = 88;   // E6, above anything a chord is voiced in

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// How much each harmonic of a note counts towards believing that note is being played.
//
// Harmonics 1, 2 and 4 are the note itself an octave or two up, so they land on the same one of
// the twelve and cost nothing. Harmonic 3 is a fifth above and harmonic 5 a major third above,
// and those are the ones that lie. They are kept, because dropping them throws away real
// evidence that the note is sounding, but they are kept small.
const HARMONICS = [
  { semitones: 0, weight: 1 },
  { semitones: 12, weight: 0.55 },
  { semitones: 19, weight: 0.25 },
  { semitones: 24, weight: 0.22 },
  { semitones: 28, weight: 0.1 },
];

/**
 * Twelve numbers per frame: how much of each note name is sounding.
 *
 * Returns { chroma: Float64Array[], times: number[], energy: number[] }.
 */
export function chromagram(samples, sampleRate, { fftSize = FFT_SIZE, hop = HOP } = {}) {
  const win = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / fftSize);

  const bins = fftSize >> 1;
  const frames = Math.max(0, Math.floor((samples.length - fftSize) / hop) + 1);
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const mag = new Float64Array(bins);

  // Where every note and every harmonic of it sits in the spectrum, worked out once rather
  // than once per frame.
  const taps = [];
  for (let midi = MIN_MIDI; midi <= MAX_MIDI; midi++) {
    const row = [];
    for (const h of HARMONICS) {
      const hz = 440 * Math.pow(2, (midi + h.semitones - 69) / 12);
      const bin = (hz * fftSize) / sampleRate;
      if (bin < 1 || bin >= bins - 1) continue;
      // A quarter tone either side, and never less than one bin, because at the bottom of the
      // guitar's range a quarter tone is narrower than the spectrum can see.
      const span = Math.max(1, bin * (Math.pow(2, 1 / 24) - 1));
      row.push({ from: Math.max(1, Math.round(bin - span)), to: Math.min(bins - 1, Math.round(bin + span)), weight: h.weight });
    }
    taps.push({ pc: midi % 12, row });
  }

  // The same taps again, but only the bottom of the mix and only the first two harmonics.
  // Which note is in the bass is the single most useful clue there is for telling a chord from
  // its relative minor: C major and A minor share two notes out of three and are separated in
  // practice by whether the bass player is on a C or an A.
  const bassTaps = taps.filter((_, i) => i + MIN_MIDI <= 55).map((t) => ({ pc: t.pc, row: t.row.slice(0, 2) }));

  const chroma = [];
  const bass = [];
  const times = [];
  const energy = [];

  for (let f = 0; f < frames; f++) {
    const at = f * hop;
    for (let i = 0; i < fftSize; i++) { re[i] = samples[at + i] * win[i]; im[i] = 0; }
    fftInPlace(re, im);
    // The square root rather than the raw magnitude. A strummed bass string is tens of times
    // louder than the note on top of the chord, and without flattening that the chord is read
    // as its own root note played alone.
    for (let k = 0; k < bins; k++) mag[k] = Math.sqrt(Math.hypot(re[k], im[k]));

    const vec = new Float64Array(12);
    const low = new Float64Array(12);
    let total = 0;
    for (const { pc, row } of taps) {
      for (const tap of row) {
        let sum = 0;
        for (let k = tap.from; k <= tap.to; k++) sum += mag[k];
        vec[pc] += (sum / (tap.to - tap.from + 1)) * tap.weight;
      }
    }
    for (const { pc, row } of bassTaps) {
      for (const tap of row) {
        let sum = 0;
        for (let k = tap.from; k <= tap.to; k++) sum += mag[k];
        low[pc] += (sum / (tap.to - tap.from + 1)) * tap.weight;
      }
    }
    for (let i = 0; i < 12; i++) total += vec[i];
    chroma.push(vec);
    bass.push(low);
    times.push(at / sampleRate);
    energy.push(total);
  }

  return { chroma, bass, times, energy };
}

// The chords it can name. Majors and minors only, on purpose. Sevenths and sus chords were
// tried and they cost more than they pay: a seventh template is a major template with one more
// note, so it steals plain majors whenever a passing note or a bit of bass bleed lands in the
// right place, and what you get back is a progression littered with sevenths that nobody
// played. A song in sevenths still comes back with the right roots, which is the part a player
// needs in order to play along.
export const QUALITIES = [
  { id: 'maj', suffix: '', intervals: [0, 4, 7] },
  { id: 'min', suffix: 'm', intervals: [0, 3, 7] },
];

export const TEMPLATES = (() => {
  const out = [];
  for (const q of QUALITIES) {
    for (let root = 0; root < 12; root++) {
      const vec = new Float64Array(12);
      for (const i of q.intervals) vec[(root + i) % 12] = 1;
      out.push({ name: NOTE_NAMES[root] + q.suffix, root, quality: q.id, vec });
    }
  }
  return out;
})();

/** Pearson correlation, which is cosine similarity with the flat floor taken out first. */
function correlate(a, b) {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < 12; i++) { ma += a[i]; mb += b[i]; }
  ma /= 12; mb /= 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y; da += x * x; db += y * y;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

/**
 * Pick one chord per frame, in a way that knows chords last longer than frames.
 *
 * Frame by frame this is a coin toss between near neighbours: C major and A minor share two
 * notes out of three, and whichever happens to ring louder in this fiftieth of a second wins.
 * Across a second of frames the real chord wins nearly every time. So rather than deciding each
 * frame and tidying up afterwards, it finds the single run of chords that best explains the
 * whole recording, paying `stay` every time it keeps the same chord. That is a Viterbi pass,
 * and it is the difference between a readable progression and confetti.
 */
export function track(chroma, bass, { stay = 0.45, bassWeight = 0.35, silence = null } = {}) {
  const S = TEMPLATES.length;
  const F = chroma.length;
  if (!F) return [];

  const score = [];
  for (let f = 0; f < F; f++) {
    const row = new Float64Array(S);
    // How much each note name is in the bass this frame, as a fraction of the loudest one.
    const low = bass && bass[f];
    let loudest = 0;
    if (low) for (let i = 0; i < 12; i++) if (low[i] > loudest) loudest = low[i];
    for (let s = 0; s < S; s++) {
      const root = low && loudest > 0 ? low[TEMPLATES[s].root] / loudest : 0;
      row[s] = correlate(chroma[f], TEMPLATES[s].vec) + bassWeight * root;
    }
    score.push(row);
  }

  const best = new Float64Array(S);
  const from = [];
  for (let s = 0; s < S; s++) best[s] = score[0][s];

  for (let f = 1; f < F; f++) {
    const prevBestIdx = argmax(best);
    const prevBest = best[prevBestIdx];
    const next = new Float64Array(S);
    const back = new Int16Array(S);
    for (let s = 0; s < S; s++) {
      // Either carry this chord on, which earns the staying bonus, or jump here from whatever
      // was doing best. Jumping from anywhere else can never beat jumping from the best.
      const keep = best[s] + stay;
      if (keep >= prevBest) { next[s] = keep + score[f][s]; back[s] = s; }
      else { next[s] = prevBest + score[f][s]; back[s] = prevBestIdx; }
    }
    best.set(next);
    from.push(back);
  }

  const path = new Int16Array(F);
  path[F - 1] = argmax(best);
  for (let f = F - 2; f >= 0; f--) path[f] = from[f][path[f + 1]];

  return [...path].map((s, f) => (silence && silence[f] ? -1 : s));
}

function argmax(arr) {
  let at = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[at]) at = i;
  return at;
}

/**
 * The chords in a recording, in order, with the time each one starts.
 *
 * `minSec` throws away anything too short to be a chord somebody played. It is the last line of
 * defence against the detector flickering through a neighbour on the way between two chords.
 */
export function detect(samples, sampleRate, {
  minSec = 0.35, stay = 2.4, bassWeight = 0.3, smooth = 4, grace = 0.3,
} = {}) {
  if (!samples || samples.length < sampleRate * 1.5) {
    return { ok: false, reason: 'Too short to hear anything in.' };
  }

  const { chroma, bass, times, energy } = chromagram(samples, sampleRate);
  if (chroma.length < 8) return { ok: false, reason: 'Too short to hear anything in.' };

  // A frame is a fifth of a second and a chord is a second or two, so smoothing across
  // neighbours costs nothing in resolution and removes most of the frame to frame noise before
  // the tracker ever sees it.
  const smoothed = movingAverage(chroma, smooth);
  const lows = movingAverage(bass, smooth);

  // Anything far quieter than the rest of the recording is a gap, not a chord.
  const loud = [...energy].sort((a, b) => a - b);
  const median = loud[loud.length >> 1];
  const floor = median * 0.25;
  const quiet = energy.map((e) => e < floor);
  if (median <= 0) return { ok: false, reason: 'Heard nothing at all. Hold the phone nearer the speaker.' };

  // Where somebody actually hit the strings. The onset detector is the strum reader's, band
  // limited the same way so that a kick drum does not set the threshold for the whole
  // recording.
  const { times: fluxTimes, flux } = spectralFlux(samples, sampleRate);
  const onsets = pickOnsets(fluxTimes, flux).map((o) => o.t);

  // Nothing after the last strum is a chord. The strings ring on, and as they decay their
  // fundamentals die before their harmonics do, so what is left correlates with whatever chord
  // shares those harmonics: a G left to ring reads as an E minor every time. Keep a chord's
  // worth of ring, because the last chord needs time to be heard, and cut the rest.
  const ringOut = onsets.length ? onsets[onsets.length - 1] + Math.max(minSec, 0.4) : Infinity;
  let end = energy.length - 1;
  while (end > 0 && (energy[end] < median * 0.5 || times[end] > ringOut)) end--;
  const live = smoothed.slice(0, end + 1);

  const path = track(live, lows.slice(0, end + 1), { stay, bassWeight, silence: quiet });

  // How strongly each frame actually matched what it was labelled. This is what honest
  // confidence is made of: a recording of a clean guitar correlates far better with a chord
  // template than a recording of a room with a song somewhere in it.
  let matched = 0;
  let heard = 0;
  for (let f = 0; f < path.length; f++) {
    if (path[f] < 0) continue;
    matched += correlate(live[f], TEMPLATES[path[f]].vec);
    heard++;
  }
  const strength = heard ? matched / heard : 0;

  const runs = [];
  for (let f = 0; f < path.length; f++) {
    const s = path[f];
    const last = runs[runs.length - 1];
    if (last && last.state === s) last.to = times[f];
    else runs.push({ state: s, from: times[f], to: times[f] });
  }

  // Every chord needs a strum of its own, and no two chords may claim the same one. Without
  // that second half the ring-out still gets through: the last strum of the chord before sits
  // just inside the window, and the decay helps itself to it.
  const taken = new Set();
  const hasStrum = (run) => {
    const at = onsets.findIndex((t, i) => !taken.has(i) && t >= run.from - grace && t <= run.to);
    if (at < 0) return false;
    for (let i = at; i < onsets.length && onsets[i] <= run.to; i++) taken.add(i);
    return true;
  };

  const kept = [];
  for (const run of runs) {
    const length = run.to - run.from;
    if (run.state < 0 || length < minSec) continue;
    // The smoothing means a run can start slightly after the strum that began it, so look a
    // little before it as well.
    if (!hasStrum(run)) continue;
    const t = TEMPLATES[run.state];
    const last = kept[kept.length - 1];
    // A gap or a flicker between two spells of the same chord is that chord all along.
    if (last && last.name === t.name) { last.to = run.to; continue; }
    kept.push({ name: t.name, root: t.root, quality: t.quality, from: run.from, to: run.to });
  }

  // The last chord of a recording is the only one heard entirely through its own decay, with
  // nothing after it to argue the other way, and that is when a chord drifts into the one it
  // shares two notes with. If the final chord lasted a fraction of what every other chord
  // lasted, it is the tail of the one before it rather than a chord in its own right.
  if (kept.length >= 3) {
    const spans = kept.map((c) => c.to - c.from);
    const rest = spans.slice(0, -1).sort((a, b) => a - b);
    if (spans[spans.length - 1] < rest[rest.length >> 1] * 0.5) kept.pop();
  }

  if (!kept.length) {
    return {
      ok: false,
      reason: 'Nothing held still long enough to be a chord. A stretch where the chords ring out will do better.',
    };
  }

  const unique = [];
  for (const c of kept) if (!unique.includes(c.name)) unique.push(c.name);

  return {
    ok: true,
    chords: kept,
    unique,
    strength,
    // Measured rather than guessed, and the gap is wide enough to be worth printing. Every
    // progression it read correctly, guitar alone or a whole band through a phone speaker,
    // scored between 0.72 and 0.87. Recordings with no chords in them at all, a voice on its
    // own, one note at a time, a room rumbling, scored between 0.35 and 0.44. Nothing has
    // landed in between yet, so a reading under about 0.45 should be shown as a guess.
    confidence: strength >= 0.6 ? 'good' : strength >= 0.45 ? 'shaky' : 'poor',
    seconds: times[times.length - 1],
  };
}

function movingAverage(chroma, half) {
  const out = [];
  for (let f = 0; f < chroma.length; f++) {
    const vec = new Float64Array(12);
    const from = Math.max(0, f - half);
    const to = Math.min(chroma.length - 1, f + half);
    for (let g = from; g <= to; g++) for (let i = 0; i < 12; i++) vec[i] += chroma[g][i];
    const n = to - from + 1;
    for (let i = 0; i < 12; i++) vec[i] /= n;
    out.push(vec);
  }
  return out;
}

/**
 * The shortest run of chords the whole thing is made of, if it repeats.
 *
 * This is the answer a player actually wants. "Am F C G Am F C G Am F" is a correct reading and
 * a useless one; "Am F C G, over and over" is the same reading in the form you can play from.
 *
 * It wants to see the sequence start again and get at least half way round, which is what you
 * get from a recording that happens to begin in the middle of the loop, and never claims a loop
 * from a progression played once.
 */
export function cycleOf(names, { agree = 0.85, longest = 8 } = {}) {
  const room = (L) => names.length - L >= Math.max(2, Math.ceil(L / 2));
  for (let L = 1; L <= longest && room(L); L++) {
    let hits = 0;
    for (let i = 0; i < names.length; i++) if (names[i] === names[i % L]) hits++;
    if (hits / names.length >= agree) return names.slice(0, L);
  }
  return null;
}

/** The progression as a player would write it down. */
export function format(chords) {
  return chords.map((c) => c.name).join('  ');
}

// ---------------------------------------------------------------- tempo

export const MIN_BPM = 50;
export const MAX_BPM = 190;

/**
 * How fast the song is going, in beats per minute.
 *
 * Not the strum reader's method. That one picks out individual strums and fits a grid to them,
 * which is right for one guitar in a quiet room and wrong for a record, where a snare, a bass
 * note and a voice land on top of each other and no single onset is clean enough to be called
 * an event on its own. Here nothing is identified: a candidate beat is laid over the whole
 * recording as a grid, and the grid is scored on how the music falls across it.
 *
 * Two things have to be true at once for a grid to be the beat, and neither is enough alone.
 *
 * Everything that happens has to happen ON it. A grid of eighth notes passes that easily, and
 * so does one of sixteenths, which is why this test alone always answers "faster".
 *
 * And every point of it has to be used. A grid of half notes passes THAT easily, because every
 * other beat is still a beat, which is why that test alone always answers "slower".
 *
 * Together they pin one period: the slowest grid that is still full. Lay it over eighths and
 * half the points are empty; lay it over half notes and half the music is falling between the
 * points.
 *
 * What is left over is the octave: a song at 80 is also, truthfully, a song at 160 counted
 * twice as fast, and when every off-beat is filled there is nothing in the sound that decides
 * between them. Nothing can decide it, so the readings are weighed towards the tempo people
 * actually count at, around 120, and the page offers to halve or double what comes out.
 *
 * Measured over 52 takes at thirteen tempos: 44 right, 8 out by exactly a factor of two, none
 * wrong in any other way. The eight were all slow songs, 58 to 82, played by a band with
 * something on every off-beat, and all eight came back at double. The halve button is there
 * because of them.
 */
export function tempo(samples, sampleRate) {
  const { times, flux } = spectralFlux(samples, sampleRate);
  if (flux.length < 64 || times.length < 2) return null;
  const dt = times[1] - times[0];

  // Only growth above the local trend counts as a beat. A passage that is getting louder grows
  // everywhere, so it matches itself at every spacing and buries the pulse under a hill.
  const win = Math.max(3, Math.round(0.35 / dt));
  const env = new Float64Array(flux.length);
  for (let i = 0; i < flux.length; i++) {
    const from = Math.max(0, i - win);
    const to = Math.min(flux.length - 1, i + win);
    let mean = 0;
    for (let j = from; j <= to; j++) mean += flux[j];
    mean /= to - from + 1;
    env[i] = Math.max(0, flux[i] - mean);
  }

  let total = 0;
  for (const v of env) total += v;
  if (total <= 0) return null;

  let best = null;
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.5) {
    const fit = fitPulse(env, 60 / bpm / dt, total);
    if (!fit) continue;
    // Weighed towards a tempo somebody would count at. 1.2 octaves is wide enough to leave a
    // clear reading alone and narrow enough to settle a song whose off-beats are as loud as
    // its beats, where the sound itself says nothing.
    const score = fit.fit * Math.exp(-0.5 * (Math.log2(bpm / 120) / 1.2) ** 2);
    if (!best || score > best.score) best = { score, bpm, ...fit };
  }
  if (!best) return null;

  return {
    bpm: best.bpm,
    beat: 60 / best.bpm,
    fit: best.fit,
    // Measured, not guessed. Over 52 synthesised takes, thirteen tempos each played by one
    // guitar, by a band, and by a band through a phone speaker, the fit of a correct reading
    // ran from 0.07 to 0.64, nine in ten of them above 0.195. Recordings with no pulse in them
    // at all, white noise, a room rumbling, a voice on its own, somebody playing with no pulse,
    // came in between 0.00 and 0.13. So a reading under about 0.14 is not a tempo, it is the
    // best of a bad set of options, and should be shown as one.
    confidence: best.fit >= 0.24 ? 'good' : best.fit >= 0.14 ? 'shaky' : 'poor',
  };
}

/**
 * Lay a grid of the given spacing over the recording and say how well the music fits it.
 *
 * The phase is searched, because a grid that is right about the spacing and wrong about where
 * it starts makes every beat look like an off-beat.
 *
 * `explained` is the share of the music that lands on the grid, and it rewards fine grids.
 * `filled` is how evenly the grid's own points are used, and it rewards coarse ones. Their
 * product is what picks the beat out from its own subdivisions and multiples.
 */
function fitPulse(env, spacing, total) {
  let best = null;
  const PHASES = 16;
  for (let p = 0; p < PHASES; p++) {
    const cells = [];
    for (let x = (p / PHASES) * spacing; x < env.length; x += spacing) {
      const centre = Math.round(x);
      let sum = 0;
      for (let d = -1; d <= 1; d++) {
        if (centre + d >= 0 && centre + d < env.length) sum += env[centre + d];
      }
      cells.push(sum);
    }
    if (cells.length < 4) return null;

    let on = 0;
    for (const c of cells) on += c;
    if (on <= 0) continue;

    const mean = on / cells.length;
    let spread = 0;
    for (const c of cells) spread += (c - mean) ** 2;

    // How evenly the grid's own points are used has to be measured harshly, and it took a
    // measurement to learn how harshly. The off-beats in a band take come out at a third of the
    // strength of the beats, and a gentler reading of "evenly" barely noticed a difference that
    // size: it scored the eighth note grid above the beat on every take with drums on it.
    const explained = on / total;
    const filled = Math.max(0, 1 - Math.sqrt(spread / cells.length) / mean);
    const fit = explained * filled;
    if (!best || fit > best.fit) best = { fit, explained, filled, phase: (p / PHASES) * spacing };
  }
  return best;
}
