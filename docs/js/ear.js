// Interval trainer. Plays two notes and asks for the distance between them.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus, blip } from './audio.js';
import { INTERVALS, midiToFreq } from './theory.js';

export function initEar(root, getA4) {
  const $ = (id) => root.querySelector(id);

  const rangeSel = $('#ear-range');
  const dirSel = $('#ear-dir');
  const playBtn = $('#ear-play');
  const replayBtn = $('#ear-replay');
  const answers = $('#ear-answers');
  const feedback = $('#ear-feedback');
  const scoreEl = $('#ear-score');

  let current = null;   // { semitones, low, high, descending }
  let answered = false;
  let right = 0;
  let asked = 0;
  let bus = null;

  function pool() {
    return rangeSel.value === 'simple' ? INTERVALS.filter((i) => i.common) : INTERVALS;
  }

  function drawAnswers() {
    answers.innerHTML = '';
    pool().forEach((interval) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'answer-btn';
      btn.textContent = tr(interval.nameKey);
      btn.disabled = true;
      btn.addEventListener('click', () => answer(interval, btn));
      answers.appendChild(btn);
    });
  }

  function setAnswersEnabled(on) {
    [...answers.children].forEach((b) => {
      b.disabled = !on;
      delete b.dataset.mark;
    });
  }

  function play() {
    ensureAudio();
    killBus(bus);
    bus = createBus();
    const c = audioCtx();
    const t = c.currentTime + 0.1;
    const a4 = getA4();
    const first = current.descending ? current.high : current.low;
    const second = current.descending ? current.low : current.high;
    blip(midiToFreq(first, a4), t, { duration: 0.75, type: 'triangle', gain: 0.25, destination: bus });
    blip(midiToFreq(second, a4), t + 0.85, { duration: 0.75, type: 'triangle', gain: 0.25, destination: bus });
  }

  function next() {
    const choices = pool();
    const pick = choices[Math.floor(Math.random() * choices.length)];
    const low = 55 + Math.floor(Math.random() * 10);   // somewhere around the middle of a piano
    const descending = dirSel.value === 'down'
      || (dirSel.value === 'both' && Math.random() < 0.5);

    current = { semitones: pick.semitones, low, high: low + pick.semitones, descending };
    answered = false;
    asked++;
    setAnswersEnabled(true);
    replayBtn.disabled = false;
    feedback.textContent = tr(descending ? 'ear.playdown' : 'ear.playup');
    play();
  }

  function answer(interval, btn) {
    if (answered) return;
    answered = true;
    const correct = interval.semitones === current.semitones;
    if (correct) right++;

    [...answers.children].forEach((b) => { b.disabled = true; });
    btn.dataset.mark = correct ? 'right' : 'wrong';

    if (!correct) {
      const trueName = tr(INTERVALS.find((i) => i.semitones === current.semitones).nameKey);
      [...answers.children].forEach((b) => {
        if (b.textContent === trueName) b.dataset.mark = 'right';
      });
      const article = /^[AEIOU]/i.test(trueName) ? 'an' : 'a';
      feedback.textContent = tr('ear.wrong', { article, name: trueName });
    } else {
      feedback.textContent = tr('ear.right');
    }
    scoreEl.textContent = tr('ear.score', { right, asked });
  }

  playBtn.addEventListener('click', next);
  replayBtn.addEventListener('click', () => { if (current) play(); });
  rangeSel.addEventListener('change', () => {
    drawAnswers();
    current = null;
    replayBtn.disabled = true;
    feedback.textContent = tr('ear.start');
  });

  drawAnswers();
  function retranslate() {
    drawAnswers();
    scoreEl.textContent = tr('ear.score', { right, asked });
    feedback.textContent = tr('ear.start');
    current = null;
    replayBtn.disabled = true;
  }

  return { stop: () => { killBus(bus); bus = null; }, retranslate };
}
