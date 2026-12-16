// Sing the note. You type a chord progression, it sounds one note out of each chord, and then
// it listens to your voice and tells you how far off you are, in cents.
//
// Three decisions shape the whole thing.
//
// First, octaves. A bass and a soprano cannot sing the same reference, so the note is placed in
// the octave nearest your range before it is played, and by default an answer an octave away
// still counts. The octave you actually sang is reported separately, so "right note, an octave
// low" reads as what it is rather than as a miss.
//
// Second, the reference stops before the listening starts. The microphone would otherwise hear
// the app's own tone and score it as a perfect answer.
//
// Third, a hit has to be held. Crossing the target on the way past is not singing in tune, so
// the note has to stay inside the tolerance for HOLD_MS before it counts.

import { t as tr } from './i18n.js';
import { isPublicWeb } from './platform.js';
import { ensureAudio, audioCtx, createBus, killBus, blip } from './audio.js';
import { parseChordName } from './chords.js';
import { keepAwake, letSleep } from './wake.js';
import { initSavedList } from './saved.js';
import { CHORD_TYPES, midiToFreq, freqToMidiFloat, noteLabel } from './theory.js';
import { autoCorrelate } from './tuner.js';

const BUF = 2048;
const HISTORY = 5;

// Keeping the room out. A tuner is held against a loud string a few centimetres away; this
// screen is a phone on a table in a room with an air conditioner, a fridge, traffic, or someone
// drilling. Four separate filters, because no single one of them is enough:
//
//   1. A band pass before anything else. Singing lives between about 80Hz and 1.1kHz, and
//      rumble below it is most of what a compressor, a lorry or a washing machine puts out.
//   2. A noise floor measured in the actual room at the start, rather than a constant guessed
//      here. Anything that does not stand clearly above it is not a voice.
//   3. A periodicity test. A sung note is strongly periodic and broadband noise is not, which
//      is the one measurement that separates a voice from a drill at the same loudness.
//   4. A stability test. A voice holds a pitch for a moment; noise jumps about, so a reading
//      only counts once several frames in a row agree.
const BAND_LOW_HZ = 80;        // below this is rumble, not singing
const BAND_HIGH_HZ = 1100;     // above this is hiss and harmonics
const CAL_MS = 1200;           // how long the room is measured for before the first note
const NOISE_MULT = 3.5;        // a voice has to be this much louder than the room
const FLOOR_MIN = 0.012;       // and never below this, however quiet the room is
const ROOM_LOUD = 0.05;        // above this the room is worth complaining about
const CONFIDENCE_MIN = 0.7;    // how periodic a reading has to be to be a voice
const STABLE_CENTS = 90;       // how close the recent frames must agree

const TOLERANCE = 25;   // cents. Inside this counts as the note.
const HOLD_MS = 700;    // and it has to stay inside it for this long.
const PLAY_MS = 1800;   // how long the reference sounds before the listening starts.
const GAP_MS = 700;     // a breath between a hit and the next chord.

// The middle of each voice, as a MIDI number. The target note is dropped into whichever
// octave sits closest to this, so nobody is asked for a pitch they cannot reach.
const CENTRES = { low: 48, mid: 55, high: 62 };

// Which note of the chord to sing. The index is into the chord type's own intervals, so for a
// sus4 the second note is the fourth rather than a third, and the label says "2nd" not "third"
// for exactly that reason.
const DEGREES = [
  { id: 'root', index: 0, labelKey: 'sing.deg.root' },
  { id: 'second', index: 1, labelKey: 'sing.deg.second' },
  { id: 'third', index: 2, labelKey: 'sing.deg.third' },
];

const VOICES = [
  { id: 'low', labelKey: 'sing.voice.low' },
  { id: 'mid', labelKey: 'sing.voice.mid' },
  { id: 'high', labelKey: 'sing.voice.high' },
];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Put a pitch class in the octave nearest a centre note. */
export function placeInOctave(pc, centre) {
  let midi = ((pc % 12) + 12) % 12;
  while (midi < centre - 6) midi += 12;
  while (midi > centre + 6) midi -= 12;
  return midi;
}

/**
 * "C Am F G" or "C, Am, F, G" into the notes to sing.
 * Returns { steps, bad } so a typo can be named rather than silently dropped.
 */
export function readProgramme(text, degreeIndex, centre) {
  const tokens = text.split(/[\s,|]+/).filter(Boolean);
  const steps = [];
  const bad = [];
  tokens.forEach((token) => {
    const hit = parseChordName(token);
    if (!hit) { bad.push(token); return; }
    const type = CHORD_TYPES.find((t) => t.id === hit.typeId);
    // A triad has three notes; asking for the third note of a chord that has it is always
    // safe, and anything beyond what the chord holds falls back to the root.
    const interval = type.intervals[degreeIndex] ?? type.intervals[0];
    const pc = (hit.pc + interval) % 12;
    steps.push({ token, midi: placeInOctave(pc, centre) });
  });
  return { steps, bad };
}

/**
 * How far a sung frequency is from the target.
 * `octaves` is how many octaves away it landed, `cents` is the error once that is taken out,
 * so the two questions "is it the right note" and "is it the right octave" stay separate.
 */
export function compare(freq, targetMidi, a4) {
  const sung = freqToMidiFloat(freq, a4);
  const diff = sung - targetMidi;
  const octaves = Math.round(diff / 12);
  const cents = (diff - octaves * 12) * 100;
  return { sung, octaves, cents };
}

export function initSing(root, getA4) {
  const $ = (id) => root.querySelector(id);

  const input = $('#sing-chords');
  const degreeSel = $('#sing-degree');
  const voiceSel = $('#sing-voice');
  const anyOct = $('#sing-anyoctave');
  const readout = $('#sing-readout');
  const targetEl = $('#sing-target');
  const heardEl = $('#sing-heard');
  const meter = $('#sing-meter');
  const needle = $('#sing-needle');
  const verdict = $('#sing-verdict');
  const toggle = $('#sing-toggle');
  const againBtn = $('#sing-again');
  const skipBtn = $('#sing-skip');
  const scoreEl = $('#sing-score');
  const errorEl = $('#sing-error');

  let stream = null;
  let ctx = null;
  let analyser = null;
  let raf = null;
  let buffer = new Float32Array(BUF);
  let bus = null;
  let noiseFloor = FLOOR_MIN;
  const roomSamples = [];

  const history = [];
  let steps = [];
  let index = 0;
  let results = [];
  let phase = 'idle';          // idle | playing | listening | between
  let holdSince = null;
  const timers = new Set();

  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
  }

  function fillSelects() {
    const keepDegree = degreeSel.value;
    const keepVoice = voiceSel.value;
    degreeSel.innerHTML = '';
    DEGREES.forEach((d) => {
      const o = document.createElement('option');
      o.value = d.id; o.textContent = tr(d.labelKey);
      degreeSel.appendChild(o);
    });
    voiceSel.innerHTML = '';
    VOICES.forEach((v) => {
      const o = document.createElement('option');
      o.value = v.id; o.textContent = tr(v.labelKey);
      voiceSel.appendChild(o);
    });
    degreeSel.value = keepDegree || 'root';
    voiceSel.value = keepVoice || 'mid';
  }
  fillSelects();

  function degreeIndex() {
    return (DEGREES.find((d) => d.id === degreeSel.value) || DEGREES[0]).index;
  }

  function centre() {
    return CENTRES[voiceSel.value] ?? CENTRES.mid;
  }

  function clearMeter() {
    needle.style.left = '50%';
    meter.dataset.state = '';
    meter.dataset.live = 'false';
    heardEl.textContent = '';
    readout.dataset.state = '';
  }

  function showTarget(midi) {
    const label = noteLabel(midi);
    readout.dataset.idle = 'false';
    targetEl.innerHTML = `${label.slice(0, -1)}<sub>${label.slice(-1)}</sub>`;
  }

  // ----------------------------------------------------------------- the run

  // A note you are about to sing has to be HELD, not plucked. blip() is the app's plucked tone,
  // right for a metronome click and a strummed chord and wrong here: measured at the master bus
  // it is down to a twentieth of its peak within 300ms and inaudible by 600ms, so by the time
  // the listening started the reference had been silent for most of a second. This holds its
  // level for the whole window and only then lets go.
  function playReference() {
    const step = steps[index];
    if (!step) return;
    ensureAudio();
    killBus(bus);
    bus = createBus();
    const c = audioCtx();
    const t = c.currentTime + 0.03;
    const secs = PLAY_MS / 1000;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(step.midi, getA4()), t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.3, t + 0.04);
    env.gain.setValueAtTime(0.3, t + secs - 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    osc.connect(env).connect(bus);
    osc.start(t);
    osc.stop(t + secs + 0.05);
  }

  function beginStep() {
    const step = steps[index];
    if (!step) return finish();

    phase = 'playing';
    holdSince = null;
    history.length = 0;
    clearMeter();
    showTarget(step.midi);
    verdict.textContent = tr('sing.listen', { chord: step.token, note: noteLabel(step.midi) });
    scoreEl.textContent = tr('sing.progress', { at: index + 1, of: steps.length });

    playReference();
    later(() => {
      // The reference has to be silent before the microphone is believed, or the app scores
      // its own tone.
      killBus(bus); bus = null;
      phase = 'listening';
      verdict.textContent = tr('sing.now', { note: noteLabel(step.midi) });
    }, PLAY_MS);
  }

  function land(cents) {
    results.push(Math.abs(cents));
    phase = 'between';
    meter.dataset.state = 'good';
    verdict.textContent = tr('sing.got', { cents: Math.abs(Math.round(cents)) });
    index += 1;
    later(beginStep, GAP_MS);
  }

  function finish() {
    const hits = results.filter((c) => c !== null && c <= TOLERANCE).length;
    const scored = results.filter((c) => c !== null);
    const avg = scored.length
      ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
      : 0;
    stopListening();
    phase = 'idle';
    readout.dataset.idle = 'true';
    targetEl.textContent = '—';
    clearMeter();
    verdict.textContent = tr('sing.done', { hits, of: steps.length });
    scoreEl.textContent = scored.length
      ? tr('sing.average', { cents: avg })
      : '';
    toggle.textContent = tr('sing.start');
    toggle.dataset.on = 'false';
    againBtn.disabled = true;
    skipBtn.disabled = true;
  }

  function render(freq) {
    const step = steps[index];
    if (!step) return;
    const a4 = getA4();
    const { sung, octaves, cents } = compare(freq, step.midi, a4);

    const sameOctave = octaves === 0;
    const octaveOk = anyOct.checked || sameOctave;
    const close = Math.abs(cents) <= TOLERANCE;
    const near = Math.abs(cents) <= 45;

    const shown = Math.max(-50, Math.min(50, cents));
    needle.style.left = `${50 + (shown / 50) * 44}%`;
    meter.dataset.live = 'true';
    meter.dataset.state = close && octaveOk ? 'good' : near ? 'near' : 'off';
    readout.dataset.state = meter.dataset.state;

    const heardLabel = noteLabel(Math.round(sung));
    heardEl.textContent = tr('sing.heard', { note: heardLabel, cents: Math.round(cents) });

    if (!octaveOk && close) {
      verdict.textContent = tr(octaves > 0 ? 'sing.octavehigh' : 'sing.octavelow');
      holdSince = null;
      return;
    }

    if (!close || !octaveOk) {
      holdSince = null;
      // "A little high" is wrong advice when the voice is two semitones away, and that is the
      // normal state at the start of a step. Past a quarter tone it names both notes instead.
      verdict.textContent = Math.abs(cents) > 60
        ? tr(cents > 0 ? 'sing.farhigh' : 'sing.farlow', {
            note: heardLabel, target: noteLabel(step.midi),
          })
        : tr(cents > 0 ? 'sing.high' : 'sing.low');
      return;
    }

    const now = performance.now();
    if (holdSince === null) holdSince = now;
    verdict.textContent = tr('sing.hold');
    if (now - holdSince >= HOLD_MS) land(cents);
  }

  function rms() {
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
    return Math.sqrt(sum / buffer.length);
  }

  function ignore() {
    holdSince = null;
    history.length = 0;
    meter.dataset.live = 'false';
    heardEl.textContent = '';
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!analyser) return;

    if (phase === 'calibrating') {
      analyser.getFloatTimeDomainData(buffer);
      roomSamples.push(rms());
      return;
    }
    if (phase !== 'listening') return;

    analyser.getFloatTimeDomainData(buffer);
    const result = autoCorrelate(buffer, ctx.sampleRate);

    // Not a voice: too quiet for this room, or not periodic enough to be one.
    if (!result || result.rms < noiseFloor || result.confidence < CONFIDENCE_MIN) {
      ignore();
      return;
    }

    history.push(result.freq);
    if (history.length > HISTORY) history.shift();
    if (history.length < 3) return;

    // Noise that survives the gates still wanders. A voice does not.
    const spread = 1200 * Math.log2(Math.max(...history) / Math.min(...history));
    if (spread > STABLE_CENTS) { meter.dataset.live = 'false'; return; }

    render(median(history));
  }

  async function startListening() {
    errorEl.hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (err) {
      errorEl.hidden = false;
      errorEl.textContent = err && err.name === 'NotAllowedError'
        ? tr(isPublicWeb() ? 'tuner.blocked' : 'tuner.blockedapp')
        : tr('tuner.nomic');
      return false;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctor();
    if (ctx.state === 'suspended') await ctx.resume();
    analyser = ctx.createAnalyser();
    analyser.fftSize = BUF * 2;
    buffer = new Float32Array(BUF);

    // Two gentle filters rather than one steep one: a steep filter rings, and ringing is a
    // periodic signal, which is exactly what the pitch detector is looking for.
    const high = ctx.createBiquadFilter();
    high.type = 'highpass'; high.frequency.value = BAND_LOW_HZ; high.Q.value = 0.7;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = BAND_HIGH_HZ; low.Q.value = 0.7;
    ctx.createMediaStreamSource(stream).connect(high).connect(low).connect(analyser);
    // A run is sung, not tapped. Hold the screen open for as long as it is listening.
    keepAwake();
    loop();
    return true;
  }

  function stopListening() {
    cancelAnimationFrame(raf);
    raf = null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      letSleep();
    }
    if (ctx) ctx.close();
    stream = null; ctx = null; analyser = null;
  }

  async function start() {
    const { steps: parsed, bad } = readProgramme(input.value, degreeIndex(), centre());
    if (bad.length) {
      errorEl.hidden = false;
      errorEl.textContent = tr('sing.unknown', { text: bad.join(', ') });
      return;
    }
    if (!parsed.length) {
      errorEl.hidden = false;
      errorEl.textContent = tr('sing.empty');
      return;
    }

    steps = parsed;
    index = 0;
    results = [];
    scoreEl.textContent = '';

    // The audio context has to be opened from inside the click, before the await, or iOS
    // treats the first note as sound without a gesture and refuses it.
    ensureAudio();

    const ok = await startListening();
    if (!ok) return;

    toggle.textContent = tr('sing.stop');
    toggle.dataset.on = 'true';
    againBtn.disabled = false;
    skipBtn.disabled = false;

    // Listen to the room first, with nobody singing, and set the gate from what is actually
    // there. A constant picked on this machine would be wrong in every other room.
    phase = 'calibrating';
    roomSamples.length = 0;
    verdict.textContent = tr('sing.room');
    await new Promise((r) => later(r, CAL_MS));
    if (phase !== 'calibrating') return;   // stopped while we were measuring
    const room = roomSamples.length ? median(roomSamples) : 0;
    noiseFloor = Math.max(FLOOR_MIN, room * NOISE_MULT);
    if (room > ROOM_LOUD) {
      errorEl.hidden = false;
      errorEl.textContent = tr('sing.noisy');
    }
    beginStep();
  }

  function stop() {
    clearTimers();
    killBus(bus); bus = null;
    stopListening();
    phase = 'idle';
    holdSince = null;
    history.length = 0;
    readout.dataset.idle = 'true';
    targetEl.textContent = '—';
    clearMeter();
    toggle.textContent = tr('sing.start');
    toggle.dataset.on = 'false';
    againBtn.disabled = true;
    skipBtn.disabled = true;
    verdict.textContent = tr('sing.press');
  }

  toggle.addEventListener('click', () => (stream ? stop() : start()));

  againBtn.addEventListener('click', () => {
    if (phase === 'idle' || !steps[index]) return;
    clearTimers();
    phase = 'playing';
    holdSince = null;
    playReference();
    later(() => {
      killBus(bus); bus = null;
      phase = 'listening';
      verdict.textContent = tr('sing.now', { note: noteLabel(steps[index].midi) });
    }, PLAY_MS);
  });

  skipBtn.addEventListener('click', () => {
    if (phase === 'idle' || !steps[index]) return;
    clearTimers();
    killBus(bus); bus = null;
    results.push(null);
    index += 1;
    beginStep();
  });

  // Changing the programme, the degree or the range mid run would leave the score meaning two
  // different exercises, so it stops first.
  [input, degreeSel, voiceSel].forEach((el) => {
    el.addEventListener('change', () => { if (stream) stop(); errorEl.hidden = true; });
  });

  againBtn.disabled = true;
  skipBtn.disabled = true;
  verdict.textContent = tr('sing.press');

  // The note being sung and the range it is placed in are part of the exercise, so they are
  // saved with the chords. Loading one stops a run in progress, because a score that spans two
  // different programmes means nothing.
  const savedList = initSavedList({
    slot: 'sing',
    saveBtn: $('#sing-save'),
    listEl: $('#sing-saved-list'),
    noteEl: $('#sing-saved-note'),
    collect: () => ({
      text: input.value,
      degree: degreeSel.value,
      voice: voiceSel.value,
      anyOctave: anyOct.checked,
    }),
    apply: (row) => {
      if (stream || timers.size) stop();
      errorEl.hidden = true;
      input.value = row.text;
      if (row.degree) degreeSel.value = row.degree;
      if (row.voice) voiceSel.value = row.voice;
      if (typeof row.anyOctave === 'boolean') anyOct.checked = row.anyOctave;
    },
    describe: (row) => row.text,
  });

  function retranslate() {
    fillSelects();
    if (phase === 'idle') verdict.textContent = tr('sing.press');
    savedList.retranslate();
  }

  return { stop: () => { if (stream || timers.size) stop(); }, retranslate };
}
