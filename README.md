# Guitar Tuner & Metronome

A free guitar tuner, metronome, riff trainer, interval trainer and chord book. Everything runs
in the browser. No account, no uploads, no server, and the microphone never leaves the page.

**[Open it](https://barakburger.github.io/guitar-tuner-metronome/)**

---

## Who made this

The people behind **[CMeIn](https://cmein.com?utm_source=guitar-tuner&utm_medium=readme&utm_campaign=about)**.

CMeIn turns a handful of ordinary phone photos of you, selfies included, into realistic candid
photos of you out in the world, doing things. Not a studio headshot and not a smoothed face: the
same person, somewhere worth being. It is what we work on most days, and this app is what came
out of a quieter week.

How it works, briefly:

- Two photos are enough to start, at different angles, rather than a batch of twenty. They are
  matched against five key poses before you generate, so you are told what is missing before you
  spend anything rather than after.
- Selfies work, and they are what most people have. One or two photos somebody else took sharpen
  the likeness, because a phone at arm's length uses a wide lens up close, but they are not
  required.
- Nothing is beautified or slimmed. If a photo does not look like you, you get the credits back.
- Over 4,500 scenes, chosen one at a time, rather than a pack of variations on three setups.
- Your uploads are used to make your photos and nothing else. Never displayed, never sold, never
  used to train models, and you can delete them, and your account, whenever you want.

---

## Languages

Sixteen, the same set Sunshine ships: English, Arabic, German, Spanish, French, Hebrew, Hindi,
Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Turkish, Ukrainian and Simplified
Chinese. Arabic and Hebrew get a mirrored layout, with four things held left to right on
purpose: tablature reads low string to high in every language, the tuner meter runs flat to
sharp, the tab box is ASCII art, and a frequency is not a sentence.

The language comes from the browser and can be changed in the About box. Every catalogue is
174 keys in `docs/js/i18n.js`, each one falling back to English key by key, so a half finished
language degrades instead of breaking. `tools/add_language.py` refuses to write a catalogue
whose keys do not match English, because a missing key is invisible at runtime.

The riff titles and their descriptions stay in English: they are musical content rather than
interface, and mostly proper nouns.

## The tools

| Tool | What it does |
|---|---|
| **Tuner** | Live pitch detection from the microphone. Guitar standard, drop D, half and full step down, open G, open D, DADGAD, 4 and 5 string bass, ukulele, or chromatic. Reference A from 415 to 466 Hz. Includes a drone to tune against by ear. |
| **Metronome** | 30 to 300 BPM, 1 to 12 beats per bar, quarters, eighths, triplets or sixteenths, accented downbeat, tap tempo. |
| **Riff trainer** | Twenty two exercises: technical drills, three riffs written for this app, and classical pieces out of copyright. Tablature that plays back at a tempo with a count-in, an optional click and a playhead that walks across it. Paste your own tab too. |
| **Chord changes** | Type a progression, `Am F C G`, and it counts you through it at a tempo. The next shape is on screen the whole time with a beat countdown, because the change is the part that needs practising. The click and the strum can each be switched off. |
| **Interval trainer** | Two notes, name the distance. Five common intervals or all twelve, up, down or mixed. |
| **Chord book** | Search by name (`Cmaj7`, `F#m`, `Bb7`, `Asus4`) or pick a root and a type. Open and barre shapes, with the notes and playback. |

## About the tabs, and copyright

Tablature of a copyrighted song is a representation of a copyrighted composition. Music
publishers have taken that position since the
[OLGA takedown in 2006](https://en.wikipedia.org/wiki/On-line_Guitar_Archive), and the large tab
sites license their catalogues.

So none ships here. What does:

- **Technical exercises**, which are not compositions: a chromatic warm up, the first pentatonic
  box, a sixteenth note drill, string skipping, a blues bass line.
- **Nine riffs written for this app**, so there is nothing to license at all: an open E drone,
  a fingerpicked A minor roll, a groove in D, a full twelve bar blues in A, a palm muted chug,
  folk picking in G, a harmonic minor run, octave jumps and a walking bass. Take them.
- **Pieces whose copyright has expired**, at full length rather than as snippets, because a
  work in the public domain has no length limit: Beethoven's Ode to Joy (1824, both halves),
  the first section of Für Elise (1810) and the Moonlight Sonata's opening arpeggio (1801),
  Petzold's Minuet in G (1725), Bach's Prelude in C (1722), the Canon in D ground bass
  (c. 1680), Greensleeves (16th century) and *Ah vous dirai-je, maman* (1761, the whole tune).
  The works are public domain and the arrangements are ours, written out here rather than
  copied from an edition. Every pitch was checked by converting the tab back to note names.

For anything else there is a box to paste your own tab, which is parsed in your browser and
stays there.

To add a piece, append to the `RIFFS` array in `docs/js/riffs.js`. A note is
`n(string, fret, beats)` with string 0 as the low E.

## How it works

No framework, no build step, no dependencies in the page. Plain ES modules and the Web Audio API.

- **Pitch detection** is autocorrelation over a 2048 sample window, with the lag search bounded
  to 55 to 1400 Hz so it cannot lock onto the half or double period, parabolic interpolation
  around the peak for sub-sample resolution, and a median over the last five readings before the
  needle moves. Measured against synthesised strings with harmonics and noise it lands within
  2 cents from a 5 string bass B up to the 12th fret of the high E. The browser's echo
  cancellation, noise suppression and auto gain are all switched off, because they mangle a
  sustained string.
- **Timing** is scheduled ahead on the audio clock with a 25 ms lookahead and a 120 ms horizon,
  never from `setInterval` alone, which drifts.
- **State** is five `localStorage` keys at most, wrapped so the app works with storage off.

```
docs/                  the app, and what GitHub Pages serves
  index.html
  css/styles.css
  js/theory.js         note maths, tunings, intervals, chord shapes
  js/audio.js          one AudioContext, shared
  js/tuner.js          autocorrelation pitch detection
  js/metronome.js      lookahead scheduler
  js/riffs.js          tab rendering, playback, ASCII tab parser
  js/drone.js  js/ear.js  js/chords.js  js/app.js
android/               Capacitor shell, appId com.cmein.music
```

## Running it

```bash
npm run serve        # http://localhost:8099
```

Any static server works. There is nothing to build.

For the Android shell:

```bash
npm install
npx cap sync android
npx cap open android
```

## Licence

MIT, see [LICENSE](LICENSE). The code is yours to take. The CMeIn name and brand are not.
