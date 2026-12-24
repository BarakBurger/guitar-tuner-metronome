// The measurement itself, with no DOM in it, so it can be run from node against synthesised
// strums of a known answer. Everything here is pure: samples in, numbers out.
//
// The question being measured is the order in which a chord's strings arrive, to a few
// milliseconds, from one microphone.

// One window length for every string, and this is the whole reason the measurement works.
//
// The obvious design is a window of N periods of each string's own fundamental, so that every
// string gets equal frequency selectivity. It is also fatally wrong here, and the self test
// caught it: a long window starts to contain a note BEFORE its start index reaches that note,
// so it reports the onset early, by roughly its own length. The low E's window is four times
// the high E's, so it reports earliest, and six strings struck at exactly the same instant came
// out as a confident downstroke at 6.2 ms per string. That artifact was larger than the 5 ms
// per string a real 25 ms strum produces, which is to say the measurement was reading its own
// window lengths and calling them a strum.
//
// A single shared window makes that error an identical constant offset on all six strings, and
// a constant offset cancels exactly in the slope. With it, a simultaneous strum reads 0.0.
//
// 48 ms was chosen by sweeping 24 to 80 ms: it is the shortest length with no measurable
// residual bias, and it separates the two directions best at every strum speed tried. Longer
// windows integrate over the whole strum and stop seeing fast ones (at 64 ms a 12 ms strum
// vanishes). It is four cycles of the low E and sixteen of the high E, so selectivity is
// comfortable everywhere.
export const WINDOW_MS = 48;
export const STEP_MS = 0.5;     // envelope resolution
export const ONSET_FRAC = 0.25; // a string has "arrived" at a quarter of its own peak
export const PRE_MS = 30;       // analysis window starts this far before the detected onset
export const POST_MS = 320;     // and ends this far after it

/** Standard tuning, MIDI, low string first. theory.js keeps its own copy private. */
export const STANDARD = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

/**
 * Amplitude envelope of one frequency, by quadrature demodulation.
 *
 * Multiplying the signal by a cosine and a sine at the target frequency and summing over a
 * window gives that frequency's real and imaginary content; the magnitude is how much of it is
 * present. Sliding the window gives an envelope. This is a one bin DFT, which is all that is
 * wanted: a full FFT would compute 1024 bins to use six of them.
 *
 * The window is WINDOW_MS for every string. See the note on that constant: making it
 * proportional to each string's period is the one change that quietly breaks everything.
 */
export function envelopeAt(samples, from, to, freq, sampleRate) {
  const win = Math.max(8, Math.round((WINDOW_MS * sampleRate) / 1000));
  const step = Math.max(1, Math.round((STEP_MS * sampleRate) / 1000));
  const w = (2 * Math.PI * freq) / sampleRate;
  const env = [];

  // Incremental sliding sums. Recomputing the window at every step is O(n * win), which at the
  // low E is 2300 multiply-adds per 0.5 ms of a 350 ms window, six strings over, for every
  // strum. The modulation phase depends only on the absolute sample index, so a sample's
  // contribution is the same whichever window it falls in and the sums can be carried.
  let re = 0;
  let im = 0;
  const cosAt = (i) => Math.cos(w * i);
  const sinAt = (i) => Math.sin(w * i);

  for (let i = from; i < from + win && i < to; i++) {
    re += samples[i] * cosAt(i);
    im += samples[i] * sinAt(i);
  }
  if (from + win > to) return { env, winMs: (win / sampleRate) * 1000 };
  env.push(Math.sqrt(re * re + im * im) / win);

  for (let start = from + step; start + win <= to; start += step) {
    for (let k = start - step; k < start; k++) {
      re -= samples[k] * cosAt(k);
      im -= samples[k] * sinAt(k);
    }
    for (let k = start + win - step; k < start + win; k++) {
      re += samples[k] * cosAt(k);
      im += samples[k] * sinAt(k);
    }
    env.push(Math.sqrt(re * re + im * im) / win);
  }
  return { env, winMs: (win / sampleRate) * 1000 };
}

/**
 * When each string arrived, in ms from the start of the analysis window.
 *
 * The threshold is a fraction of each string's OWN peak rather than a shared absolute level,
 * because the low strings of a strum are louder and a shared threshold would rank the strings
 * by loudness instead of by time.
 */
export function arrivals(samples, onsetIndex, strings, sampleRate) {
  const from = Math.max(0, onsetIndex - Math.round((PRE_MS * sampleRate) / 1000));
  const to = Math.min(samples.length, onsetIndex + Math.round((POST_MS * sampleRate) / 1000));

  return strings.map((s) => {
    const { env, winMs } = envelopeAt(samples, from, to, s.freq, sampleRate);
    if (!env.length) return { ...s, at: null, peak: 0, winMs };

    let peak = 0;
    for (const v of env) if (v > peak) peak = v;
    if (peak <= 0) return { ...s, at: null, peak: 0, winMs };

    const threshold = peak * ONSET_FRAC;
    const k = env.findIndex((v) => v >= threshold);
    if (k < 0) return { ...s, at: null, peak, winMs };

    // Interpolate between the two samples straddling the threshold, so the answer is not
    // quantised to the 0.5 ms step.
    let at = k * STEP_MS;
    if (k > 0) {
      const prev = env[k - 1];
      const span = env[k] - prev;
      if (span > 0) at = (k - 1 + (threshold - prev) / span) * STEP_MS;
    }
    return { ...s, at, peak, winMs };
  });
}

/**
 * One number for the direction: ms of delay per string step, by least squares.
 * Positive means the low strings arrived first, which is a downstroke.
 */
export function slope(measured) {
  const pts = measured.filter((m) => m.at !== null && m.at !== undefined);
  if (pts.length < 3) return null;
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.index, 0) / n;
  const my = pts.reduce((a, p) => a + p.at, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.index - mx) * (p.at - my);
    den += (p.index - mx) * (p.index - mx);
  }
  return den === 0 ? null : num / den;
}

/** Spearman correlation of string index against arrival, so one rogue band cannot flip it. */
export function rankCorrelation(measured) {
  const pts = measured.filter((m) => m.at !== null && m.at !== undefined);
  if (pts.length < 3) return null;
  const byTime = [...pts].sort((a, b) => a.at - b.at);
  const rank = new Map(byTime.map((p, i) => [p.index, i]));
  const byIndex = [...pts].sort((a, b) => a.index - b.index);
  const n = pts.length;
  let d2 = 0;
  byIndex.forEach((p, i) => {
    const diff = i - rank.get(p.index);
    d2 += diff * diff;
  });
  return 1 - (6 * d2) / (n * (n * n - 1));
}

/**
 * A plucked-ish string: four harmonics, fast attack, exponential decay, upper partials dying
 * faster. Not a guitar. The self test checks the measurement against a known answer; it is not
 * trying to fool anyone's ears, and a model trained on this would learn only this.
 */
export function pluck(into, startSample, freq, sampleRate, amp) {
  const len = Math.min(into.length - startSample, Math.round(sampleRate * 1.2));
  if (len <= 0) return;
  const attack = Math.round(sampleRate * 0.004);
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const env = (i < attack ? i / attack : 1) * Math.exp(-3.2 * t);
    let v = 0;
    for (let h = 1; h <= 4; h++) {
      v += (Math.sin(2 * Math.PI * freq * h * t) * Math.exp(-1.1 * h * t)) / h;
    }
    into[startSample + i] += v * env * amp * 0.25;
  }
}

/**
 * A whole strum: every sounding string, staggered evenly across `spreadMs`, in the given
 * order. Writes each string's true offset onto the string object as `trueAt`, so the caller can
 * compare what was measured against what was generated.
 */
export function synthStrum(strings, { direction, spreadMs, sampleRate, noise = 0 }) {
  const samples = new Float32Array(Math.round(sampleRate * 1.6));
  const lead = Math.round(sampleRate * 0.1);
  const order = direction === 'down' ? strings : [...strings].reverse();
  const gap = order.length > 1 ? spreadMs / (order.length - 1) : 0;

  order.forEach((s, i) => {
    const at = lead + Math.round(((i * gap) / 1000) * sampleRate);
    // Low strings of a strum carry more energy, which is also what makes a shared amplitude
    // threshold useless. Reproduce it so the self test meets the same difficulty.
    const amp = 1 - 0.07 * s.index;
    pluck(samples, at, s.freq, sampleRate, amp);
    s.trueAt = ((at - lead) / sampleRate) * 1000;
  });

  if (noise > 0) {
    for (let i = 0; i < samples.length; i++) samples[i] += (Math.random() * 2 - 1) * noise;
  }
  return { samples, onsetIndex: lead };
}

/** Arrivals with the earliest string set to zero, which is how every reading is reported. */
export function relative(measured) {
  const heard = measured.filter((m) => m.at !== null);
  if (!heard.length) return measured;
  const first = Math.min(...heard.map((m) => m.at));
  measured.forEach((m) => { if (m.at !== null) m.rel = m.at - first; });
  return measured;
}
