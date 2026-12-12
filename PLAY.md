# Getting Guitar Tuner & Metronome onto Play

Checked on 12 December 2026.

**The app now exists.** Barak created it in Play Console: *Guitar Tuner & Metronome*,
`com.cmein.music`, app id 4974741773867156965, status Draft.
`tools/play-upload.sh --check` has moved on from `Package not found` to
`The caller does not have permission`, so the only thing between here and an upload is item 2.

**Default language is en-GB**, which is what the create form offered and nobody changed in time.
It can only be moved to en-US from inside the default store listing, under Manage translations,
and that listing does not exist yet. Deleting the draft and starting again was considered and
dropped: Play's delete dialog warns only that the app cannot be restored, says nothing about
whether the package name is released, and the public answers on that disagree. Not worth
gambling `com.cmein.music` on. Change it when the listing is made, or simply add en-US beside
en-GB, which is what you want for both markets anyway. `tools/play-upload.sh` reads the folder
from `LANG_TAG`, so change it there at the same time.

## What only Barak can do

1. ~~**Create the app.**~~ Done on 12 December 2026.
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

- App icon: **done**, `store/play-icon-512.png`, and the launcher icons are in the project.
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
