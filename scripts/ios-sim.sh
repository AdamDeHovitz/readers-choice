#!/usr/bin/env bash
# Run the real iOS app (a Release build, like TestFlight) in the Simulator.
#   scripts/ios-sim.sh build            compile the native app, then install and open it (minutes)
#   scripts/ios-sim.sh js               rebundle only the JavaScript into that build (under a minute)
#   scripts/ios-sim.sh shot out.png     screenshot the Simulator
#   scripts/ios-sim.sh test Flow.swift  tap through the app with an XCUITest
# The app talks to EXPO_PUBLIC_API_URL, by default the local site
# (npm run dev:local). SIM picks a simulator by UDID; the default is the booted
# one, else the first iPhone. See .agents/skills/ios-simulator/SKILL.md.
set -euo pipefail

# Paths are relative to where you ran the script, not the repo root.
absolute() { case "$1" in /* | "") echo "$1" ;; *) echo "$PWD/$1" ;; esac; }
FILE="$(absolute "${2:-}")"
SHOTS="$(absolute "${SHOTS:-}")"
cd "$(dirname "$0")/.."

ROOT="$PWD"
source scripts/stack-env.sh
BUNDLE_ID="com.dehovitz.readerschoiceapp"
BUILD="$ROOT/apps/mobile/dist/ios-sim" # git-ignored; prebuild wipes ios/
APP="$BUILD/Build/Products/Release-iphonesimulator/ReadersChoice.app"
export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-http://localhost:$PORT}"
# With the local site, notifications come from `npm run push:fake`, not Expo.
if [[ "$EXPO_PUBLIC_API_URL" == "http://localhost:$PORT" ]]; then
  export EXPO_PUBLIC_EXPO_PUSH_API="http://localhost:$PUSH_PORT/"
fi
export CI=1 LANG=en_US.UTF-8 # Expo doesn't prompt; CocoaPods needs UTF-8

fail() {
  echo "$1" >&2
  exit 1
}

# Run a noisy command, showing its output only if it fails.
quietly() {
  local log
  log="$(mktemp)"
  if ! "$@" >"$log" 2>&1; then
    grep -E "error:|Error:" "$log" | head -20 >&2 || true
    fail "Failed: $1 (full log: $log)"
  fi
  rm -f "$log"
}

find_simulator() {
  local udid='[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}'
  { xcrun simctl list devices booted && xcrun simctl list devices available; } |
    grep iPhone | grep -oE "$udid" | head -1
}

install_and_open() {
  xcrun simctl install "$SIM" "$APP"
  xcrun simctl launch "$SIM" "$BUNDLE_ID" >/dev/null
  echo "Running on simulator $SIM -> $EXPO_PUBLIC_API_URL"
  if [[ -z "${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:-}" ]]; then
    echo "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is unset, so there's no Google button."
  fi
}

xcrun --find simctl >/dev/null 2>&1 ||
  fail "Needs Xcode: install it, then sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
SIM="${SIM:-$(find_simulator || true)}"
[[ -n "$SIM" ]] || fail "No iPhone simulator. Run: xcodebuild -downloadPlatform iOS"
xcrun simctl bootstatus "$SIM" -b >/dev/null

case "${1:-}" in
  build)
    command -v pod >/dev/null || fail "Needs CocoaPods: brew install cocoapods"
    # prebuild rewrites package.json's scripts for a checked-in ios/ folder,
    # which this repo doesn't have. Put the file back, even if it fails.
    manifest="$(<apps/mobile/package.json)"
    restore() { echo "$manifest" >"$ROOT/apps/mobile/package.json"; }
    cd apps/mobile
    trap restore EXIT
    quietly npx expo prebuild --platform ios
    restore
    trap - EXIT
    quietly xcodebuild -workspace ios/ReadersChoice.xcworkspace -scheme ReadersChoice \
      -configuration Release -sdk iphonesimulator -destination "id=$SIM" \
      -derivedDataPath "$BUILD" ONLY_ACTIVE_ARCH=YES build
    install_and_open
    ;;
  js)
    [[ -d "$APP" ]] || fail "No native build yet. Run: scripts/ios-sim.sh build"
    cd apps/mobile
    # What the Xcode build runs, so images and fonts land where the app looks.
    quietly npx expo export:embed --platform ios --dev false --bytecode \
      --reset-cache --entry-file "$(node -p 'require.resolve("expo-router/entry")')" \
      --bundle-output "$APP/main.jsbundle" --assets-dest "$APP"
    quietly codesign --force --sign - "$APP"
    install_and_open
    ;;
  shot)
    [[ -n "$FILE" ]] || fail "Usage: scripts/ios-sim.sh shot out.png"
    xcrun simctl io "$SIM" screenshot "$FILE"
    ;;
  test)
    [[ -f "$FILE" ]] || fail "Usage: scripts/ios-sim.sh test Flow.swift"
    work="$BUILD/ui-test"
    mkdir -p "$work"
    cp "$FILE" "$work/Flow.swift"
    cp scripts/ios-ui-test/App.swift "$work/"
    # CocoaPods brings the gem that writes Xcode projects.
    gems="$(brew --prefix cocoapods)/libexec"
    ruby="$(brew --prefix ruby)/bin/ruby"
    GEM_PATH="$gems:$("$ruby" -e 'puts Gem.default_dir')" \
      "$ruby" scripts/ios-ui-test/project.rb "$work"
    # TEST_RUNNER_ variables reach the test without the prefix.
    export TEST_RUNNER_SHOTS="${SHOTS:-$work/shots}"
    mkdir -p "$TEST_RUNNER_SHOTS"
    quietly xcodebuild test -project "$work/UITest.xcodeproj" -scheme UITest \
      -destination "id=$SIM" -derivedDataPath "$work/build"
    echo "Passed. Screenshots: $TEST_RUNNER_SHOTS"
    ;;
  *)
    fail "Usage: scripts/ios-sim.sh build | js | shot out.png | test Flow.swift"
    ;;
esac
