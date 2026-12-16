// Chord change trainer. You type a progression, it counts you through it at a tempo and
// tells you what is coming next.
//
// The thing people actually practise here is the change, not the chord, so the display is
// built around the one that has not happened yet: the next shape is on screen the whole time
// and a countdown says how many beats are left to get there.

import { t as tr } from './i18n.js';
import { ensureAudio, audioCtx, createBus, killBus, blip } from './audio.js';
import { parseChordName, chordDiagram } from './chords.js';
import { initSavedList } from './saved.js';
import { CHORD_TYPES, chordShape, shapeNotes, noteName, midiToFreq } from './theory.js';
import { keepAwake, letSleep } from './wake.js';

const STANDARD = [40, 45, 50, 55, 59, 64];

/**
 * "Am F C G", "Am | F | C G", "C-G-Am-F" all work. Returns { chords, bad }.
 * chords is [{ text, pc, typeId }], bad is whatever could not be read.
 */
export function parseProgression(text) {
  const tokens = text.split(/[\s|,\-–]+/).map((t) => t.trim()).filter(Boolean);
  const chords = [];
  const bad = [];
  for (const token of tokens) {
    const hit = parseChordName(token);
    if (hit) chords.push({ text: token, ...hit });
    else bad.push(token);
  }
  return { chords, bad };
}

export function initChanges(root, getA4) {
  const $ = (id) => root.querySelector(id);

  const input = $('#prog-input');
  const barsSel = $('#prog-bars');
  const bpmSlider = $('#prog-bpm');
  const bpmValue = $('#prog-bpm-value');
  const strumBox = $('#prog-strum');
  const clickBox = $('#prog-click');
  const playBtn = $('#prog-play');
  const errorEl = $('#prog-error');
  const nowName = $('#prog-now-name');
  const nowDiagram = $('#prog-now-diagram');
  const nextName = $('#prog-next-name');
  const nextDiagram = $('#prog-next-diagram');
  const countEl = $('#prog-count');
  const listEl = $('#prog-list');

  let chords = [];
  let playing = false;
  let timer = null;
  let raf = null;
  const marks = [];   // { index, beatInBar, time }
  let bus = null;

  function shapeFor(chord) {
    return chordShape(chord.pc, chord.typeId, chord.bassPc);
  }

  function label(chord) {
    const type = CHORD_TYPES.find((t) => t.id === chord.typeId);
    const flats = /b/.test(chord.text.slice(1, 2));
    const name = noteName(chord.pc, flats) + type.suffix;
    return chord.bassPc === null || chord.bassPc === undefined || chord.bassPc === chord.pc
      ? name
      : `${name}/${noteName(chord.bassPc, flats)}`;
  }

  function paintSlot(nameEl, diagramEl, chord) {
    if (!chord) {
      nameEl.textContent = '–';
      diagramEl.innerHTML = '';
      return;
    }
    nameEl.textContent = label(chord);
    diagramEl.innerHTML = '';
    const svg = chordDiagram(shapeFor(chord));
    svg.setAttribute('aria-hidden', 'true');
    diagramEl.appendChild(svg);
  }

  function paintList(activeIndex = -1) {
    listEl.innerHTML = '';
    chords.forEach((chord, i) => {
      const chip = document.createElement('span');
      chip.className = 'prog-chip';
      chip.textContent = label(chord);
      if (i === activeIndex) chip.dataset.now = 'true';
      listEl.appendChild(chip);
    });
  }

  function read() {
    errorEl.hidden = true;
    const { chords: parsed, bad } = parseProgression(input.value);
    if (bad.length) {
      errorEl.hidden = false;
      errorEl.textContent = tr('prog.unknown', { text: bad.join('", "') });
    }
    chords = parsed;
    paintList();
    paintSlot(nowName, nowDiagram, chords[0]);
    paintSlot(nextName, nextDiagram, chords[1]);
    return chords.length > 0;
  }

  function click(time, accent) {
    const c = audioCtx();
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(accent ? 1600 : 1100, time);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(accent ? 0.34 : 0.18, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    osc.connect(env).connect(bus);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  function scheduleRun(from) {
    const spb = 60 / Number(bpmSlider.value);
    const bars = Number(barsSel.value);
    const beatsPerChord = bars * 4;
    let t = from;

    chords.forEach((chord, index) => {
      for (let b = 0; b < beatsPerChord; b++) {
        if (clickBox.checked) click(t + b * spb, b % 4 === 0);
        marks.push({ index, beatsLeft: beatsPerChord - b, time: t + b * spb });
      }
      if (strumBox.checked) {
        shapeNotes(shapeFor(chord).frets).forEach((midi, i) => {
          blip(midiToFreq(midi, getA4()), t + i * 0.035, {
            duration: Math.min(2.4, beatsPerChord * spb * 0.9),
            type: 'triangle',
            gain: 0.13,
            destination: bus,
          });
        });
      }
      t += beatsPerChord * spb;
    });
    return t;
  }

  function paint() {
    const c = audioCtx();
    while (marks.length && marks[0].time <= c.currentTime) {
      const { index, beatsLeft } = marks.shift();
      paintSlot(nowName, nowDiagram, chords[index]);
      paintSlot(nextName, nextDiagram, chords[(index + 1) % chords.length]);
      paintList(index);
      countEl.textContent = beatsLeft === 1
        ? tr('prog.changenow')
        : tr('prog.changein', { count: beatsLeft - 1 });
    }
    raf = requestAnimationFrame(paint);
  }

  function start() {
    if (!read()) {
      errorEl.hidden = false;
      errorEl.textContent = tr('prog.empty');
      return;
    }
    ensureAudio();
    killBus(bus);
    bus = createBus();
    playing = true;
    marks.length = 0;
    let end = scheduleRun(audioCtx().currentTime + 0.15);
    playBtn.textContent = tr('prog.stop');
    playBtn.dataset.on = 'true';
    // The next shape and the countdown are on screen the whole time. Losing them mid
    // progression ends the exercise.
    keepAwake();
    raf = requestAnimationFrame(paint);
    timer = setInterval(() => {
      if (!playing) return;
      if (audioCtx().currentTime > end - 0.6) end = scheduleRun(end);
    }, 150);
  }

  function stop() {
    if (playing) letSleep();
    playing = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    killBus(bus);
    bus = null;
    marks.length = 0;
    playBtn.textContent = tr('prog.play');
    playBtn.dataset.on = 'false';
    countEl.textContent = '';
    paintList();
  }

  playBtn.addEventListener('click', () => (playing ? stop() : start()));
  input.addEventListener('change', () => { if (playing) stop(); read(); });
  input.addEventListener('blur', () => { if (!playing) read(); });
  barsSel.addEventListener('change', () => { if (playing) { stop(); start(); } });
  [strumBox, clickBox].forEach((box) => {
    box.addEventListener('change', () => { if (playing) { stop(); start(); } });
  });

  function setBpm(v) {
    const next = Math.min(240, Math.max(30, v));
    bpmSlider.value = String(next);
    bpmValue.textContent = String(next);
    if (playing) { stop(); start(); }
  }
  bpmSlider.addEventListener('input', () => { bpmValue.textContent = bpmSlider.value; });
  bpmSlider.addEventListener('change', () => setBpm(Number(bpmSlider.value)));
  $('#prog-bpm-up').addEventListener('click', () => setBpm(Number(bpmSlider.value) + 5));
  $('#prog-bpm-down').addEventListener('click', () => setBpm(Number(bpmSlider.value) - 5));

  root.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (playing) stop();
      input.value = btn.dataset.preset;
      read();
    });
  });

  // What a player saves is the exercise, not just the chords: the same progression at 70 over
  // two bars and at 140 over one are two different things to practise, so the tempo and the
  // bar count go in with the text and come back with it.
  const savedList = initSavedList({
    slot: 'prog',
    saveBtn: $('#prog-save'),
    listEl: $('#prog-saved-list'),
    noteEl: $('#prog-saved-note'),
    collect: () => ({
      text: input.value,
      bpm: Number(bpmSlider.value),
      bars: Number(barsSel.value),
      click: clickBox.checked,
      strum: strumBox.checked,
    }),
    apply: (row) => {
      if (playing) stop();
      input.value = row.text;
      if (row.bars) barsSel.value = String(row.bars);
      if (typeof row.click === 'boolean') clickBox.checked = row.click;
      if (typeof row.strum === 'boolean') strumBox.checked = row.strum;
      read();
      if (row.bpm) setBpm(Number(row.bpm));
    },
    describe: (row) => (row.bpm ? `${row.text} \u00B7 ${row.bpm}` : row.text),
  });

  read();

  function retranslate() {
    playBtn.textContent = tr(playing ? 'prog.stop' : 'prog.play');
    if (!playing) countEl.textContent = '';
    savedList.retranslate();
  }

  return { stop: () => { if (playing) stop(); }, retranslate };
}
