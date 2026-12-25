// Metronome. The clicks are scheduled ahead of time on the audio clock, not fired from
// setInterval, because setInterval drifts and a drifting metronome is worse than none.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus } from './audio.js';
import { tempoName } from './theory.js';
import { keepAwake, letSleep } from './wake.js';
import { readSetting, writeSetting } from './saved.js';

const LOOKAHEAD_MS = 25;    // how often the scheduler wakes up
const SCHEDULE_AHEAD = 0.12; // how far ahead of the clock it writes clicks

// A hidden page has its timers throttled to roughly one wake-up a second, so a lookahead of
// 0.12s runs dry between wake-ups and the click stutters. The audio clock itself keeps going,
// which is the part that matters, so the answer is to write further ahead than the throttling:
// two seconds of clicks are already on the clock before the browser slows the timer down.
// The cost is that a tempo change takes up to two seconds to be heard, and that only happens
// on a page nobody is looking at.
const SCHEDULE_AHEAD_HIDDEN = 2;

// Three clicks, not three pitches of one click. Beat 1 has to be recognisable without
// counting, so it gets a timbre of its own: two sine partials a fifth apart, which rings like
// a small bell, against the dry square tick the other beats keep.
const VOICES = {
  accent: { type: 'sine', decay: 0.1, partials: [[1850, 0.42], [2775, 0.2]] },
  beat: { type: 'square', decay: 0.045, partials: [[1100, 0.36]] },
  sub: { type: 'square', decay: 0.04, partials: [[760, 0.16]] },
};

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

  let bpm = Number(readSetting('metroBpm', 100)) || 100;
  let beatsPerBar = Number(readSetting('metroBeats', 4)) || 4;
  let subdiv = Number(readSetting('metroSubdiv', 1)) || 1;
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
    writeSetting('metroBpm', bpm);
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

  function click(kind, time) {
    const voice = VOICES[kind];
    const c = audioCtx();
    for (const [freq, gain] of voice.partials) {
      const osc = c.createOscillator();
      const env = c.createGain();
      osc.type = voice.type;
      osc.frequency.setValueAtTime(freq, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(gain, time + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, time + voice.decay);
      osc.connect(env).connect(bus);
      osc.start(time);
      osc.stop(time + voice.decay + 0.02);
    }
  }

  function schedule(beatIndex, time) {
    const onBeat = beatIndex % subdiv === 0;
    const beatNumber = Math.floor(beatIndex / subdiv);
    click(!onBeat ? 'sub' : beatNumber === 0 ? 'accent' : 'beat', time);
    if (onBeat) queue.push({ beat: beatNumber, time });
  }

  function scheduler() {
    if (!bus) return;
    const c = audioCtx();
    // The dots are drawn from requestAnimationFrame, which does not run while the page is
    // hidden, so drop everything already past except the one that is due: without this the
    // queue grows for as long as the page stays in the background.
    while (queue.length > 1 && queue[1].time <= c.currentTime) queue.shift();
    const ahead = document.visibilityState === 'hidden' ? SCHEDULE_AHEAD_HIDDEN : SCHEDULE_AHEAD;
    while (nextNoteTime < c.currentTime + ahead) {
      schedule(tick, nextNoteTime);
      nextNoteTime += 60 / bpm / subdiv;
      tick = (tick + 1) % (beatsPerBar * subdiv);
    }
  }

  // Fill the buffer the moment the page goes away, before the browser gets round to slowing
  // the timer down. Waiting for the next wake-up is too late: it may not come for a second,
  // and by then the clicks already on the clock have run out.
  document.addEventListener('visibilitychange', () => {
    if (running && document.visibilityState === 'hidden') scheduler();
  });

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
    writeSetting('metroBeats', beatsPerBar);
    drawDots();
    if (running) { stop(); start(); }
  });

  subdivSelect.addEventListener('change', () => {
    subdiv = Number(subdivSelect.value);
    writeSetting('metroSubdiv', subdiv);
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

  beatsSelect.value = String(beatsPerBar);
  subdivSelect.value = String(subdiv);
  drawDots();
  setBpm(bpm);

  function retranslate() {
    drawDots();
    toggle.textContent = tr(running ? 'metro.stop' : 'metro.start');
    bpmName.textContent = tempoName(bpm);
  }

  return { stop: () => { if (running) stop(); }, retranslate };
}
