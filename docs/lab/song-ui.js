// The page around song.js. One button: press it, the song plays, it names the chords.
//
// The strum reader next door has two buttons, a self-check and then a Listen that stays dead
// until the check has been run. That was one button too many and one rule nobody could guess.
// Here the only control is Listen, and pressing it again before the time is up reads what it
// has so far.

import { detect, cycleOf, tempo, MIN_BPM, MAX_BPM } from './song.js';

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
      // Noise suppression strips the quiet upper notes a chord is recognised by, and automatic
      // gain flattens the decay the tracker uses to tell a strum from its ring-out.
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
    let beat = null;
    try {
      r = detect(samples, ctx.sampleRate);
      // The beat is read from the same recording but on its own evidence, so a song whose
      // chords cannot be made out still gets a tempo, and the other way round.
      beat = tempo(samples, ctx.sampleRate);
    } catch (err) { setStatus('The reading failed.', String(err && err.message), 'bad'); return; }
    renderTempo(beat);
    render(r);
  }, 30);
}

const WORDS = {
  good: 'Clear reading.',
  shaky: 'Not certain. Check the ones that sound wrong against the chord book.',
  poor: 'A guess. Try a stretch where the chords ring out on their own.',
};

function render(r) {
  const out = $('result');
  out.textContent = '';

  if (!r.ok) {
    setStatus('Could not read it.', '', 'bad');
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = r.reason;
    out.appendChild(p);
    return;
  }

  const n = r.unique.length;
  setStatus(`${n} chord${n === 1 ? '' : 's'}: ${r.unique.join(' ')}`,
    `${r.chords.length} change${r.chords.length === 1 ? '' : 's'} over ${r.seconds.toFixed(1)} seconds.`,
    r.confidence === 'poor' ? 'bad' : 'good');

  const names = r.chords.map((c) => c.name);
  const loop = cycleOf(names);

  if (loop) {
    const line = document.createElement('p');
    line.className = 'loop';
    line.append('It goes round: ');
    const b = document.createElement('b');
    b.textContent = loop.join('  ');
    line.appendChild(b);
    out.appendChild(line);
  }

  const row = document.createElement('div');
  row.className = 'chords';
  // A loop, when there is one, is the first few chords of the reading, so the quality of the
  // chip at i is the quality of the chord at i either way.
  (loop || names).forEach((name, i) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.q = r.chords[i].quality;
    chip.textContent = name;
    row.appendChild(chip);
  });
  out.appendChild(row);

  if (loop && loop.length < names.length) {
    const all = document.createElement('p');
    all.className = 'hint';
    all.textContent = `As played: ${names.join('  ')}`;
    out.appendChild(all);
  }

  const conf = document.createElement('p');
  conf.className = 'conf';
  conf.dataset.c = r.confidence;
  conf.textContent = WORDS[r.confidence];
  out.appendChild(conf);

  const table = document.createElement('table');
  table.innerHTML = '<tr><th>Chord</th><th>From</th><th>To</th></tr>';
  r.chords.forEach((c) => {
    const tr = document.createElement('tr');
    [c.name, `${c.from.toFixed(1)}s`, `${c.to.toFixed(1)}s`].forEach((text) => {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    });
    table.appendChild(tr);
  });
  out.appendChild(table);
}

const TEMPO_WORDS = {
  good: 'Steady pulse.',
  shaky: 'Loose. Worth checking against the metronome.',
  poor: 'Little to go on. There may be no steady beat in what it heard.',
};

// What comes out of the reader, and what the halve and double buttons have done to it since.
let shown = null;

function renderTempo(beat) {
  const card = $('tempo-card');
  const out = $('tempo');
  out.textContent = '';
  if (!beat) {
    card.hidden = true;
    shown = null;
    return;
  }

  card.hidden = false;
  shown = { bpm: beat.bpm, confidence: beat.confidence };

  const big = document.createElement('p');
  big.className = 'bpm';
  big.id = 'bpm-value';
  out.appendChild(big);

  const conf = document.createElement('p');
  conf.className = 'conf';
  conf.dataset.c = beat.confidence;
  conf.textContent = TEMPO_WORDS[beat.confidence];

  const row = document.createElement('div');
  row.className = 'tempo-row';
  // A song at 80 is also a song at 160 counted twice as fast, and sometimes nothing in the
  // sound says which one the player is counting. These are for when it picked the other one.
  [['Half', 0.5], ['Double', 2]].forEach(([label, by]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ghost';
    b.textContent = label;
    b.addEventListener('click', () => {
      const next = shown.bpm * by;
      if (next < MIN_BPM || next > MAX_BPM) return;
      shown.bpm = next;
      paintBpm();
    });
    row.appendChild(b);
  });

  out.appendChild(row);
  out.appendChild(conf);
  paintBpm();
}

function paintBpm() {
  const el = $('bpm-value');
  if (!el || !shown) return;
  el.innerHTML = `${Math.round(shown.bpm)}<span class="bpm-unit">BPM</span>`;
  [...document.querySelectorAll('.tempo-row button')].forEach((b, i) => {
    const next = shown.bpm * (i === 0 ? 0.5 : 2);
    b.disabled = next < MIN_BPM || next > MAX_BPM;
  });
}

$('listen').addEventListener('click', listen);
