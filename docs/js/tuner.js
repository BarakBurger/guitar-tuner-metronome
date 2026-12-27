// Tuner. Autocorrelation on the raw microphone signal.
//
// Two things matter and both are easy to get wrong. First, the browser's voice processing
// (echo cancellation, noise suppression, auto gain) mangles a sustained string, so all three
// are switched off. Second, autocorrelation happily locks onto the half or double period, so
// the lag search is bounded to a musical range and the result is median-smoothed before it
// reaches the needle.

import { t as tr } from './i18n.js';
import { isPublicWeb } from './platform.js';
import { describePitch, noteLabel, TUNINGS, midiToFreq } from './theory.js';
import { keepAwake, letSleep } from './wake.js';
import { readSetting, writeSetting } from './saved.js';

const BUF = 2048;
const MIN_HZ = 55;    // below the low B of a 5 string bass leaves room to spare
const MAX_HZ = 1400;  // above the 12th fret of the high E
const RMS_GATE = 0.008;
const HISTORY = 5;

export function autoCorrelate(buf, sampleRate) {
  const size = buf.length;

  let rms = 0;
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / size);
  if (rms < RMS_GATE) return null;

  const minLag = Math.floor(sampleRate / MAX_HZ);
  const maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), Math.floor(size / 2));
  if (maxLag <= minLag) return null;

  // Correlation at lag 0 normalises everything else.
  let c0 = 0;
  for (let i = 0; i < size; i++) c0 += buf[i] * buf[i];
  if (c0 === 0) return null;

  const corr = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = 0; i < size - lag; i++) sum += buf[i] * buf[i + lag];
    corr[lag] = sum;
  }

  // Walk past the descending shoulder, then take the highest peak that follows.
  let lag = minLag;
  while (lag < maxLag && corr[lag] > corr[lag + 1]) lag++;

  let best = -Infinity;
  let bestLag = -1;
  for (let i = lag; i <= maxLag; i++) {
    if (corr[i] > best) { best = corr[i]; bestLag = i; }
  }
  if (bestLag < 1 || best <= 0) return null;

  const confidence = best / c0;
  if (confidence < 0.25) return null;

  // Parabolic interpolation around the peak for sub-sample resolution.
  const x1 = corr[bestLag - 1], x2 = corr[bestLag], x3 = corr[bestLag + 1];
  const a = (x1 + x3 - 2 * x2) / 2;
  const b = (x3 - x1) / 2;
  const refined = a ? bestLag - b / (2 * a) : bestLag;

  const freq = sampleRate / refined;
  if (freq < MIN_HZ || freq > MAX_HZ) return null;
  return { freq, rms, confidence };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function initTuner(root, getA4, setA4) {
  const $ = (id) => root.querySelector(id);

  const select = $('#tuning-select');
  const a4Value = $('#a4-value');
  const noteEl = $('#tuner-note');
  const freqEl = $('#tuner-freq');
  const readout = $('#tuner-readout');
  const meter = $('#tuner-meter');
  const needle = $('#tuner-needle');
  const verdict = $('#tuner-verdict');
  const toggle = $('#tuner-toggle');
  const errorEl = $('#tuner-error');
  const stringList = $('#string-list');

  let stream = null;
  let ctx = null;
  let analyser = null;
  let raf = null;
  let buffer = new Float32Array(BUF);
  const history = [];
  const settled = new Set();
  let quietFrames = 0;

  function fillTunings() {
    const keep = select.value;
    select.innerHTML = '';
    TUNINGS.forEach((one) => {
      const opt = document.createElement('option');
      opt.value = one.id;
      opt.textContent = tr(one.labelKey);
      select.appendChild(opt);
    });
    if (keep) select.value = keep;
  }
  fillTunings();
  // Which tuning you play in does not change between visits, so asking again every time the
  // page loads is asking a question that already has an answer.
  const remembered = readSetting('tuning', '');
  if (remembered && TUNINGS.some((one) => one.id === remembered)) select.value = remembered;
  select.addEventListener('change', () => writeSetting('tuning', select.value));

  function tuning() {
    return TUNINGS.find((t) => t.id === select.value) || TUNINGS[0];
  }

  function drawStrings() {
    stringList.innerHTML = '';
    const t = tuning();
    if (!t.strings) {
      const li = document.createElement('li');
      li.className = 'hint';
      li.textContent = tr('tuner.chromatic');
      stringList.appendChild(li);
      return;
    }
    t.strings.forEach((midi) => {
      const li = document.createElement('li');
      li.className = 'string-chip';
      li.dataset.midi = String(midi);
      li.textContent = noteLabel(midi);
      stringList.appendChild(li);
    });
  }

  function markStrings(midi, inTune) {
    [...stringList.children].forEach((chip) => {
      if (!chip.dataset.midi) return;
      const isTarget = Number(chip.dataset.midi) === midi;
      chip.dataset.active = String(isTarget);
      if (isTarget && inTune) settled.add(midi);
      chip.dataset.done = String(settled.has(Number(chip.dataset.midi)));
    });
  }

  function clearReading(message) {
    readout.dataset.state = '';
    noteEl.textContent = '—';
    freqEl.textContent = 'no signal';
    needle.style.left = '50%';
    meter.dataset.state = '';
    meter.setAttribute('aria-label', tr('tuner.meter.none'));
    verdict.textContent = message;
    [...stringList.children].forEach((c) => { c.dataset.active = 'false'; });
  }

  function render(freq) {
    const a4 = getA4();
    const info = describePitch(freq, a4);
    const t = tuning();

    // Snap to the nearest string of the chosen tuning, so a slightly flat low E still
    // reads as "low E, flat" rather than as the semitone below it.
    let targetMidi = info.midi;
    if (t.strings) {
      targetMidi = t.strings.reduce((best, m) =>
        Math.abs(m - info.midi) < Math.abs(best - info.midi) ? m : best, t.strings[0]);
      if (Math.abs(targetMidi - info.midi) > 1) targetMidi = info.midi;
    }

    const target = midiToFreq(targetMidi, a4);
    const cents = Math.max(-50, Math.min(50, Math.round(1200 * Math.log2(freq / target))));
    const abs = Math.abs(cents);
    const state = abs <= 5 ? 'good' : abs <= 15 ? 'near' : 'off';

    const label = noteLabel(targetMidi);
    readout.dataset.idle = 'false';
    noteEl.innerHTML = `${label.slice(0, -1)}<sub>${label.slice(-1)}</sub>`;
    // Which side of the note the string is sitting on, right next to the reading: + means
    // sharp, so the peg comes down, − means flat, so it goes up. The sentence underneath says
    // the same thing in words, but a sign is read without being read.
    const sign = cents > 0 ? '+' : cents < 0 ? '\u2212' : '';
    freqEl.innerHTML = `${freq.toFixed(1)} Hz<span class="freq-sign">${sign}</span>`;
    readout.dataset.state = state;

    // The needle is positioned, not transformed: a percentage transform would be a
    // percentage of the needle's own 4px width rather than of the meter.
    needle.style.left = `${50 + (cents / 50) * 44}%`;
    meter.dataset.state = state;
    meter.dataset.live = 'true';

    const text = state === 'good'
      ? tr('tuner.intune', { note: label })
      : tr(cents > 0 ? 'tuner.sharp' : 'tuner.flat', { note: label, cents: abs });
    verdict.textContent = text;
    meter.setAttribute('aria-label', `${tr('tuner.meter')} ${text}`);

    markStrings(targetMidi, state === 'good');
  }

  function loop() {
    analyser.getFloatTimeDomainData(buffer);
    const result = autoCorrelate(buffer, ctx.sampleRate);

    if (result) {
      quietFrames = 0;
      history.push(result.freq);
      if (history.length > HISTORY) history.shift();
      if (history.length >= 3) render(median(history));
    } else {
      quietFrames++;
      if (quietFrames > 25) {
        history.length = 0;
        meter.dataset.live = 'false';
        clearReading(tr('tuner.ring'));
      }
    }
    raf = requestAnimationFrame(loop);
  }

  async function start() {
    errorEl.hidden = true;
    toggle.disabled = true;
    toggle.textContent = tr('tuner.listen');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      toggle.disabled = false;
      toggle.textContent = tr('tuner.listen');
      errorEl.hidden = false;
      errorEl.textContent = err && err.name === 'NotAllowedError'
        ? tr(isPublicWeb() ? 'tuner.blocked' : 'tuner.blockedapp')
        : tr('tuner.nomic');
      return;
    }

    const Ctor = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctor();
    if (ctx.state === 'suspended') await ctx.resume();
    analyser = ctx.createAnalyser();
    analyser.fftSize = BUF * 2;
    buffer = new Float32Array(BUF);
    ctx.createMediaStreamSource(stream).connect(analyser);

    settled.clear();
    history.length = 0;
    quietFrames = 0;
    toggle.disabled = false;
    toggle.textContent = tr('tuner.stop');
    toggle.dataset.on = 'true';
    clearReading(tr('tuner.listening'));
    // Both hands are on the guitar from here, so nothing will touch the screen until the
    // string is in tune. Hold the screen open until Stop.
    keepAwake();
    loop();
  }

  function stop() {
    cancelAnimationFrame(raf);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      letSleep();
    }
    if (ctx) ctx.close();
    stream = null; ctx = null; analyser = null;
    meter.dataset.live = 'false';
    toggle.textContent = tr('tuner.listen');
    toggle.dataset.on = 'false';
    clearReading(tr('tuner.stopped'));
  }

  toggle.addEventListener('click', () => (stream ? stop() : start()));
  select.addEventListener('change', () => { settled.clear(); drawStrings(); });

  // Called when the language changes so the option list and the idle text follow.
  function retranslate() { fillTunings(); drawStrings(); clearReading(tr('tuner.press')); }

  function paintA4() { a4Value.textContent = `${getA4()} Hz`; }
  $('#a4-up').addEventListener('click', () => { setA4(getA4() + 1); paintA4(); });
  $('#a4-down').addEventListener('click', () => { setA4(getA4() - 1); paintA4(); });

  drawStrings();
  paintA4();

  return { stop: () => { if (stream) stop(); }, paintA4, retranslate };
}
