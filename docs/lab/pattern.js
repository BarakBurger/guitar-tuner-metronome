// Reading a strumming pattern off a recording.
//
// The hard part here is not the part it looks like. Telling an upstroke from a downstroke BY
// EAR is close to unsolved: the best published systems either train a neural network for it or
// strap an accelerometer to the player's wrist, and even those get upstrokes wrong more often
// than downstrokes. The strum lab next door spent a long time proving how hard it is.
//
// So this file does not listen for direction at all. It uses the thing every guitar teacher
// uses instead. The strumming hand swings in a continuous pendulum, down on the beats and up
// on the "and"s between them, and it keeps swinging even when it deliberately misses the
// strings. That means a strum's direction is decided by WHERE IT LANDS IN THE BAR, not by what
// it sounds like. Find the onsets, fit a grid to them, and the directions fall out of the grid
// positions for free.
//
// Loudness is still used, but for exactly ONE decision in the whole recording instead of one
// per strum: which half of the grid is the beat. Downstrokes carry more energy than upstrokes,
// so the parity with the stronger average onset is the beat. Leaning on a weak signal once,
// with every onset voting, is far safer than making the same weak call hundreds of times.
//
// Everything here is pure: samples in, numbers out, no DOM and no audio API, so it runs in node.

export const FFT_SIZE = 2048;
export const HOP = 512;

// A quarter note between these, which is 48 to 200 BPM. Wider than most music needs, because
// refusing to report a tempo is worse than reporting one and saying it looks unusual.
export const MIN_BPM = 48;
export const MAX_BPM = 200;

// ------------------------------------------------------------------ fft

// Iterative radix-2 Cooley-Tukey, in place. n must be a power of two.
export function fftInPlace(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const ar = re[i + k];
        const ai = im[i + k];
        const br = re[i + k + half] * cr - im[i + k + half] * ci;
        const bi = re[i + k + half] * ci + im[i + k + half] * cr;
        re[i + k] = ar + br;
        im[i + k] = ai + bi;
        re[i + k + half] = ar - br;
        im[i + k + half] = ai - bi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

// --------------------------------------------------------- onset strength

// Spectral flux: how much energy APPEARED since the last frame, summed over the spectrum. A
// strum is a broadband burst of new energy, so it shows up as a spike here even while a chord
// is still ringing underneath, which is exactly the case a plain loudness meter cannot handle.
// minHz keeps a kick drum out of the sum. A kick is almost all energy below 150 Hz and it is
// far louder than a strum, so without this it sets the scale for the whole recording and every
// guitar onset falls under the threshold. maxHz drops hiss that carries no onset information.
export function spectralFlux(samples, sampleRate, {
  fftSize = FFT_SIZE, hop = HOP, minHz = 180, maxHz = 6000,
} = {}) {
  const win = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / fftSize);

  const bins = fftSize >> 1;
  const loBin = Math.max(1, Math.floor((minHz * fftSize) / sampleRate));
  const hiBin = Math.min(bins, Math.ceil((maxHz * fftSize) / sampleRate));
  const frames = Math.max(0, Math.floor((samples.length - fftSize) / hop) + 1);
  const times = new Float64Array(frames);
  const flux = new Float64Array(frames);
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  let prev = new Float64Array(bins);

  for (let f = 0; f < frames; f++) {
    const off = f * hop;
    for (let i = 0; i < fftSize; i++) { re[i] = samples[off + i] * win[i]; im[i] = 0; }
    fftInPlace(re, im);

    const mag = new Float64Array(bins);
    let sum = 0;
    for (let k = loBin; k < hiBin; k++) {
      // Log compression, so a loud low string does not drown the quieter strings whose arrival
      // is what actually marks the strum.
      const m = Math.log1p((1000 * Math.hypot(re[k], im[k])) / fftSize);
      mag[k] = m;
      const d = m - prev[k];
      if (d > 0) sum += d;
    }
    flux[f] = sum;
    times[f] = (off + fftSize / 2) / sampleRate;
    prev = mag;
  }
  // The first frame is compared against silence, so all of it reads as new energy.
  if (frames > 0) flux[0] = 0;
  return { times, flux };
}

// ---------------------------------------------------------------- onsets

export function pickOnsets(times, flux, {
  medianSpanSec = 0.3, lift = 1.25, minGapSec = 0.07, floorFrac = 0.1, floorSpanSec = 0,
} = {}) {
  const n = flux.length;
  if (n < 3) return [];
  const dt = times[1] - times[0];
  const half = Math.max(1, Math.round(medianSpanSec / dt / 2));

  // A moving median is the baseline, not a fixed threshold. A fixed one either misses the
  // quiet half of a recording or fires continuously through the loud half.
  const lifted = new Float64Array(n);
  const buf = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(n - 1, i + half);
    buf.length = 0;
    for (let j = a; j <= b; j++) buf.push(flux[j]);
    buf.sort((x, y) => x - y);
    lifted[i] = Math.max(0, flux[i] - buf[buf.length >> 1] * lift);
  }

  let peak = 0;
  for (let i = 0; i < n; i++) if (lifted[i] > peak) peak = lifted[i];
  if (peak <= 0) return [];

  // The floor can follow the recording instead of being set once by its loudest moment. One
  // loud bar otherwise raises the bar for every quiet bar in the take.
  let floorAt;
  if (floorSpanSec > 0) {
    const span = Math.max(1, Math.round(floorSpanSec / dt / 2));
    const local = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let mx = 0;
      for (let j = Math.max(0, i - span); j <= Math.min(n - 1, i + span); j++) {
        if (lifted[j] > mx) mx = lifted[j];
      }
      local[i] = mx * floorFrac;
    }
    floorAt = (i) => local[i];
  } else {
    const flat = peak * floorFrac;
    floorAt = () => flat;
  }
  const minGap = Math.max(1, Math.round(minGapSec / dt));

  const out = [];
  for (let i = 1; i < n - 1; i++) {
    const v = lifted[i];
    if (v < floorAt(i) || v < lifted[i - 1] || v < lifted[i + 1]) continue;
    const last = out[out.length - 1];
    if (last && i - last.frame < minGap) {
      // Two peaks inside one strum's attack: keep the stronger, not the first.
      if (v > last.strength) { last.frame = i; last.t = times[i]; last.strength = v; }
      continue;
    }
    out.push({ frame: i, t: times[i], strength: v });
  }
  return out;
}

// ------------------------------------------------------------------ grid

// Find the subdivision the strums sit on: its period, and where it starts.
export function fitGrid(onsets, {
  minPeriod = 0.13, maxPeriod = 0.8, step = 0.002, phaseSteps = 48,
  tolerance = 0.16, keep = 0.93,
} = {}) {
  if (onsets.length < 4) return null;
  const t0 = onsets[0].t;
  let total = 0;
  for (const o of onsets) total += o.strength;
  if (total <= 0) return null;

  const candidates = [];
  for (let T = minPeriod; T <= maxPeriod; T += step) {
    let bestScore = -1;
    let bestPhase = 0;
    for (let s = 0; s < phaseSteps; s++) {
      const p = (s / phaseSteps) * T;
      let score = 0;
      for (const o of onsets) {
        const x = (o.t - t0 - p) / T;
        const d = Math.abs(x - Math.round(x));
        if (d <= tolerance) score += o.strength * (1 - d / tolerance);
      }
      if (score > bestScore) { bestScore = score; bestPhase = p; }
    }
    candidates.push({ period: T, phase: bestPhase, coverage: bestScore / total });
  }

  let top = candidates[0];
  for (const c of candidates) if (c.coverage > top.coverage) top = c;

  // The LARGEST period that still explains the onsets, not the best scoring one. Every point of
  // the true grid is also a point of a grid half its size, so a half size grid always scores at
  // least as well, and taking the maximum alone walks all the way down to the finest
  // subdivision and reports sixteenths as eighths.
  let chosen = top;
  for (const c of candidates) {
    if (c.coverage >= top.coverage * keep && c.period > chosen.period) chosen = c;
  }
  return { ...chosen, bestCoverage: top.coverage };
}

// --------------------------------------------------------------- reading

const mod = (a, b) => ((a % b) + b) % b;

// Find the shortest repeating cycle in a slot sequence, so "D.DU.UDU" over eight bars is
// reported once rather than eight times.
export function findCycle(slots, lengths = [1, 2, 3, 4, 6, 8, 12, 16], agree = 0.8) {
  for (const L of lengths) {
    if (slots.length < L * 2) continue;
    const classes = [];
    for (let i = 0; i < L; i++) classes.push(new Map());
    slots.forEach((s, i) => {
      const m = classes[i % L];
      m.set(s, (m.get(s) || 0) + 1);
    });
    let hits = 0;
    const bar = [];
    for (let i = 0; i < L; i++) {
      let bestSym = '.';
      let bestN = -1;
      for (const [sym, count] of classes[i]) if (count > bestN) { bestN = count; bestSym = sym; }
      bar.push(bestSym);
      hits += bestN;
    }
    // A bar of nothing but rests is arithmetically a perfect cycle and musically meaningless.
    // A sparse strum on a fine grid can reach it, so refuse it and keep looking.
    if (bar.every((s) => s === '.')) continue;
    if (hits / slots.length >= agree) return { length: L, bar, agreement: hits / slots.length };
  }
  return null;
}

export function analyse(samples, sampleRate) {
  const { times, flux } = spectralFlux(samples, sampleRate);
  const onsets = pickOnsets(times, flux);
  if (onsets.length < 4) {
    return { ok: false, reason: 'Heard fewer than four strums.', onsets, strums: onsets.length };
  }

  const grid = fitGrid(onsets);
  if (!grid) return { ok: false, reason: 'Could not find a steady pulse.', onsets };

  const t0 = onsets[0].t;
  const placed = onsets.map((o) => ({
    ...o,
    slot: Math.round((o.t - t0 - grid.phase) / grid.period),
  }));

  let evenSum = 0; let evenN = 0; let oddSum = 0; let oddN = 0;
  for (const p of placed) {
    if (mod(p.slot, 2) === 0) { evenSum += p.strength; evenN++; } else { oddSum += p.strength; oddN++; }
  }
  const minority = Math.min(evenN, oddN);
  const evenMean = evenN ? evenSum / evenN : 0;
  const oddMean = oddN ? oddSum / oddN : 0;

  // Is the grid we found the eighth note, or is it the beat itself with the song strummed all
  // downs? Getting this wrong is not a detail: read a steady all down song as eighths and you
  // report half the real tempo AND invent an upstroke between every pair of strums.
  //
  // Two independent tests, cheapest first.
  const asEighth = 60 / (grid.period * 2);
  const asBeat = 60 / grid.period;
  const sane = (b) => b >= 55 && b <= 170;
  let gridIsBeat;
  if (sane(asEighth) !== sane(asBeat)) {
    // Only one reading gives a tempo a human would play at, so there is nothing to argue about.
    gridIsBeat = sane(asBeat);
  } else {
    // Both tempos are believable, so ask the audio. A down up pendulum alternates heavy and
    // light by construction, because an upstroke catches fewer strings with less of the hand
    // behind it. If the two halves of the grid weigh the same, nothing is alternating and these
    // are all downstrokes.
    const louder = Math.max(evenMean, oddMean);
    const softer = Math.min(evenMean, oddMean);
    const alternates = softer > 0 && louder / softer >= 1.12;
    gridIsBeat = minority < placed.length * 0.15 || !alternates;
  }
  const beatPeriod = gridIsBeat ? grid.period : grid.period * 2;
  const bpm = 60 / beatPeriod;

  // Downstrokes are the heavier ones, so the heavier parity is the beat.
  const downParity = evenN && oddN ? (evenMean >= oddMean ? 0 : 1) : mod(placed[0].slot, 2);

  const marked = placed.map((p) => ({
    t: p.t,
    slot: p.slot,
    strength: p.strength,
    stroke: gridIsBeat || mod(p.slot, 2) === downParity ? 'D' : 'U',
  }));

  // Lay every slot from the first strum to the last onto one strip, rests included.
  const lastSlot = marked[marked.length - 1].slot;
  const strip = new Array(lastSlot + 1).fill('.');
  for (const m of marked) if (m.slot >= 0 && m.slot <= lastSlot) strip[m.slot] = m.stroke;

  // Rotate so the strip starts on a beat, otherwise a pattern that begins on an upstroke is
  // reported shifted by half a beat and reads as nonsense.
  const firstBeat = gridIsBeat ? 0 : strip.findIndex((s, i) => s !== '.' && mod(i, 2) === downParity);
  const aligned = firstBeat > 0 ? strip.slice(firstBeat) : strip;

  const cycle = findCycle(aligned);

  // Coverage is how much of the onset weight actually landed on the grid, and it turns out to
  // be an honest confidence score. Measured over the stress set: every reading that came back
  // correct scored 52% or better, and the two that came back WRONG, both of them takes whose
  // tempo drifted while they were played, scored 45% and 34%. So a reading under about 45%
  // should be shown as a guess rather than an answer, because the usual cause is that there
  // was no single steady pulse to find.
  const confidence = grid.coverage >= 0.65 ? 'good' : grid.coverage >= 0.45 ? 'shaky' : 'poor';

  return {
    ok: true,
    confidence,
    bpm,
    bpmUnusual: bpm < MIN_BPM || bpm > MAX_BPM,
    gridIsBeat,
    subdivision: grid.period,
    coverage: grid.coverage,
    strums: marked.length,
    onsets: marked,
    strip: aligned,
    cycle,
  };
}

// How a teacher would write it: beats grouped, rests as dots.
export function format(bar, perBeat = 2) {
  const out = [];
  for (let i = 0; i < bar.length; i += perBeat) out.push(bar.slice(i, i + perBeat).join(' '));
  return out.join(' | ');
}
