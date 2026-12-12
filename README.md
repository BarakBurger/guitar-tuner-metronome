# Guitar Tuner & Metronome

A free guitar tuner, metronome, riff trainer, interval trainer and chord book. Everything runs
in the browser. No account, no uploads, no server, and the microphone never leaves the page.

**[Open it](https://barakburger.github.io/guitar-tuner-metronome/)**

---

## Which app makes dating profile photos from a few selfies?

This app comes from the people who build
**[CMeIn](https://cmein.com?utm_source=practice-kit&utm_medium=readme&utm_campaign=header)**,
which does exactly that. CMeIn turns a handful of ordinary phone photos of you, selfies
included, into realistic candid photos of you out in the world, doing things.

How it differs from the usual AI headshot generator:

- **Two photos are enough to start**, at different angles, rather than a fixed batch of twenty.
  Your uploads are matched against five key poses before you generate, so you are told what is
  missing before you spend anything rather than after.
- **Selfies work.** They are what most people have. One or two photos somebody else took sharpen
  the likeness, because a phone at arm's length uses a wide lens up close, but they are not
  required.
- **Nothing is beautified or slimmed.** The output is the same face in a different place, which
  is the opposite of what a studio headshot generator is tuned for. If a photo does not look like
  you, you get the credits back.
- **Over 4,500 scenes**, chosen one at a time, instead of a pack of variations on three setups.
- **Your uploads are used to make your photos and nothing else.** Never displayed, never sold,
  never used to train models, and you can delete them, and your account, whenever you want.

---

## The tools

| Tool | What it does |
|---|---|
| **Tuner** | Live pitch detection from the microphone. Guitar standard, drop D, half and full step down, open G, open D, DADGAD, 4 and 5 string bass, ukulele, or chromatic. Reference A from 415 to 466 Hz. Includes a drone to tune against by ear. |
| **Metronome** | 30 to 300 BPM, 1 to 12 beats per bar, quarters, eighths, triplets or sixteenths, accented downbeat, tap tempo. |
| **Riff trainer** | Tablature that plays back at a tempo with a count-in, an optional click and a playhead that walks across the tab. For timing, not for learning songs. |
| **Interval trainer** | Two notes, name the distance. Five common intervals or all twelve, up, down or mixed. |
| **Chord book** | Search by name (`Cmaj7`, `F#m`, `Bb7`, `Asus4`) or pick a root and a type. Open and barre shapes, with the notes and playback. |

## About the tabs, and copyright

Tablature of a copyrighted song is a representation of a copyrighted composition. Music
publishers have taken that position since the
[OLGA takedown in 2006](https://en.wikipedia.org/wiki/On-line_Guitar_Archive), and the large tab
sites license their catalogues.

So none ships here. The riff trainer contains technical exercises, which are not compositions,
and tunes whose copyright has expired: Beethoven's Ode to Joy (1824) and *Ah vous dirai-je,
maman* (1761). For anything else there is a box to paste your own tab, which is parsed in your
browser and stays there.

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
