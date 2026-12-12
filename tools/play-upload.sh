#!/bin/bash
# Uploads a signed app bundle to Google Play as a DRAFT release: nothing reaches a tester
# until the release is sent for review from Play Console, or this is run with --send.
#
# Modelled on the Sunshine script, same service account, same fastlane path.
#
#   tools/play-upload.sh                   internal testing, draft
#   tools/play-upload.sh --send            the same, rolled out to the testers
#   tools/play-upload.sh --track alpha     closed testing instead of internal
#   tools/play-upload.sh --promote alpha   no upload: puts the version already on internal
#                                          onto closed testing too
#   tools/play-upload.sh --images          uploads ONLY the store listing graphics (icon,
#                                          feature graphic, phone screenshots) from store/
#   tools/play-upload.sh --check           asks Play what is on the track, uploads nothing
#   tools/play-upload.sh --notes "text"    release notes, in the listing language
#
# BEFORE THIS WILL WORK (neither can be done from here, both are Play Console, Barak only):
#   1. The app must exist. The Play Developer API cannot create one: Play Console, All apps,
#      Create app, package com.cmein.music. Until then this prints "Package not found".
#   2. The service account in $KEY must be given access to it under Users and permissions,
#      with "Release to testing tracks" on. It currently sees Sunshine only.
set -e
REPO=$(cd "$(dirname "$0")/.." && pwd); cd "$REPO"
KEY="${PLAY_KEY:-$HOME/.config/gsc/service-account.json}"
PKG=com.cmein.music
# Listing language for release notes. Change this and the folder name below together if the
# app's default language ever changes from en-GB.
LANG_TAG=en-GB
TRACK=internal
VER=$(sed -n 's/.*versionName "\([^"]*\)".*/\1/p' android/app/build.gradle | head -1)
CODE=$(sed -n 's/.*versionCode \([0-9]*\).*/\1/p' android/app/build.gradle | head -1)
AAB="android/app/build/outputs/bundle/release/app-release.aab"
STATUS=draft; NOTES=""; CHECK=0; PROMOTE=""; TRACK_SET=0; IMAGES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --send) STATUS=completed ;;
    --check) CHECK=1 ;;
    --notes) NOTES="$2"; shift ;;
    --aab) AAB="$2"; shift ;;
    --track) TRACK="$2"; TRACK_SET=1; shift ;;
    --promote) PROMOTE="$2"; shift ;;
    --images) IMAGES=1 ;;
    *) echo "unknown option $1"; exit 2 ;;
  esac
  shift
done
export FASTLANE_SKIP_UPDATE_CHECK=1 FASTLANE_HIDE_CHANGELOG=1 FASTLANE_OPT_OUT_USAGE=1 CI=1
export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
[ -f "$KEY" ] || { echo "no key at $KEY"; exit 1; }
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT

if [ "$CHECK" = 1 ]; then
  (cd "$WORK" && fastlane run google_play_track_version_codes package_name:$PKG track:$TRACK json_key:"$KEY") | grep -E "Result|Found|rror"
  exit 0
fi

# --images uploads the store listing graphics and nothing else. It is separate from the bundle
# upload because it needs a permission the bundle upload does not: Manage store presence, on the
# app, in Play Console under Users and permissions. Without it every image uploads and then the
# commit fails with "The caller does not have permission", which reads like a bad key but is not.
if [ "$IMAGES" = 1 ]; then
  IMG="$WORK/metadata/$LANG_TAG/images"
  mkdir -p "$IMG/phoneScreenshots"
  # The listing text MUST travel with the images. Play's listings.update replaces the whole
  # listing resource, so an images-only request wipes the title, the short description and the
  # full description, silently and with a success message. That happened on 2026-12-12 and the
  # text had to be dug out of a transcript. store/listing/<lang>/ is the source of truth.
  if [ -d "store/listing/$LANG_TAG" ]; then
    cp store/listing/$LANG_TAG/*.txt "$WORK/metadata/$LANG_TAG/" 2>/dev/null
  else
    echo "no store/listing/$LANG_TAG: refusing to upload images without the listing text"; exit 1
  fi
  [ -f store/play-icon-512.png ] && cp store/play-icon-512.png "$IMG/icon.png"
  [ -f store/play-feature-graphic-1024x500.png ] && cp store/play-feature-graphic-1024x500.png "$IMG/featureGraphic.png"
  # Play wants 9:16 for phone screenshots, so these are the letterboxed set, not the raw grabs.
  i=1; for f in store/play-screenshots/*.png; do [ -e "$f" ] || break; cp "$f" "$IMG/$i.png" 2>/dev/null; cp "$f" "$IMG/phoneScreenshots/$i.png"; rm -f "$IMG/$i.png"; i=$((i+1)); done
  echo "uploading store graphics: $(ls "$IMG" | tr '\n' ' ')and $((i-1)) phone screenshots"
  (cd "$WORK" && fastlane supply --package_name $PKG --json_key "$KEY" --metadata_path "$WORK/metadata" \
    --track $TRACK --version_code $CODE \
    --skip_upload_apk true --skip_upload_aab true --skip_upload_metadata false \
    --skip_upload_changelogs true --skip_upload_images false --skip_upload_screenshots false)
  echo "PLAY_IMAGES_OK"
  exit 0
fi

if [ -n "$PROMOTE" ]; then
  [ "$TRACK_SET" = 1 ] || TRACK=internal
  echo "promoting $CODE from $TRACK to $PROMOTE as $STATUS"
  (cd "$WORK" && fastlane supply --package_name $PKG --track $TRACK --track_promote_to $PROMOTE \
    --track_promote_release_status $STATUS --version_code $CODE --json_key "$KEY" \
    --skip_upload_metadata true --skip_upload_images true --skip_upload_screenshots true \
    --skip_upload_changelogs true --skip_upload_apk true --skip_upload_aab true)
  echo "PLAY_OK $VER ($CODE) promoted from $TRACK to $PROMOTE, status $STATUS"
  exit 0
fi

[ -f "$AAB" ] || { echo "no bundle at $AAB: build a release bundle and sign it first"; exit 1; }
# An unsigned bundle is refused by Play only after the whole upload: say so now instead.
jarsigner -verify "$AAB" 2>/dev/null | grep -q "jar verified" || { echo "$AAB is not signed"; exit 1; }
ABS="$REPO/$AAB"; case "$AAB" in /*) ABS="$AAB" ;; esac
META="$WORK/metadata"
if [ -n "$NOTES" ]; then
  mkdir -p "$META/$LANG_TAG/changelogs"; printf '%s\n' "$NOTES" > "$META/$LANG_TAG/changelogs/$CODE.txt"
  CHANGELOG=false
else
  mkdir -p "$META"; CHANGELOG=true
fi
echo "uploading $AAB ($VER, code $CODE) to $TRACK as $STATUS"
(cd "$WORK" && fastlane supply --aab "$ABS" --package_name $PKG --track $TRACK \
  --release_status $STATUS --json_key "$KEY" --metadata_path "$META" \
  --skip_upload_metadata true --skip_upload_images true --skip_upload_screenshots true \
  --skip_upload_changelogs $CHANGELOG --skip_upload_apk true)
echo "PLAY_OK $VER ($CODE) on $TRACK, status $STATUS"
