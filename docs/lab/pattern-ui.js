// The page around pattern.js. Opening the microphone, recording a stretch, drawing the answer.
//
// Unlike the strum lab next door, this records a CONTINUOUS stretch and analyses it in one go.
// There is nothing to arm and nothing to label: you press once, the song plays, it reads it.

import { analyse, format } from './pattern.js';
import { pluck, STANDARD } from './analyse.js';
import { midiToFreq } from '../js/theory.js';

const $ = (id) => document.getElementById(id);

let ctx = null;
let stream = null;
let node = null;
let chunks = [];
let total = 0;
let level = 0;
let recording = false;
let stopAt = 0;
let painting = false;

// ------------------------------------------------------------- the check

// Render a known pattern, hand it over with no hint of what it was, and see what comes back.
function renderKnown(bar, bpm, bars, sampleRate) {
  const eighth = 60 / bpm / 2;
  const buf = new Float32Array(Math.round(sampleRate * (eighth * bar.length * bars + 2)));
  const lead = Math.round(sampleRate * 0.3);
  let seed = 11;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  for (let b = 0; b < bars; b++) {
    bar.forEach((sym, i) => {
      if (sym === '.') return;
      const idx = b * bar.length + i;
      const at = lead + Math.round((idx * eighth + ((rnd() * 2 - 1) * 8) / 1000) * sampleRate);
      const down = sym === 'D';
      // A real upstroke catches fewer strings, from the top down, and carries less weight.
      const strings = down ? STANDARD : [...STANDARD].slice(2).reverse();
      const spread = (down ? 22 : 16) / 1000;
      strings.forEach((midi, k) => {
        const start = at + Math.round(((k * spread) / (strings.length - 1)) * sampleRate);
        pluck(buf, start, midiToFreq(midi, 440), sampleRate, (down ? 1 : 0.62) * (1 - 0.06 * k));
      });
    });
  }
  for (let i = 0; i < buf.length; i++) buf[i] += (rnd() * 2 - 1) * 0.002;
  return buf;
}

function runSelfTest() {
  const sr = 44100;
  const cases = [
    { name: 'down, down up, up down up', bar: ['D', '.', 'D', 'U', '.', 'U', 'D', 'U'], bpm: 100 },
    { name: 'straight eighths', bar: ['D', 'U', 'D', 'U', 'D', 'U', 'D', 'U'], bpm: 120 },
    { name: 'all downstrokes', bar: ['D', '.', 'D', '.', 'D', '.', 'D', '.'], bpm: 80 },
  ];

  const rows = [];
  let passed = 0;
  let first = null;
  for (const c of cases) {
    const r = analyse(renderKnown(c.bar, c.bpm, 6, sr), sr);
    if (!first) first = r;
    const want = (r.ok && r.gridIsBeat ? c.bar.filter((_, i) => i % 2 === 0) : c.bar).join('');
    let got = '-';
    let ok = false;
    if (r.ok && r.cycle) {
      const reps = Math.ceil(want.length / r.cycle.bar.length);
      const full = Array(reps).fill(r.cycle.bar).flat().slice(0, want.length);
      got = full.join('');
      for (let i = 0; i < full.length; i++) {
        if (full.slice(i).concat(full.slice(0, i)).join('') === want) { ok = true; break; }
      }
      if (Math.abs(r.bpm - c.bpm) / c.bpm > 0.05) ok = false;
    }
    if (ok) passed++;
    rows.push(
      `<tr><td>${c.name}</td><td>${want}</td><td>${got}</td>` +
      `<td>${r.ok ? r.bpm.toFixed(0) : '-'}</td><td>${c.bpm}</td>` +
      `<td style="color:${ok ? '#7FD3BE' : '#E08A8A'}">${ok ? 'read it' : 'missed'}</td></tr>`,
    );
  }

  $('test-out').innerHTML =
    `<p class="conf" data-c="${passed === cases.length ? 'good' : 'poor'}">` +
    `${passed} of ${cases.length} patterns read back correctly, tempo included.` +
    (passed === cases.length
      ? ' The reading works. Anything it gets wrong below is about the audio it was given.'
      : ' Something is wrong in here, not in your recording.') +
    `</p><table><tr><th>pattern</th><th>played</th><th>read</th><th>bpm read</th><th>bpm played</th><th></th></tr>` +
    rows.join('') + '</table>';

  // Show the first one as a finished answer too, so what a result looks like is on screen
  // before anyone has to get a microphone working.
  if (first && first.ok) render(first, true);
}

// ------------------------------------------------------------ microphone

function setStatus(main, sub, tone) {
  $('status-main').textContent = main;
  $('status-sub').textContent = sub || '';
  $('status').dataset.tone = tone || 'idle';
}

function paintMeter() {
  if (!painting) return;
  $('meter-fill').style.width = `${Math.min(100, Math.round(level * 320))}%`;
  if (recording) {
    const left = Math.max(0, (stopAt - performance.now()) / 1000);
    setStatus('Listening...', `${left.toFixed(1)} seconds left. Let it play.`, 'listening');
  }
  requestAnimationFrame(paintMeter);
}

function ingest(block) {
  let sum = 0;
  for (let i = 0; i < block.length; i++) sum += block[i] * block[i];
  level = Math.sqrt(sum / block.length);
  if (!recording) return;
  chunks.push(block);
  total += block.length;
}

async function openMic() {
  $('mic-error').hidden = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // Every one of these would fight the measurement. Noise suppression removes exactly the
      // transients being counted, and automatic gain flattens the loud/soft difference that
      // decides which half of the grid is the beat.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    $('mic-error').hidden = false;
    $('mic-error').textContent = err && err.name === 'NotAllowedError'
      ? 'The microphone was blocked. Allow it for this site in the address bar, then press Listen again.'
      : 'No microphone available on this device.';
    setStatus('Could not open the microphone.', '', 'bad');
    return false;
  }

  const Ctor = window.AudioContext || window.webkitAudioContext;
  ctx = new Ctor();
  await ctx.audioWorklet.addModule('capture-worklet.js');
  node = new AudioWorkletNode(ctx, 'capture');
  node.port.onmessage = (e) => ingest(e.data);
  ctx.createMediaStreamSource(stream).connect(node);
  const sink = ctx.createGain();
  sink.gain.value = 0;
  node.connect(sink).connect(ctx.destination);

  // Not awaited: a context only resumes off a real user gesture, and if that promise never
  // settles, awaiting it strands this function with the microphone already open.
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  $('meter').hidden = false;
  painting = true;
  paintMeter();
  return true;
}

// ---------------------------------------------------------------- record

async function listen() {
  if (recording) { finish(); return; }
  if (!ctx && !(await openMic())) return;

  const secs = Number($('secs').value);
  chunks = [];
  total = 0;
  recording = true;
  stopAt = performance.now() + secs * 1000;
  $('listen').textContent = 'Stop and read it';
  $('listen').dataset.busy = 'true';
  setStatus('Listening...', `${secs} seconds. Let it play.`, 'listening');
  setTimeout(() => { if (recording) finish(); }, secs * 1000 + 60);
}

function finish() {
  if (!recording) return;
  recording = false;
  $('listen').textContent = 'Listen';
  $('listen').dataset.busy = 'false';

  const samples = new Float32Array(total);
  let at = 0;
  for (const c of chunks) { samples.set(c, at); at += c.length; }
  chunks = [];

  if (total < ctx.sampleRate * 2) {
    setStatus('Too short to read.', 'Give it at least a few seconds of playing.', 'bad');
    return;
  }

  setStatus('Working it out...', '', 'listening');
  // Let the status paint before the analysis blocks the thread.
  setTimeout(() => {
    let r;
    try { r = analyse(samples, ctx.sampleRate); }
    catch (err) { setStatus('The reading failed.', String(err && err.message), 'bad'); return; }
    render(r);
  }, 30);
}

// ---------------------------------------------------------------- output

function render(r, demo = false) {
  const out = $('result');
  if (!r.ok) {
    setStatus('Could not read it.', r.reason, 'bad');
    out.innerHTML = `<p class="conf" data-c="poor">${r.reason} Try a louder or steadier stretch of the song.</p>`;
    return;
  }

  const bar = r.cycle ? r.cycle.bar : r.strip;
  const perBeat = r.gridIsBeat ? 1 : 2;
  const beats = [];
  for (let i = 0; i < bar.length; i += perBeat) {
    beats.push(
      `<div class="beat">${bar.slice(i, i + perBeat)
        .map((s) => `<span class="slot" data-s="${s}">${s === '.' ? '&middot;' : s}</span>`)
        .join('')}</div>`,
    );
  }

  const note = {
    good: 'The strums sat on a steady grid, so this should be right.',
    shaky: 'The pulse wandered a little, so treat the directions as a good guess.',
    poor: 'No steady pulse to lock onto. This is a guess, and probably a bad one. A stretch with clearer strumming will do better.',
  }[r.confidence];

  if (!demo) setStatus(
    `${Math.round(r.bpm)} BPM`,
    r.cycle ? `Pattern of ${r.cycle.length} ${r.gridIsBeat ? 'beats' : 'eighths'}, ${r.strums} strums heard.` : `${r.strums} strums heard.`,
    r.confidence === 'poor' ? 'bad' : 'good',
  );

  out.innerHTML =
    (demo ? '<p class="conf" data-c="shaky">This is the made up song from the check above, not your recording. It is here so you can see what an answer looks like.</p>' : '') +
    `<div class="bpm">${Math.round(r.bpm)}<small>BPM${r.bpmUnusual ? ', which is unusual, so it may be double or half the real tempo' : ''}</small></div>` +
    `<div class="pattern">${beats.join('')}</div>` +
    `<p class="legend">D is a downstroke, U is an upstroke, a dot is the hand passing the strings without hitting them. ` +
    `Grouped one box per beat.</p>` +
    `<p class="legend" style="font-family:ui-monospace,monospace;color:#B8B8C6">${format(bar, perBeat)}</p>` +
    `<p class="conf" data-c="${r.confidence}">${note}</p>` +
    (r.gridIsBeat ? '<p class="legend">Read as all downstrokes, one per beat, because nothing alternated in weight the way a down up pattern does.</p>' : '');

  $('card-result').classList.add('done');
}

// ---------------------------------------------------------------- wiring

$('self-test').addEventListener('click', () => {
  runSelfTest();
  $('card-test').classList.add('done');
  $('listen').disabled = false;
  setStatus('Ready. Press Listen, then play the song.', 'The microphone opens on your first press.', 'idle');
});

$('listen').addEventListener('click', listen);
