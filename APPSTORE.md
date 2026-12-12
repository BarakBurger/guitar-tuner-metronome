# Getting Guitar Tuner & Metronome onto the App Store

Set up on 12 December 2026. The iOS project exists and builds; everything left is an Apple
account matter.

## What is already done

- `npx cap add ios`, so `ios/` holds an Xcode project whose web root is the same `docs/` folder
  the site and the Android build use. One codebase, three targets.
- Bundle identifier `com.cmein.music`, matching Android.
- Display name *Guitar Tuner & Metronome*.
- `NSMicrophoneUsageDescription` written into `ios/App/App/Info.plist`. Apple rejects a build
  that asks for the microphone without one, and a vague string gets rejected too, so it says
  what the tuner does with the audio and that nothing is recorded.
- Xcode 26.6 and CocoaPods are on this Mac, and two App Store Connect API keys sit in
  `~/.appstoreconnect/private_keys/`, which means a bundle can be uploaded without anyone
  typing an Apple ID password.

## What needs Barak

1. **An app record in App Store Connect** for `com.cmein.music`: name, primary language,
   category (Music), price Free. The bundle ID has to be registered on the developer account
   first. As with Play, this cannot be done from a script.
2. **Signing.** A distribution certificate and an App Store provisioning profile, or Xcode's
   automatic signing with the team selected once.
3. **Which API key to use.** There are two on disk and I have not opened either. Uploading needs
   its key ID and the issuer ID from App Store Connect.

## The real risk, worth knowing before the work goes in

App Review guideline **4.2 Minimum Functionality** is where web-wrapped apps die. Apple rejects
apps that are a website in a shell. This one has a reasonable case: it works with no network at
all, the audio and the pitch detection are real signal processing rather than a page, and the
microphone is a device capability. But it is five tools in a WebView, the web version is free and
public, and a reviewer may still call it a repackaged site.

Worth doing before submitting, in rough order of how much they help:

- Lead the listing with what it does offline, not with "also available on the web".
- Screenshots of the tuner mid-reading and the riff player mid-bar, not of a static page.
- Keep the Play version and this one at the same version, so the story is one app on two stores.

## Privacy

Apple's privacy questionnaire for this app is short: no data collected, no tracking, no
identifiers. The microphone is used and not recorded, which is a declarable combination.
Policy URL: https://barakburger.github.io/guitar-tuner-metronome/privacy.html
