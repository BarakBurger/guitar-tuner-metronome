// A sustained reference pitch. Two detuned oscillators so it sounds like an instrument
// rather than a test tone, which makes beating against your own string easier to hear.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, masterOut } from './audio.js';
import { NOTES, midiToFreq } from './theory.js';
import { keepAwake, letSleep } from './wake.js';

export function initDrone(root, getA4) {
  const $ = (id) => root.querySelector(id);
  const grid = $('#pitch-grid');
  const octave = $('#drone-octave');
  const wave = $('#drone-wave');
  const vol = $('#drone-vol');
  const toggle = $('#drone-toggle');
  const status = $('#drone-status');

  let pitchClass = 9; // A
  let nodes = null;

  NOTES.forEach((name, pc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pitch-btn';
    btn.textContent = name;
    btn.setAttribute('aria-pressed', String(pc === pitchClass));
    btn.addEventListener('click', () => {
      pitchClass = pc;
      [...grid.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === pc)));
      if (nodes) retune();
      announce();
    });
    grid.appendChild(btn);
  });

  function midi() {
    return (Number(octave.value) + 1) * 12 + pitchClass;
  }

  function label() {
    return `${NOTES[pitchClass]}${octave.value}`;
  }

  function announce() {
    status.textContent = nodes
      ? tr('drone.playing', { note: label(), hz: midiToFreq(midi(), getA4()).toFixed(1) })
      : tr('drone.silent');
  }

  function retune() {
    const f = midiToFreq(midi(), getA4());
    const t = audioCtx().currentTime;
    nodes.oscs[0].frequency.setTargetAtTime(f, t, 0.03);
    nodes.oscs[1].frequency.setTargetAtTime(f * 1.0015, t, 0.03);
  }

  function start() {
    const c = ensureAudio();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(Number(vol.value) / 100 * 0.3 + 0.0001, c.currentTime + 0.15);
    gain.connect(masterOut());

    const f = midiToFreq(midi(), getA4());
    const oscs = [f, f * 1.0015].map((freq) => {
      const o = c.createOscillator();
      o.type = wave.value;
      o.frequency.setValueAtTime(freq, c.currentTime);
      o.connect(gain);
      o.start();
      return o;
    });

    nodes = { gain, oscs };
    toggle.textContent = tr('drone.stop');
    toggle.dataset.on = 'true';
    // A reference you tune against by ear: hands on the instrument, nothing on the screen.
    keepAwake();
    announce();
  }

  function stop() {
    if (!nodes) return;
    letSleep();
    const c = audioCtx();
    nodes.gain.gain.cancelScheduledValues(c.currentTime);
    nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, c.currentTime);
    nodes.gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.12);
    nodes.oscs.forEach((o) => o.stop(c.currentTime + 0.2));
    nodes = null;
    toggle.textContent = tr('drone.play');
    toggle.dataset.on = 'false';
    announce();
  }

  toggle.addEventListener('click', () => (nodes ? stop() : start()));
  octave.addEventListener('change', () => { if (nodes) retune(); announce(); });
  wave.addEventListener('change', () => { if (nodes) nodes.oscs.forEach((o) => { o.type = wave.value; }); });
  vol.addEventListener('input', () => {
    if (!nodes) return;
    nodes.gain.gain.setTargetAtTime(Number(vol.value) / 100 * 0.3 + 0.0001, audioCtx().currentTime, 0.02);
  });

  function retranslate() {
    toggle.textContent = tr(nodes ? 'drone.stop' : 'drone.play');
    announce();
  }

  return { stop, retranslate };
}
