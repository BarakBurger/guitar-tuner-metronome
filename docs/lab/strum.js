// Strum lab, the page. The measurement lives in analyse.js, which has no DOM in it and is
// tested from node; this file is capture, labelling and drawing.
//
// This is an experiment, not a feature. It is not in the app's navigation, it has no
// translations, and nothing in the app imports it. If the answer is no, the folder gets
// deleted and the app is untouched.
//
// Three decisions shape it.
//
// First, the measurement is per string, not broadband. A strum is one broadband onset, so
// broadband onset detection can only say "a strum happened". The direction is in the few
// milliseconds between the individual strings, so each string's own fundamental is tracked
// separately and asked when it started.
//
// Second, the self test runs a SIMULTANEOUS synthesised strum through the identical code
// first. Whatever offsets come back from six notes struck at one instant are pure artifact,
// and they are subtracted from every live reading. An earlier version of this file measured
// the artifact by averaging the error across a synthesised downstroke and upstroke, which
// mixed the artifact up with the stagger it was supposed to be isolating.
//
// Third, the labels come from the player. You strum, you say what you played, and only then is
// the reading filed. Letting the analyser label its own data would answer nothing.

import { chordShape, midiToFreq, CHORD_TYPES, NOTES } from '../js/theory.js';
import {
  arrivals, slope, rankCorrelation, synthStrum, relative,
  STANDARD, STRING_NAMES, WINDOW_MS, STEP_MS, ONSET_FRAC, PRE_MS, POST_MS,
} from './analyse.js';

const REFRACTORY_MS = 150; // a strum is not two strums
const RMS_BLOCK_MS = 8;
const RISE_RATIO = 2.5;    // how far above the recent level counts as an attack
const ABS_FLOOR = 0.015;   // and never fire on near silence, however steep the rise
const RECENT_MIX = 0.1;    // per 8 ms block, so "recent" is about the last 80 ms
const KEEP_SEC = 3;

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// The chord under test
// ---------------------------------------------------------------------------

function currentStrings() {
  const choice = $('chord-root').value;
  if (choice === 'open') {
    return STANDARD.map((midi, index) => ({
      index, name: STRING_NAMES[index], midi, freq: midiToFreq(midi, 440),
    }));
  }
  const shape = chordShape(Number(choice), $('chord-type').value);
  const out = [];
  shape.frets.forEach((fret, index) => {
    if (fret === null) return;
    const midi = STANDARD[index] + fret;
    out.push({ index, name: STRING_NAMES[index], midi, freq: midiToFreq(midi, 440) });
  });
  return out;
}

function describeChord() {
  const choice = $('chord-root').value;
  if (choice === 'open') return 'open strings';
  const type = CHORD_TYPES.find((t) => t.id === $('chord-type').value);
  return NOTES[Number(choice)] + (type ? type.suffix : '');
}

// ---------------------------------------------------------------------------
// Self test and calibration
// ---------------------------------------------------------------------------

let bias = null;     // per string index, ms of pure artifact
let neutral = null;  // slope a simultaneous strum reads as, after correction

function measureSynth(strings, direction, spreadMs, noise, sampleRate) {
  const copy = strings.map((s) => ({ ...s }));
  const { samples, onsetIndex } = synthStrum(copy, { direction, spreadMs, sampleRate, noise });
  const measured = relative(arrivals(samples, onsetIndex, copy, sampleRate));
  const trueFirst = Math.min(...copy.map((s) => s.trueAt));
  copy.forEach((s) => { s.trueRel = s.trueAt - trueFirst; });
  return { measured, truth: copy };
}

function runSelfTest() {
  // The device's own rate, because a phone may run at 44.1k and the artifact is measured in
  // samples before it is reported in milliseconds.
  const sampleRate = ctx ? ctx.sampleRate : 48000;
  const spreadMs = Number($('test-spread').value);
  const noise = Number($('test-noise').value) / 1000;
  const strings = currentStrings();

  // Step one: six notes at one instant. Anything but zero here is the measurement's own doing.
  const flat = measureSynth(strings, 'down', 0, noise, sampleRate);
  bias = new Map();
  flat.measured.forEach((m) => { if (m.at !== null) bias.set(m.index, m.rel); });
  neutral = slope(flat.measured.map((m) => ({ ...m, at: m.rel === undefined ? null : m.rel - bias.get(m.index) })));

  // Step two: known staggers, corrected, to show the correction leaves the real thing intact.
  const rows = ['down', 'up'].map((direction) => {
    const { measured, truth } = measureSynth(strings, direction, spreadMs, noise, sampleRate);
    measured.forEach((m) => {
      m.corrected = m.at === null ? null : m.rel - (bias.get(m.index) ?? 0);
    });
    return {
      direction,
      measured,
      truth,
      raw: slope(measured.map((m) => ({ ...m, at: m.rel ?? null }))),
      fixed: slope(measured.map((m) => ({ ...m, at: m.corrected }))),
    };
  });

  renderSelfTest(flat, rows, spreadMs, sampleRate);
}

function renderSelfTest(flat, rows, spreadMs, sampleRate) {
  const artifact = Math.max(...[...bias.values()].map(Math.abs));
  const flatSlope = slope(flat.measured.map((m) => ({ ...m, at: m.rel ?? null })));

  const flatCells = flat.measured.filter((m) => m.at !== null)
    .map((m) => `<td>${m.name}<span>${m.rel.toFixed(1)}</span></td>`).join('');

  const parts = rows.map((r) => {
    const cells = r.measured.filter((m) => m.at !== null)
      .map((m) => `<td>${m.name}<span>${m.corrected.toFixed(1)}</span></td>`).join('');
    const truth = r.truth.map((s) => `<td>${s.name}<span>${s.trueRel.toFixed(1)}</span></td>`).join('');
    const right = r.fixed !== null && (r.direction === 'down' ? r.fixed > 0 : r.fixed < 0);
    return `
      <p class="sub"><b>${right ? 'Correct' : 'WRONG'}:</b> synthesised ${r.direction}stroke over
        ${spreadMs} ms reads ${r.fixed === null ? 'n/a' : r.fixed.toFixed(2)} ms per string after
        correction (${r.raw === null ? 'n/a' : r.raw.toFixed(2)} before).</p>
      <table class="grid">
        <tr class="lbl"><th>corrected</th>${cells}</tr>
        <tr class="lbl"><th>actual</th>${truth}</tr>
      </table>`;
  });

  const ok = Math.abs(flatSlope ?? 99) < 0.6
    && rows.every((r) => r.fixed !== null && (r.direction === 'down' ? r.fixed > 0 : r.fixed < 0));

  const verdict = ok
    ? `<p class="ok">Six notes struck at one instant read as ${flatSlope.toFixed(2)} ms per string,
       which is the zero it should be, and both known directions come back with the right sign.
       The measurement is not inventing a direction. Live readings below are corrected by the
       per string offsets in the first row.</p>`
    : `<p class="warn">Six notes struck at one instant read as ${flatSlope === null ? 'n/a' : flatSlope.toFixed(2)}
       ms per string, which should be zero, or a known direction came back with the wrong sign.
       The window length is distorting the result as much as the strum is, so nothing below can
       be trusted. Try a wider spread to see where it breaks.</p>`;

  $('test-out').innerHTML = `${verdict}
    <p class="sub">Artifact on a simultaneous strum, largest ${artifact.toFixed(1)} ms,
      at ${Math.round(sampleRate)} Hz with a ${WINDOW_MS} ms window:</p>
    <table class="grid"><tr class="lbl"><th>artifact</th>${flatCells}</tr></table>
    ${parts.join('')}
    <p class="sub"><b>This proves the code, not the premise.</b> It says the measurement can read
      a stagger that is really there and does not conjure one that is not. Whether a real guitar
      through a real microphone produces a readable stagger at all is what section 3 is for, and
      synthesised plucks are four sine harmonics, which a guitar is not.</p>`;
  $('test-out').hidden = false;
}

// ---------------------------------------------------------------------------
// Live capture
// ---------------------------------------------------------------------------

let ctx = null;
let stream = null;
let node = null;
let ring = null;
let written = 0;
let lastOnset = -Infinity;
let scanned = 0;
let recent = 0.002;
let waitNeed = -1;  // sample index the in-flight measurement is waiting for
let waitOnset = -1; // and the onset it will measure from
let level = 0;      // last block's RMS, for the meter
let threshold = 0;  // what it had to beat, for the meter
let meterRaf = null;
let pending = null;
let busy = false;
const collected = [];

async function start() {
  $('mic-error').hidden = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    $('mic-error').hidden = false;
    $('mic-error').textContent = err && err.name === 'NotAllowedError'
      ? 'The microphone was blocked. Allow it for this site and press Listen again.'
      : 'No microphone available.';
    return;
  }

  const Ctor = window.AudioContext || window.webkitAudioContext;
  ctx = new Ctor();
  await ctx.audioWorklet.addModule('capture-worklet.js');

  ring = new Float32Array(Math.round(ctx.sampleRate * KEEP_SEC));
  written = 0;
  scanned = 0;
  lastOnset = -Infinity;
  recent = 0.002;
  busy = false;
  waitNeed = -1;
  waitOnset = -1;

  node = new AudioWorkletNode(ctx, 'capture');
  node.port.onmessage = (e) => ingest(e.data);
  ctx.createMediaStreamSource(stream).connect(node);
  // A worklet with nothing downstream is still pulled, but a muted sink keeps the graph
  // obviously alive rather than relying on that.
  const sink = ctx.createGain();
  sink.gain.value = 0;
  node.connect(sink).connect(ctx.destination);

  $('meter').hidden = false;
  paintMeter();
  $('listen').textContent = 'Stop';
  $('listen').dataset.on = 'true';
  $('live-hint').textContent = `Strum ${describeChord()} once, then say what you played.`;
  if (!bias) $('live-hint').textContent += ' Run the self test first, or readings stay uncorrected.';

  // Resumed last, and deliberately not awaited. A context only resumes off a real user
  // gesture, and if that promise never settles, awaiting it earlier strands the whole function
  // with the microphone already open and a button still reading "Listen", so the one way out
  // is hidden at the exact moment the recording light is on.
  if (ctx.state === 'suspended') {
    ctx.resume().then(
      () => {},
      () => { $('live-hint').textContent = 'The browser would not start audio. Press Stop, then Listen again.'; },
    );
  }
}

function paintMeter() {
  const pct = (v) => Math.min(100, Math.round((v / 0.25) * 100));
  $('meter-fill').style.width = `${pct(level)}%`;
  $('meter-mark').style.left = `${pct(threshold)}%`;
  $('meter-text').textContent = `level ${level.toFixed(3)}, fires above ${threshold.toFixed(3)}`;
  meterRaf = requestAnimationFrame(paintMeter);
}

function stop() {
  if (meterRaf) cancelAnimationFrame(meterRaf);
  meterRaf = null;
  if (node) node.port.onmessage = null;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  if (ctx) ctx.close();
  ctx = null; stream = null; node = null;
  $('listen').textContent = 'Listen';
  $('listen').dataset.on = 'false';
  $('live-hint').textContent = 'Stopped.';
}

/**
 * Append a block and look for a strum.
 *
 * The buffer is deliberately not circular: the analysis needs a contiguous 320 ms AFTER the
 * onset, and unwrapping a circular buffer mid strum is a bug waiting to happen. It fills, then
 * keeps the most recent second and carries on.
 */
function ingest(block) {
  if (written + block.length > ring.length) {
    const keep = Math.round(ctx.sampleRate);
    const shift = written - keep;
    ring.copyWithin(0, shift, written);
    lastOnset -= shift;
    scanned = Math.max(0, scanned - shift);
    written = keep;
    // Every index into the buffer moves, including the one a measurement in flight is waiting
    // for. Forgetting this one wedged the detector permanently: `written` jumped backwards, the
    // old target could never be reached, and `busy` stayed true for the rest of the session, so
    // exactly one strum was ever caught and nothing said why.
    if (waitNeed >= 0) {
      waitNeed -= shift;
      waitOnset -= shift;
      if (waitOnset < 0) { waitNeed = -1; waitOnset = -1; busy = false; }
    }
  }
  ring.set(block, written);
  written += block.length;

  if (busy) return;
  if (pending) {
    // A reading is on screen waiting to be labelled. Skip past everything that arrives in the
    // meantime rather than queueing it, or pressing the button would set off a backlog of
    // strums recorded while you were deciding.
    scanned = written;
    lastOnset = written;
    return;
  }
  detect();
}

/**
 * Walk any whole RMS blocks that have arrived since the last pass.
 *
 * The scan cursor is the point. An earlier version looked for an 8 ms block inside the 128
 * sample block that had just arrived, which is 2.7 ms long, so the test could never be
 * satisfied and the detector never ran at all. Capture rate and analysis rate have nothing to
 * do with each other and are now kept apart.
 */
function detect() {
  const blockLen = Math.round((RMS_BLOCK_MS * ctx.sampleRate) / 1000);
  while (scanned + blockLen <= written) {
    const i = scanned;
    scanned += blockLen;

    let rms = 0;
    for (let k = 0; k < blockLen; k++) rms += ring[i + k] * ring[i + k];
    rms = Math.sqrt(rms / blockLen);

    // A strum is a RISE, not a loudness. An absolute gate alone fires on a chord that is still
    // ringing from the last one, and then the window opens in the middle of six strings that
    // are all already sounding, which reads as a perfectly simultaneous strum every time. So
    // the level has to beat both a floor and what the last tenth of a second has been doing.
    // The decision is made against what the level WAS, then the average is moved on, so a
    // strum cannot raise the bar it is being judged against. PRE_MS already opens the window
    // before this block, which covers the few ms between the true attack and this test.
    level = rms;
    threshold = Math.max(ABS_FLOOR, recent * RISE_RATIO);
    const rising = rms > recent * RISE_RATIO && rms > ABS_FLOOR;
    recent = recent * (1 - RECENT_MIX) + rms * RECENT_MIX;
    if (!rising) continue;
    if (((i - lastOnset) / ctx.sampleRate) * 1000 < REFRACTORY_MS) continue;

    lastOnset = i;
    busy = true;
    // The strum has to finish ringing before it can be measured, and the samples arrive from
    // the audio thread, so this waits for them rather than for a timer alone.
    waitOnset = i;
    waitNeed = i + Math.round((POST_MS * ctx.sampleRate) / 1000);
    waitFor(ctx.sampleRate);
    return;
  }
}

function waitFor(rate) {
  const tick = () => {
    if (!ctx) { busy = false; waitNeed = -1; return; }
    if (waitNeed < 0) { busy = false; return; }   // compaction dropped it
    if (written >= waitNeed) {
      const onset = waitOnset;
      waitNeed = -1;
      waitOnset = -1;
      try { measure(onset, rate); } finally { busy = false; }
      return;
    }
    setTimeout(tick, 20);
  };
  setTimeout(tick, 20);
}

function measure(onsetIndex, sampleRate) {
  const strings = currentStrings();
  const measured = relative(arrivals(ring, onsetIndex, strings, sampleRate));
  const heard = measured.filter((m) => m.at !== null);
  if (heard.length < 3) {
    $('live-hint').textContent = 'Only a couple of strings came through. Strum again, a little louder.';
    return;
  }
  measured.forEach((m) => {
    if (m.at === null) return;
    m.corrected = bias && bias.has(m.index) ? m.rel - bias.get(m.index) : null;
  });

  const raw = slope(measured.map((m) => ({ ...m, at: m.rel ?? null })));
  const fixed = bias ? slope(measured.map((m) => ({ ...m, at: m.corrected }))) : null;
  pending = {
    chord: describeChord(),
    at: new Date().toISOString(),
    slope: raw,
    slopeCorrected: fixed,
    rank: rankCorrelation(measured.map((m) => ({ ...m, at: m.rel ?? null }))),
    strings: measured.filter((m) => m.at !== null).map((m) => ({
      string: m.name,
      index: m.index,
      ms: Number(m.rel.toFixed(2)),
      correctedMs: m.corrected === null || m.corrected === undefined ? null : Number(m.corrected.toFixed(2)),
    })),
  };
  renderPending(measured, raw, fixed);
}

function renderPending(measured, raw, fixed) {
  const cells = measured.filter((m) => m.at !== null)
    .map((m) => `<td>${m.name}<span>${(m.corrected ?? m.rel).toFixed(1)}</span></td>`).join('');
  $('pending').innerHTML = `
    <table class="grid"><tr class="lbl"><th>ms</th>${cells}</tr></table>
    <p class="sub">Slope ${raw === null ? 'n/a' : raw.toFixed(2)} ms per string${
      fixed === null ? ', uncorrected' : `, ${fixed.toFixed(2)} corrected`}.</p>
    <p class="sub">What did you actually play? The reading is deliberately not interpreted for
      you here, so that it cannot sway the label.</p>`;
  $('pending-box').hidden = false;
}

function label(which) {
  if (!pending) return;
  collected.push({ ...pending, label: which });
  pending = null;
  $('pending-box').hidden = true;
  $('live-hint').textContent = `Filed. ${collected.length} strum${collected.length === 1 ? '' : 's'} so far. Strum again.`;
  renderScatter();
}

// ---------------------------------------------------------------------------
// The answer
// ---------------------------------------------------------------------------

function renderScatter() {
  const box = $('scatter');
  const value = (c) => (c.slopeCorrected === null ? c.slope : c.slopeCorrected);
  const pts = collected.filter((c) => value(c) !== null);
  if (!pts.length) { box.hidden = true; return; }

  const span = Math.max(4, ...pts.map((p) => Math.abs(value(p)))) * 1.15;
  const W = 640, H = 150;
  const x = (v) => W / 2 + (v / span) * (W / 2 - 24);

  const dots = pts.map((p) => {
    const down = p.label === 'down';
    return `<circle cx="${x(value(p)).toFixed(1)}" cy="${down ? 52 : 98}" r="6"
      fill="${down ? '#5BC8AF' : '#C88ADA'}" fill-opacity="0.7" />`;
  }).join('');

  const downs = pts.filter((p) => p.label === 'down').map(value);
  const ups = pts.filter((p) => p.label === 'up').map(value);
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const md = mean(downs);
  const mu = mean(ups);

  let verdict = `<p class="sub">${downs.length} down, ${ups.length} up. Five of each before this
    says anything, twenty of each before it says it with a straight face.</p>`;

  if (downs.length >= 5 && ups.length >= 5) {
    const sd = (a, m) => Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
    const pooled = Math.sqrt((sd(downs, md) ** 2 + sd(ups, mu) ** 2) / 2);
    const d = pooled > 0 ? Math.abs(md - mu) / pooled : 0;
    const cut = (md + mu) / 2;
    const correct = pts.filter((p) => (value(p) > cut) === (p.label === 'down')).length;
    const pct = Math.round((correct / pts.length) * 100);
    verdict = d >= 1.5
      ? `<p class="ok">The two labels separate. Downstrokes average ${md.toFixed(2)} ms per string,
         upstrokes ${mu.toFixed(2)}, which is ${d.toFixed(1)} pooled standard deviations apart, and a
         single threshold at ${cut.toFixed(2)} labels ${pct}% of these ${pts.length} correctly.
         A plain rule works. No training data and no model needed.</p>`
      : `<p class="warn">The two labels overlap. Downstrokes average ${md.toFixed(2)} ms per string,
         upstrokes ${mu.toFixed(2)}, only ${d.toFixed(1)} pooled standard deviations apart, and the
         best threshold gets ${pct}% of these ${pts.length} against 50% for a coin toss. On this
         evidence the direction is not readable from onset order, and collecting training data
         for the same feature would not rescue it.</p>`;
  }

  box.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="plot" role="img"
         aria-label="Slope per strum, downstrokes on the upper row, upstrokes on the lower">
      <line x1="${W / 2}" y1="20" x2="${W / 2}" y2="130" stroke="#3A3A44" stroke-width="1" />
      <text x="${W / 2}" y="144" fill="#8A8A95" font-size="11" text-anchor="middle">0</text>
      <text x="24" y="144" fill="#8A8A95" font-size="11">&#8592; high string first</text>
      <text x="${W - 24}" y="144" fill="#8A8A95" font-size="11" text-anchor="end">low string first &#8594;</text>
      <text x="16" y="56" fill="#5BC8AF" font-size="12">down ${downs.length}</text>
      <text x="16" y="102" fill="#C88ADA" font-size="12">up ${ups.length}</text>
      ${dots}
    </svg>${verdict}`;
  box.hidden = false;
}

function exportJson() {
  const payload = {
    recordedAt: new Date().toISOString(),
    sampleRate: ctx ? ctx.sampleRate : null,
    userAgent: navigator.userAgent,
    settings: { windowMs: WINDOW_MS, stepMs: STEP_MS, onsetFrac: ONSET_FRAC, preMs: PRE_MS, postMs: POST_MS },
    bias: bias ? [...bias].map(([index, ms]) => ({ index, ms: Number(ms.toFixed(2)) })) : null,
    neutral,
    strums: collected,
  };
  const text = JSON.stringify(payload, null, 2);
  const fallback = () => {
    // Clipboard needs a secure context, and this page gets opened over plain http on a phone
    // often enough that failing silently would throw away a whole session's data.
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = 'strums.json';
    a.click();
    $('export-hint').textContent = 'Clipboard refused, downloaded as strums.json instead.';
  };
  if (!navigator.clipboard) { fallback(); return; }
  navigator.clipboard.writeText(text).then(
    () => { $('export-hint').textContent = `Copied ${collected.length} strums to the clipboard.`; },
    fallback,
  );
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

function fillChords() {
  const root = $('chord-root');
  const open = document.createElement('option');
  open.value = 'open';
  open.textContent = 'Open strings (no chord)';
  root.appendChild(open);
  NOTES.forEach((n, i) => {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = n;
    root.appendChild(o);
  });
  root.value = 'open';

  CHORD_TYPES.forEach((t) => {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.suffix || 'major';
    $('chord-type').appendChild(o);
  });
}

function paintChord() {
  $('chord-type').disabled = $('chord-root').value === 'open';
  const strings = currentStrings();
  $('chord-strings').textContent = `${describeChord()}: ${strings
    .map((s) => `${s.name}${s.midi !== STANDARD[s.index] ? `+${s.midi - STANDARD[s.index]}` : ''} ${s.freq.toFixed(1)} Hz`)
    .join(', ')}`;
  // The chord changes which frequencies are tracked, so an old calibration no longer applies.
  bias = null;
  neutral = null;
  $('test-out').hidden = true;
  if ($('listen').dataset.on === 'true') {
    $('live-hint').textContent = `Strum ${describeChord()} once, then say what you played.`;
  }
}

fillChords();
paintChord();
$('chord-root').addEventListener('change', paintChord);
$('chord-type').addEventListener('change', paintChord);
$('test-spread').addEventListener('input', () => { $('test-spread-val').textContent = `${$('test-spread').value} ms`; });
$('test-noise').addEventListener('input', () => { $('test-noise-val').textContent = $('test-noise').value; });
$('self-test').addEventListener('click', runSelfTest);
$('listen').addEventListener('click', () => (stream ? stop() : start()));
$('say-down').addEventListener('click', () => label('down'));
$('say-up').addEventListener('click', () => label('up'));
$('say-skip').addEventListener('click', () => {
  pending = null;
  $('pending-box').hidden = true;
  $('live-hint').textContent = 'Thrown away. Strum again.';
});
$('export').addEventListener('click', exportJson);
