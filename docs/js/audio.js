// One AudioContext for the whole app. Browsers will not start one without a user gesture,
// so every tool calls ensureAudio() from inside a click handler before making a sound.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctor({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function audioCtx() { return ctx; }
export function masterOut() { return master; }

/** A short plucked-ish tone. Used for the metronome click, the ear trainer and chord playback. */
export function blip(freq, when, { duration = 0.22, type = 'triangle', gain = 0.3 } = {}) {
  const c = ensureAudio();
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  env.gain.setValueAtTime(0.0001, when);
  env.gain.exponentialRampToValueAtTime(gain, when + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(env).connect(master);
  osc.start(when);
  osc.stop(when + duration + 0.05);
  return osc;
}
