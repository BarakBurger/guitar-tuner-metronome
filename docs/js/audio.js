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

/**
 * A bus for one run of one tool.
 *
 * Web Audio is scheduled ahead of time, which is the whole point of it, but it means a Stop
 * button cannot simply "not play the rest": the rest is already on the clock. Every tool that
 * schedules ahead sends its sound through a bus of its own, and stopping cuts the bus. The
 * oscillators keep running to their own stop times, silently, and tidy themselves up.
 */
export function createBus() {
  const c = ensureAudio();
  const bus = c.createGain();
  bus.gain.setValueAtTime(1, c.currentTime);
  bus.connect(master);
  return bus;
}

/** Silence a bus now and drop it. Anything still scheduled on it is inaudible from here. */
export function killBus(bus) {
  if (!bus) return;
  const c = audioCtx();
  if (!c) return;
  const now = c.currentTime;
  // 8 ms rather than an instant jump to zero: dropping a running waveform straight to
  // silence is a step change, and a step change is a click in the speaker.
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(bus.gain.value, now);
  bus.gain.linearRampToValueAtTime(0, now + 0.008);
  setTimeout(() => { try { bus.disconnect(); } catch { /* already gone */ } }, 80);
}

/** A short plucked-ish tone. Used for the metronome click, the ear trainer and chord playback. */
export function blip(freq, when, { duration = 0.22, type = 'triangle', gain = 0.3, destination = null } = {}) {
  const c = ensureAudio();
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  env.gain.setValueAtTime(0.0001, when);
  env.gain.exponentialRampToValueAtTime(gain, when + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(env).connect(destination || master);
  osc.start(when);
  osc.stop(when + duration + 0.05);
  return osc;
}
