#!/bin/bash
# Archives, signs and uploads the iOS app to App Store Connect, and refuses to do any of it
# with an SDK Apple is about to stop accepting.
#
#   tools/ios-release.sh              archive, export, upload the build
#   tools/ios-release.sh --check      print the SDK and the version numbers, build nothing
#   tools/ios-release.sh --allow-old-sdk   upload anyway, with the warning you will get back
#
# THE SDK GATE, which is the reason this file exists:
#
# Every upload from 1.5 to 1.7 came back with ITMS-90725, because this Mac builds with the
# iOS 26.5 SDK. It is a warning now and a hard rejection from April 2027. It is not a build
# setting, a deployment target or a Capacitor option: the SDK is whatever the installed Xcode
# ships, so the only fix is to build with a newer Xcode. This script therefore stops before it
# builds anything if the SDK is older than MIN_SDK, rather than letting another release go out
# and another mail come back.
#
# To clear it (both steps are Barak's, neither can be done from a script):
#   1. macOS must be 26.6 or later. Apple's own Xcode 27 release notes: "Xcode 27 requires a
#      Mac running macOS Tahoe 26.6 or later." `sw_vers` says where this Mac is. Tahoe 26.7.4
#      is enough; macOS 27 is not required.
#   2. Install Xcode 27 (Apple silicon only, which this Mac is).
#   3. Accept its licence: `sudo xcodebuild -license accept`. Until that is done the whole
#      toolchain refuses to run and reports no SDKs at all, /usr/bin/python3 included, which
#      is the python the App Store Connect calls in APPSTORE.md need. Then `xcodebuild
#      -showsdks` lists iOS 27 and this gate opens by itself.
#
# After the upload, App Store Connect still needs: a new version record, the build attached,
# the release notes, export compliance, and the submission. Those are App Store Connect API
# calls, not xcodebuild, and are listed in APPSTORE.md.
set -e
MIN_SDK=27

REPO=$(cd "$(dirname "$0")/.." && pwd); cd "$REPO"
KEY_ID=W44Q6TH4J2
ISSUER=36f34a24-6778-4897-bebe-707160b088da
KEY_FILE="$HOME/.appstoreconnect/private_keys/AuthKey_$KEY_ID.p8"
BUILD_DIR="${IOS_BUILD_DIR:-$REPO/build/ios}"

CHECK=0; ALLOW_OLD=0
while [ $# -gt 0 ]; do
  case "$1" in
    --check) CHECK=1 ;;
    --allow-old-sdk) ALLOW_OLD=1 ;;
    *) echo "unknown argument: $1"; exit 2 ;;
  esac
  shift
done

# `|| true` matters: with the licence unaccepted xcodebuild exits 69, and a bare assignment
# from a failing command substitution takes that status, so `set -e` would kill the script
# here before it could explain why.
SDKS=$(xcodebuild -showsdks 2>&1 || true)
SDK=$(printf '%s\n' "$SDKS" | sed -n 's/.*-sdk iphoneos\([0-9][0-9.]*\).*/\1/p' | sort -V | tail -1)
SDK_MAJOR=${SDK%%.*}
# A newly installed Xcode reports NO SDKs at all until its licence is accepted, and so does
# every other tool in the toolchain, /usr/bin/python3 included. That is a different problem
# from an SDK that is too old, and reporting it as "no SDK found" sends you hunting for a
# broken install instead of running one command.
LICENCE_PENDING=0
case "$SDKS" in *"not agreed to the Xcode"*) LICENCE_PENDING=1 ;; esac
VER=$(sed -n 's/.*MARKETING_VERSION = \([^;]*\);.*/\1/p' ios/App/App.xcodeproj/project.pbxproj | head -1)
CODE=$(sed -n 's/.*CURRENT_PROJECT_VERSION = \([^;]*\);.*/\1/p' ios/App/App.xcodeproj/project.pbxproj | head -1)

echo "Xcode    $(xcodebuild -version | head -1 | cut -d' ' -f2)"
if [ "$LICENCE_PENDING" = 1 ]; then
  echo "iOS SDK  unknown, Xcode licence not accepted yet (sudo xcodebuild -license accept)"
else
  echo "iOS SDK  ${SDK:-none found}"
fi
echo "macOS    $(sw_vers -productVersion)"
echo "version  $VER ($CODE)"
[ "$CHECK" = 1 ] && exit 0

if [ "$LICENCE_PENDING" = 1 ]; then
  echo >&2
  echo "STOP: Xcode is installed but its licence has not been accepted, so the whole toolchain" >&2
  echo "refuses to run, this build and /usr/bin/python3 with it." >&2
  echo "It needs a password, so it cannot be done from a script. Run:" >&2
  echo "  sudo xcodebuild -license accept" >&2
  echo "Then run this again and the SDK line will show the real version." >&2
  exit 1
fi
if [ -z "$SDK" ]; then
  echo "No iOS SDK found. Is Xcode installed and selected (xcode-select -p)?" >&2
  exit 1
fi
if [ "$SDK_MAJOR" -lt "$MIN_SDK" ] && [ "$ALLOW_OLD" = 1 ]; then
  echo "WARNING: building with the iOS $SDK SDK because --allow-old-sdk was passed." >&2
  echo "Expect ITMS-90725 back from App Store Connect." >&2
fi
if [ "$SDK_MAJOR" -lt "$MIN_SDK" ] && [ "$ALLOW_OLD" != 1 ]; then
  echo >&2
  echo "STOP: this Mac builds with the iOS $SDK SDK, and Apple wants $MIN_SDK or later." >&2
  echo "Uploading it returns ITMS-90725, and from April 2027 it is refused outright." >&2
  echo "Fix: macOS 26.6 or later, then Xcode 27. See the comment at the top of this file." >&2
  echo "To upload anyway, with the warning: tools/ios-release.sh --allow-old-sdk" >&2
  exit 1
fi

echo "==> web assets"
npx cap copy ios >/dev/null

rm -rf "$BUILD_DIR/App.xcarchive" "$BUILD_DIR/export"
mkdir -p "$BUILD_DIR"

echo "==> archive"
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' \
  -archivePath "$BUILD_DIR/App.xcarchive" archive

echo "==> export"
xcodebuild -exportArchive -archivePath "$BUILD_DIR/App.xcarchive" \
  -exportOptionsPlist tools/ExportOptions.plist -exportPath "$BUILD_DIR/export" \
  -allowProvisioningUpdates \
  -authenticationKeyPath "$KEY_FILE" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER"

echo "==> upload"
xcrun altool --upload-app -f "$BUILD_DIR/export/App.ipa" -t ios \
  --apiKey "$KEY_ID" --apiIssuer "$ISSUER"

echo "IOS_OK $VER ($CODE) uploaded. App Store Connect still needs the version record and the submission."
