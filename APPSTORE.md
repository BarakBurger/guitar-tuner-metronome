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


## If a tip jar ever comes up

Barak decided on 12 December 2026 to ship with no support ask at all, free end to end, and
gather users first. Recording what the rule actually is, read off Apple's own guidelines that
day, so nobody has to find it again:

- **3.2.2(iv)**: collecting funds inside the app for causes is not allowed unless you are an
  approved nonprofit. Such apps "must be free on the App Store and may only collect funds
  outside of the app, such as via Safari or SMS".
- **3.2.1(vii)**: a monetary gift may skip in-app purchase only when it goes from one individual
  to another and 100% of it reaches the receiver. A tip to the developer is neither.

So a tip to us has to be an In-App Purchase, which means StoreKit, the paid applications
agreement and the tax and banking forms in App Store Connect. A "support us" link pointing at a
payment page is the version that gets a build rejected. Google Play's position was not checked,
because Apple's is the binding one if the same build ships to both.
