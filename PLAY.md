# Getting Guitar Tuner & Metronome onto Play

Checked on 12 December 2026. `tools/play-upload.sh --check` currently answers
`Package not found: com.cmein.music`, which is the first item below and nothing else.

## What only Barak can do

1. **Create the app.** Play Console, All apps, Create app. Name *Guitar Tuner & Metronome*, package
   `com.cmein.music`, app not game, free. The Play Developer API cannot create an app, so
   there is no way around this one.
2. **Let the robot in.** Users and permissions, the account
   `search-console-reader@project-3511780a-59a5-44bb-986.iam.gserviceaccount.com`, add
   `com.cmein.music`, permission *Release to testing tracks*. It can see Sunshine only today.
   Note that the Sunshine cloud project forbids new key files
   (`iam.disableServiceAccountKeyCreation`), so reuse this account rather than making one.
3. **Decide the signing key.** Play App Signing holds the real key; what we need is an upload
   key. Either let Play generate one, or make a keystore here. Nobody should create a signing
   key for someone else's account without being asked, so this is a decision, not a step.

## App content, all required before any track, internal included

Play will not let a release out of draft until these are answered in Play Console:

- **Privacy policy URL**: `https://barakburger.github.io/guitar-tuner-metronome/privacy.html`
- **Data safety**: no data collected, no data shared. The microphone is processed in the app and
  never recorded or transmitted, which is a declarable case.
- **Content rating** questionnaire: everyone, no objectionable content.
- **Target audience**: 13 and over, not designed for children.
- **Ads**: none. **In-app purchases**: none. **Government app**: no. **Financial features**: none.
- **Permissions**: `RECORD_AUDIO`, declared in `android/app/src/main/AndroidManifest.xml` and
  explained by the tuner. It is not one of the sensitive permissions that need a form.

## Store listing assets still to make

- App icon, 512 by 512 PNG.
- Feature graphic, 1024 by 500.
- At least two phone screenshots. The tuner, the metronome and the riff trainer are the three
  worth showing.
- Short description, 80 characters. Full description, up to 4000.
- **No promotional words in the title.** Play's store listing rules ban "free", "best", "#1" and
  the like in the app title, so the word free lives on the web page and in the description, not
  in the title. The title is *Guitar Tuner & Metronome*, 24 of the 30 characters allowed, chosen
  because nobody searches for a brand they have never heard of.
- **Short description** (80): Tuner, metronome, chords and riff timing. No ads, no account, works offline.

## Then

```bash
tools/play-upload.sh --check                      # confirms the robot can see the app
tools/play-upload.sh --notes "First build."       # internal testing, as a draft
tools/play-upload.sh --promote alpha              # closed testing as well
```

Closed testing also needs a tester list (an email list or a Google Group) set on the track.
