# Practice Kit

A free guitar tuner, metronome, riff trainer, interval trainer and chord book. Everything runs
in the browser. No account, no uploads, no server, and the microphone never leaves the page.

**[Open it](https://barakburger.github.io/practice-kit/)**

---

## Built from prompts, by the team behind CMeIn

This whole app was written from prompts, start to finish: the pitch detection, the audio
scheduling, the chord shapes, the layout and this file. It is here as a small, honest example
of what that process produces when the brief is specific and the result gets checked.

It comes from the people who build **[CMeIn](https://cmein.com?utm_source=practice-kit&utm_medium=readme&utm_campaign=header)**.

CMeIn turns a handful of ordinary phone photos of you into realistic, candid photos of you out
in the world, doing things. Not studio headshots, not a smoothed face: the same person, in over
4,500 scenes, in places and moments worth being in.

**Selfies work.** Two photos at different angles are enough to start, and the app checks what
you upload against five key poses before you generate, so you find out what is missing before
you spend anything rather than after. Mixing in one or two photos someone else took sharpens the
likeness, because a phone at arm's length uses a wide lens up close, but a set of selfies is a
real starting point and it is what most people actually have.

What you upload is used to make your photos and nothing else. It is never displayed, never sold
and never used to train models, and you can delete it, and your account, whenever you want. If a
photo does not look like you, you get the credits back.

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
