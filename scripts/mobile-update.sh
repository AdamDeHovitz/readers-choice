#!/usr/bin/env bash
# Send app changes to iPhones that already have the app, without a build or
# Apple's review. See "Ship an update without a build" in apps/mobile/README.md.
#   scripts/mobile-update.sh check              can this checkout go out as an update, or does it need a build?
#   scripts/mobile-update.sh publish "message"  send main to everyone's phone
#
# Use this, not `eas update`. Both of these fail without an error there:
# - The native fingerprint depends on the production environment's variables.
#   With any missing, the update matches no build and reaches nobody. (The
#   JavaScript needs them too: without the Google client ID, no Google button.)
# - EXPO_PUBLIC_API_URL from your shell or a .env file is baked into the
#   update, so a localhost address would break the app for everyone.
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"

CHANNEL=production # the channel and environment in eas.json's production profile

fail() {
  echo "$1" >&2
  exit 1
}
usage() { fail "Usage: scripts/mobile-update.sh check | publish \"message\""; }
eas() { npx --yes eas-cli "$@"; }
# Evaluate JavaScript on the JSON from stdin, as `data`.
json() { node -e 'const data = JSON.parse(require("fs").readFileSync(0, "utf8")); console.log(eval(process.argv[1]))' "$1"; }

EXPO_PUBLIC_API_URL="$(json "data.build.$CHANNEL.env.EXPO_PUBLIC_API_URL" <eas.json)"
export EXPO_PUBLIC_API_URL

# Sets RUNTIME and BUILDS, and stops unless a finished build has the same native code.
find_builds() {
  RUNTIME="$(eas env:exec "$CHANNEL" "npx expo-updates runtimeversion:resolve --platform ios" --non-interactive |
    json data.runtimeVersion)"
  BUILDS="$(eas build:list --platform ios --channel "$CHANNEL" --status finished \
    --runtime-version "$RUNTIME" --limit 50 --json --non-interactive |
    json 'data.map((b) => b.appVersion + " (" + b.appBuildVersion + ")").join(", ")')"
  [[ -n "$BUILDS" ]] || fail "Needs a build: no finished $CHANNEL build has this native code (fingerprint $RUNTIME),
so an update would reach nobody. See \"Ship a build\" in apps/mobile/README.md. To see what differs from a build:
  cd apps/mobile && npx eas-cli fingerprint:compare --build-id <id from eas build:list> --environment $CHANNEL"
  echo "Can go out as an update, to app version (build): $BUILDS"
}

case "${1:-}" in
  check)
    [[ $# -eq 1 ]] || usage
    find_builds
    ;;
  publish)
    [[ $# -eq 2 && -n "$2" ]] || usage
    [[ -z "$(git status --porcelain)" ]] || fail "Commit or remove your local changes first: an update ships the files on disk."
    git fetch --quiet origin main
    [[ "$(git rev-parse HEAD)" == "$(git rev-parse FETCH_HEAD)" ]] ||
      fail "Updates ship what's on main. Run: git switch main && git pull"
    # The update bundles what's installed, which a pull doesn't change.
    (cd ../.. && npm ci --no-audit --no-fund)
    find_builds
    # Its own folder: exporting empties it, and dist/ holds the Simulator build.
    eas update --channel "$CHANNEL" --environment "$CHANNEL" --platform ios \
      --input-dir dist/update \
      --message "$2" --non-interactive
    echo "Published to app version (build): $BUILDS. Other versions don't get it."
    echo "Phones download it the next time the app opens, and show it the time after that."
    ;;
  *) usage ;;
esac
