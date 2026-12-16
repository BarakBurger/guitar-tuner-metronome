// Metronome. The clicks are scheduled ahead of time on the audio clock, not fired from
// setInterval, because setInterval drifts and a drifting metronome is worse than none.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus } from './audio.js';
import { tempoName } from './theory.js';
import { keepAwake, letSleep } from './wake.js';

const LOOKAHEAD_MS = 25;    // how often the scheduler wakes up
const SCHEDULE_AHEAD = 0.12; // how far ahead of the clock it writes clicks

export function initMetronome(root) {
  const $ = (id) => root.querySelector(id);

  const bpmValue = $('#bpm-value');
  const bpmName = $('#bpm-name');
  const slider = $('#bpm-slider');
  const dots = $('#beat-dots');
  const beatsSelect = $('#beats-select');
  const subdivSelect = $('#subdiv-select');
  const toggle = $('#metro-toggle');
  const tapBtn = $('#tap-btn');
  const tapHint = $('#tap-hint');

  let bpm = 100;
  let beatsPerBar = 4;
  let subdiv = 1;
  let running = false;
  let timer = null;
  let nextNoteTime = 0;
  let tick = 0;            // counts subdivisions within the bar
  let taps = [];
  const queue = [];        // {beat, time} waiting to be drawn
  let bus = null;

  function setBpm(next) {
    bpm = Math.min(300, Math.max(30, Math.round(next)));
    bpmValue.textContent = String(bpm);
    bpmName.textContent = tempoName(bpm);
    if (slider.value !== String(bpm)) slider.value = String(bpm);
  }

  function drawDots() {
    dots.innerHTML = '';
    for (let i = 0; i < beatsPerBar; i++) {
      const dot = document.createElement('span');
      dot.className = 'beat-dot';
      if (i === 0) dot.dataset.accent = 'true';
      dots.appendChild(dot);
    }
    dots.setAttribute('aria-label', tr('metro.bar', { count: beatsPerBar }));
  }

  function schedule(beatIndex, time) {
    const onBeat = beatIndex % subdiv === 0;
    const beatNumber = Math.floor(beatIndex / subdiv);
    const accent = onBeat && beatNumber === 0;
    const freq = accent ? 1600 : onBeat ? 1100 : 760;
    const gain = accent ? 0.5 : onBeat ? 0.36 : 0.16;
    const c = audioCtx();
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(gain, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    osc.connect(env).connect(bus);
    osc.start(time);
    osc.stop(time + 0.06);
    if (onBeat) queue.push({ beat: beatNumber, time });
  }

  function scheduler() {
    const c = audioCtx();
    while (nextNoteTime < c.currentTime + SCHEDULE_AHEAD) {
      schedule(tick, nextNoteTime);
      nextNoteTime += 60 / bpm / subdiv;
      tick = (tick + 1) % (beatsPerBar * subdiv);
    }
  }

  let raf = null;
  function paint() {
    const c = audioCtx();
    while (queue.length && queue[0].time <= c.currentTime) {
      const { beat } = queue.shift();
      [...dots.children].forEach((d, i) => { d.dataset.lit = String(i === beat); });
    }
    raf = requestAnimationFrame(paint);
  }

  function start() {
    ensureAudio();
    killBus(bus);
    bus = createBus();
    running = true;
    tick = 0;
    queue.length = 0;
    nextNoteTime = audioCtx().currentTime + 0.08;
    timer = setInterval(scheduler, LOOKAHEAD_MS);
    raf = requestAnimationFrame(paint);
    toggle.textContent = tr('metro.stop');
    toggle.dataset.on = 'true';
    // You play along with both hands for as long as this runs. If the screen locks the page
    // is suspended with it and the click stops, which is worse than no metronome at all.
    keepAwake();
  }

  function stop() {
    if (running) letSleep();
    running = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    killBus(bus);
    bus = null;
    queue.length = 0;
    [...dots.children].forEach((d) => { d.dataset.lit = 'false'; });
    toggle.textContent = tr('metro.start');
    toggle.dataset.on = 'false';
  }

  toggle.addEventListener('click', () => (running ? stop() : start()));
  slider.addEventListener('input', () => setBpm(Number(slider.value)));
  $('#bpm-up').addEventListener('click', () => setBpm(bpm + 1));
  $('#bpm-down').addEventListener('click', () => setBpm(bpm - 1));

  beatsSelect.addEventListener('change', () => {
    beatsPerBar = Number(beatsSelect.value);
    drawDots();
    if (running) { stop(); start(); }
  });

  subdivSelect.addEventListener('change', () => {
    subdiv = Number(subdivSelect.value);
    if (running) { stop(); start(); }
  });

  tapBtn.addEventListener('click', () => {
    const now = performance.now();
    taps = taps.filter((t) => now - t < 2500);
    taps.push(now);
    if (taps.length < 2) {
      tapHint.textContent = tr('metro.tapmore');
      return;
    }
    const gaps = [];
    for (let i = 1; i < taps.length; i++) gaps.push(taps[i] - taps[i - 1]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    setBpm(60000 / avg);
    tapHint.textContent = tr('metro.tapset', { count: taps.length });
  });

  drawDots();
  setBpm(bpm);

  function retranslate() {
    drawDots();
    toggle.textContent = tr(running ? 'metro.stop' : 'metro.start');
    bpmName.textContent = tempoName(bpm);
  }

  return { stop: () => { if (running) stop(); }, retranslate };
}
