# Reply to App Review, Guideline 2.1 Information Needed

Rejection received 12 December 2026 on app 6846354186, version 1.0 build 2, submission
2202c659-9c2d-45b2-873e-0078e494a8b0. Apple asked seven questions and a screen recording.
Nothing in the app was found broken: this is the standard information request, not a defect
report. The same text goes in the reply box and in App Review Information, Notes.

---

## 1. Screen recording

Attached. Recorded on an iPhone 17 Pro Max running the current iOS, starting from app launch.
It shows the tuner reading a played string, the metronome running, the riff trainer with an
exercise chosen and its tablature on screen, the interval trainer answering a question, and the
chord book. Note: the riff is not played in the recording, so the text says only what is there.

There is no account registration, no login and no account deletion flow in this app, because the
app has no accounts and no server. There is no user-generated content that any other person can
see, and there is no paid content or feature, so none of those flows appear in the recording.

## 2. Purpose and target audience

Guitar Tuner & Metronome Kit is a free practice toolkit for people learning or playing a stringed
instrument, mainly guitar and bass.

The problem it solves: a learner normally needs three or four separate apps open to practise, a
tuner, a metronome, a chord reference and something to play along with, and most of those are
ad supported or ask for a subscription. This app puts five tools in one place, free, with no ads,
no account and no network use at all.

The five tools are a chromatic tuner with an adjustable reference pitch and a steady reference
drone, a metronome with subdivisions and tap tempo, a practice riff player that scrolls guitar
tablature while sounding each note, an interval ear trainer, and a chord book that shows and
plays chord shapes.

Target audience: beginner to intermediate guitar and bass players, and music teachers who want
one tool on a student's phone rather than four.

## 3. Setting up and accessing the main features

No setup is required. There is no account, no login, no demo credentials and no sample files to
load. Every feature is available from the first launch, offline, and is reached from the five
tabs across the top of the screen.

- **Tuner.** Tap Listen and allow microphone access when iOS asks. Play one string at a time.
  The note name, the cents offset and the needle update live, and the verdict line says whether
  it is flat, sharp or in tune. The reference pitch is adjustable with the minus and plus buttons
  beside A4.
- **Metronome.** Tap Start. Tempo is set with the slider, the minus and plus buttons, or by
  tapping Tap tempo four times in time, and the tempo marking (Moderato, Allegro and so on)
  updates with it. Beats per bar and subdivision (quarter, eighth, triplet, sixteenth) are
  dropdowns.
- **Riffs.** Pick an exercise from the dropdown and tap Play. The tablature scrolls in time and
  each note sounds, with two switches for the metronome click and the notes themselves. The
  tempo control under it changes the speed. Lower on the same screen is a box where the user can
  paste their own plain text tablature and play that instead.
- **Ear.** Tap New interval, hear two notes, tap the interval you think it was. The app says
  whether it was right and keeps a running score. Range and direction are dropdowns.
- **Chords.** Type a chord name in the search box, or pick a root and a type from the two
  dropdowns. The fingering diagram and the notes in the chord appear, and Hear it plays it.

The About button at the top right states the same facts: no account, no tracking and no server.

## 4. External services, tools and platforms

**None.** The app makes no network requests of any kind. It runs fully with the device in
airplane mode, from the first launch, and nothing in it will behave differently if the network
is cut.

- No analytics, no crash reporting, no advertising SDK, no authentication service, no payment
  processor, no AI or machine learning service, and no data provider. No third party receives
  anything from this app, because the app sends nothing anywhere.
- The only third party code in the bundle is Capacitor 7 (Ionic), which hosts the app's own
  HTML, CSS and JavaScript in a WKWebView. No other pod or framework is linked.
- All sound is generated on the device with the Web Audio API. The tuner's pitch detection is our
  own autocorrelation code running over the microphone stream on the device. The audio is never
  recorded, never written to storage and never transmitted. The microphone is read only while
  Listen is on, and only in the Tuner.
- Everything the app needs ships inside the bundle: the sixteen interface languages, the chord
  shapes, the intervals and all the practice material. There is no server component and no
  content is downloaded at any point.
- The only thing kept between launches is a few settings (reference pitch, tempo, chosen
  language) in the WebView's own local storage on the device.

## 5. Regional differences

There are none. Every feature and all content is identical in every territory, and nothing in
the app depends on where the device is.

The interface is translated into sixteen languages (English, Arabic, German, Spanish, French,
Hebrew, Hindi, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Turkish, Ukrainian
and Chinese) and follows the device language, with a picker to change it by hand. Arabic and
Hebrew lay the interface out right to left. All sixteen are inside the bundle. Translation is the
only thing that varies between users, and it follows the device, not the region.

## 6. Regulated industry and third-party material

The app is not in a regulated industry.

On protected material, the practice content in the Riffs tool is in two groups and nothing else:

- **Written by us for this app:** twelve exercises and short pieces, each labelled "original" in
  the app's own picker. Examples: Chromatic warm up, A minor pentatonic box 1, Sixteenth note
  picking drill, String skipping arpeggio, Twelve bar blues in A, Walking bass in C.
- **Public domain classical pieces,** each labelled in the app with its composer and date, every
  composer dead far more than seventy years: Ode to Joy (Beethoven, 1824), Fur Elise (Beethoven,
  1810), Minuet in G (Petzold, 1725), Canon in D (Pachelbel, c. 1680), Prelude in C (Bach, 1722),
  Greensleeves (traditional, 16th century), Moonlight Sonata (Beethoven, 1801), Symphony No. 5
  (Beethoven, 1808), Toccata in D minor (Bach, c. 1704), Funeral March (Chopin, 1839), and Ah
  vous dirai-je, maman (1761).

None of these is a sound recording. Each is stored as our own note data and played as single
synthesised notes by the app at the moment of playback, so the app contains no third-party audio
recording and no third-party sheet music file either.

## 7. In-App Purchase

There is no In-App Purchase in this app, and none is configured in App Store Connect. Nothing is
for sale: no subscription, no paid tier, no unlockable feature, no tip jar and no advertising.
The app is free and every feature listed above works from the first launch.

---

## Two things a reviewer may reasonably wonder about

**The microphone.** Only the Tuner uses it, only while Listen is on. The purpose string on the
permission prompt says so. The audio is analysed on the device and is never recorded, stored or
sent anywhere.

**The "paste your own tab" box in Riffs.** This accepts plain text the user types on their own
device, turns it into notes and plays it. It is never uploaded, never stored on a server and is
not visible to any other person, so there is no user-to-user content in the app and therefore no
reporting or blocking mechanism. Closing the app discards it.

**Account deletion.** There is no account to delete, because the app has no accounts and no
server. Nothing identifies a user and nothing is collected, which is what the published App
Privacy answer says as well.
