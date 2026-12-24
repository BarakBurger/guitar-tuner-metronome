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
//
// This is ARMED, not free running, and that is the whole design.
//
// The first version listened continuously and tried to spot a strum against a rolling average
// of the recent level. On a guitar that is still ringing, that fails in the worst possible
// way: the average climbs to track the ringing, every new strum has to beat 2.5x a baseline
// that the last strum raised, and after one or two it simply goes deaf with nothing on screen
// to say so. It "worked for a second and stopped". Worse, while a reading sat on screen
// waiting to be labelled the average was not being updated at all, so the moment you pressed a
// button it fired instantly on the decaying tail and filed a reading of a chord nobody played.
//
// So: you press Down or Up, it takes a fresh baseline from the room RIGHT NOW (ringing guitar
// included), waits for one rise above THAT, captures it, files it under the label you already
// chose, and disarms. One strum per press. Nothing to interpret, nothing to label afterwards,
// and no state that can rot between strums.

// 1.6 was measured, not guessed. A sweep (scratchpad gate2.mjs) built a scene of one chord
// still ringing and a second strum landing 0.25 to 2.0 s later, and asked each threshold two
// questions: does it catch the new strum, and does it fire when there is no new strum. 2.2
// MISSED the strum played 0.4 s after the last one, which is ordinary strumming speed and
// exactly the deafness this rewrite exists to kill. Below 1.6, adding a block-to-block jump
// test, every variant fired EARLY on the tail of the previous chord. 1.6 alone caught all six
// gaps with no early fires and no false fires on a ringing chord or a noisy room.
const RISE_RATIO = 1.6;    // how far above the baseline just measured counts as an attack
const ABS_FLOOR = 0.012;   // and never fire on near silence, however steep the rise
// The same sweep put the worst detection 29 ms after the true attack, and the analysis window
// only reaches PRE_MS (30 ms) back, so the attack would sit 1 ms inside the window. Backing the
// measurement off a further 20 ms costs nothing, because every arrival is reported relative to
// the earliest string and a constant shift cancels.
const BACKOFF_MS = 20;
const BASELINE_MS = 250;   // how long to watch the room before arming
const GIVE_UP_MS = 7000;   // then stop listening and say so
const KEEP_SEC = 3;

let ctx = null;
let stream = null;
let node = null;
let ring = null;
let written = 0;

let phase = 'off';    // off | idle | baseline | armed | capturing
let armLabel = null;  // 'down' or 'up', chosen before playing
let baseAcc = 0;      // sum of squares while measuring the baseline
let baseN = 0;
let baseline = 0;
let shifted = 0;      // total samples the buffer has slid, so live indices can follow it
let gate = 0;         // level a block must beat, for the meter
let level = 0;
let meterRaf = null;
const collected = [];

function setStatus(main, sub, tone) {
  $('status-main').textContent = main;
  $('status-sub').textContent = sub || '';
  $('status').dataset.tone = tone || 'idle';
}

function setTakesEnabled(on) {
  $('take-down').disabled = !on;
  $('take-up').disabled = !on;
}

async function openMic() {
  $('mic-error').hidden = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (err) {
    $('mic-error').hidden = false;
    $('mic-error').textContent = err && err.name === 'NotAllowedError'
      ? 'The microphone was blocked. Allow it for this site in the address bar, then press the button again.'
      : 'No microphone available on this device.';
    return false;
  }

  const Ctor = window.AudioContext || window.webkitAudioContext;
  ctx = new Ctor();
  await ctx.audioWorklet.addModule('capture-worklet.js');
  ring = new Float32Array(Math.round(ctx.sampleRate * KEEP_SEC));
  written = 0;

  node = new AudioWorkletNode(ctx, 'capture');
  node.port.onmessage = (e) => ingest(e.data);
  ctx.createMediaStreamSource(stream).connect(node);
  const sink = ctx.createGain();
  sink.gain.value = 0;
  node.connect(sink).connect(ctx.destination);

  // Resumed last and not awaited: a context only resumes off a real user gesture, and if that
  // promise never settles, awaiting it strands this function with the microphone already open.
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  $('meter-wrap').hidden = false;
  paintMeter();
  return true;
}

function paintMeter() {
  const pct = (v) => Math.min(100, Math.round((v / 0.25) * 100));
  $('meter-fill').style.width = `${pct(level)}%`;
  $('meter-mark').style.left = `${pct(gate)}%`;
  meterRaf = requestAnimationFrame(paintMeter);
}

/** Press Down or Up: take a fresh baseline, then listen for exactly one strum. */
async function arm(which) {
  if (phase === 'baseline' || phase === 'armed' || phase === 'capturing') {
    disarm('Cancelled.', '', 'idle');
    return;
  }
  if (!ctx && !(await openMic())) return;

  armLabel = which;
  phase = 'baseline';
  baseAcc = 0;
  baseN = 0;
  $(`take-${which}`).dataset.armed = 'true';
  setStatus('Hold still...', 'Listening to the room for a moment.', 'listening');
  armTimer = setTimeout(giveUp, BASELINE_MS + GIVE_UP_MS);
}

let armTimer = null;

function disarm(main, sub, tone) {
  phase = ctx ? 'idle' : 'off';
  armLabel = null;
  gate = 0;
  if (armTimer) { clearTimeout(armTimer); armTimer = null; }
  $('take-down').dataset.armed = 'false';
  $('take-up').dataset.armed = 'false';
  if (main) setStatus(main, sub, tone);
}

function giveUp() {
  const which = armLabel;
  disarm('Did not hear a strum.', `Press ${which === 'up' ? 'Up' : 'Down'} and play it again, a little louder.`, 'bad');
}

/**
 * Append a block, and advance whichever phase is running.
 *
 * The buffer is not circular: the analysis needs a contiguous 320 ms after the onset, and
 * unwrapping a circular buffer mid strum is a bug waiting to happen. It fills, then keeps the
 * most recent second and carries on. Every index that outlives a compaction moves with it.
 */
function ingest(block) {
  if (written + block.length > ring.length) {
    const keep = Math.round(ctx.sampleRate);
    const shift = written - keep;
    ring.copyWithin(0, shift, written);
    written = keep;
    shifted += shift;
  }
  ring.set(block, written);
  const at = written;
  written += block.length;

  let sum = 0;
  for (let k = 0; k < block.length; k++) sum += block[k] * block[k];
  const rms = Math.sqrt(sum / block.length);
  level = rms;

  if (phase === 'baseline') {
    baseAcc += sum;
    baseN += block.length;
    if ((baseN / ctx.sampleRate) * 1000 >= BASELINE_MS) {
      baseline = Math.sqrt(baseAcc / baseN);
      gate = Math.max(ABS_FLOOR, baseline * RISE_RATIO);
      phase = 'armed';
      setStatus(
        armLabel === 'up' ? 'Play an UPSTROKE now' : 'Play a DOWNSTROKE now',
        'One strum. Press the button again to cancel.',
        'listening',
      );
    }
    return;
  }

  if (phase !== 'armed') return;
  if (rms <= gate) return;

  // Got one. Stop listening for more and wait for the ring to arrive before measuring.
  phase = 'capturing';
  if (armTimer) { clearTimeout(armTimer); armTimer = null; }
  setStatus('Got it, measuring...', '', 'listening');
  const onset = Math.max(0, at - Math.round((BACKOFF_MS * ctx.sampleRate) / 1000));
  const need = onset + Math.round((POST_MS * ctx.sampleRate) / 1000);
  waitThenMeasure(onset, need);
}

function waitThenMeasure(onset, need) {
  // Both indices point into a buffer that slides out from under them when it compacts. The
  // running total of how far it has slid is the only safe way to follow it: recomputing from
  // the ORIGINAL indices every tick is idempotent, where adjusting them in place double counts
  // on the next tick and silently measures the wrong part of the recording.
  const shiftAtStart = shifted;
  const tick = () => {
    if (!ctx || phase !== 'capturing') return;
    const d = shifted - shiftAtStart;
    const onsetIdx = onset - d;
    if (onsetIdx < 0) {
      disarm('Lost that one while measuring.', 'Press the button and play it again.', 'bad');
      return;
    }
    if (written >= need - d) { measure(onsetIdx); return; }
    setTimeout(tick, 20);
  };
  setTimeout(tick, 20);
}

function measure(onsetIndex) {
  const which = armLabel;
  const strings = currentStrings();
  const measured = relative(arrivals(ring, onsetIndex, strings, ctx.sampleRate));
  const heard = measured.filter((m) => m.at !== null);

  if (heard.length < 3) {
    disarm('Only a couple of strings came through.',
      'Hold the phone closer to the guitar and play it again.', 'bad');
    renderLast(measured, null, null, null);
    return;
  }

  measured.forEach((m) => {
    if (m.at === null) return;
    m.corrected = bias && bias.has(m.index) ? m.rel - bias.get(m.index) : null;
  });

  const raw = slope(measured.map((m) => ({ ...m, at: m.rel ?? null })));
  const fixed = bias ? slope(measured.map((m) => ({ ...m, at: m.corrected }))) : null;

  collected.push({
    label: which,
    chord: describeChord(),
    at: new Date().toISOString(),
    slope: raw,
    slopeCorrected: fixed,
    rank: rankCorrelation(measured.map((m) => ({ ...m, at: m.rel ?? null }))),
    strings: heard.map((m) => ({
      string: m.name,
      index: m.index,
      ms: Number(m.rel.toFixed(2)),
      correctedMs: m.corrected === null || m.corrected === undefined ? null : Number(m.corrected.toFixed(2)),
    })),
  });

  renderLast(measured, raw, fixed, which);
  paintCounts();
  renderScatter();

  const d = collected.filter((c) => c.label === 'down').length;
  const u = collected.filter((c) => c.label === 'up').length;
  const left = Math.max(0, 10 - (which === 'down' ? d : u));
  disarm(
    `Filed as ${which}.`,
    left ? `${left} more ${which} to go. Press a button for the next one.` : `That is ten ${which}. Press a button for the next one.`,
    'good',
  );
}

function renderLast(measured, raw, fixed, which) {
  const cells = measured.filter((m) => m.at !== null)
    .map((m) => `<td>${m.name}<span>${(m.corrected ?? m.rel).toFixed(1)}</span></td>`).join('');
  $('last-reading').innerHTML = `
    <p class="sub" style="margin-top:0">${which ? `Filed as <b>${which}</b>. ` : 'Not filed. '}When each
      string arrived, in milliseconds:</p>
    <table class="grid"><tr class="lbl"><th>ms</th>${cells}</tr></table>
    <p class="sub">Slope ${raw === null ? 'n/a' : raw.toFixed(2)} ms per string${
      fixed === null ? ', uncorrected' : `, ${fixed.toFixed(2)} corrected`}.</p>`;
}

function paintCounts() {
  const d = collected.filter((c) => c.label === 'down').length;
  const u = collected.filter((c) => c.label === 'up').length;
  $('tally-down').textContent = String(d);
  $('tally-up').textContent = String(u);
  $('count-down').textContent = `${d} so far`;
  $('count-up').textContent = `${u} so far`;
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

function paintChord(changed) {
  $('chord-type').disabled = $('chord-root').value === 'open';
  const strings = currentStrings();
  $('chord-strings').textContent = `${describeChord()}: ${strings
    .map((s) => `${s.name}${s.midi !== STANDARD[s.index] ? `+${s.midi - STANDARD[s.index]}` : ''} ${s.freq.toFixed(1)} Hz`)
    .join(', ')}`;
  // The chord changes which frequencies are tracked, so an old calibration no longer applies
  // and step 2 has to be locked again until the check is re-run.
  bias = null;
  neutral = null;
  $('test-out').hidden = true;
  $('card-test').classList.remove('done');
  disarm(changed ? 'Chord changed. Run the check in step 1 again.' : 'Run the check above first.',
    '', 'idle');
  setTakesEnabled(false);
}

fillChords();
paintChord();

$('chord-root').addEventListener('change', () => paintChord(true));
$('chord-type').addEventListener('change', () => paintChord(true));
$('test-spread').addEventListener('input', () => { $('test-spread-val').textContent = `${$('test-spread').value} ms`; });
$('test-noise').addEventListener('input', () => { $('test-noise-val').textContent = $('test-noise').value; });

$('self-test').addEventListener('click', () => {
  runSelfTest();
  // Step 2 stays locked until the check has run, because an uncorrected reading carries the
  // window artifact and would quietly read as a downstroke whatever you played.
  $('card-test').classList.add('done');
  setTakesEnabled(true);
  if (phase === 'off' || phase === 'idle') {
    setStatus('Ready. Press Down or Up, then play it.', 'The microphone opens on your first press.', 'idle');
  }
});

$('take-down').addEventListener('click', () => arm('down'));
$('take-up').addEventListener('click', () => arm('up'));

$('undo').addEventListener('click', () => {
  if (!collected.length) return;
  const gone = collected.pop();
  paintCounts();
  renderScatter();
  $('last-reading').innerHTML = '<p class="sub">Nothing captured yet.</p>';
  setStatus(`Removed that ${gone.label}.`, 'Press a button for the next one.', 'idle');
});

$('export').addEventListener('click', exportJson);
