#!/usr/bin/env bash
# Build the iPhone app from main and upload it to App Store Connect, but only
# once everything queued for the build is in it. See "Ship a build" in
# apps/mobile/README.md.
#   scripts/mobile-build.sh queue   what is waiting for the next build?
#   scripts/mobile-build.sh build   build and upload (uses 1 of 15 builds a month: ask first)
#
# Use this, not `eas build`, which builds whatever is checked out and says
# nothing about work still waiting in next-build.
set -euo pipefail
cd "$(dirname "$0")/.."

QUEUE=next-build

fail() {
  echo "$1" >&2
  exit 1
}
eas() { (cd apps/mobile && npx --yes eas-cli "$@"); }

# Prints what's queued, or nothing. Merging next-build into main deletes the
# branch, so while it exists it holds work that main lacks.
queued() {
  git fetch --quiet --prune origin
  if git rev-parse --verify --quiet "origin/$QUEUE" >/dev/null &&
    ! git merge-base --is-ancestor "origin/$QUEUE" origin/main; then
    echo "Merged into $QUEUE, not yet in main:"
    git log --no-merges --format='  %s' "origin/main..origin/$QUEUE"
  fi
  local open
  open="$(gh pr list --base "$QUEUE" --state open --json number,title --jq '.[] | "  #\(.number) \(.title)"')" ||
    fail "Couldn't list the open PRs into $QUEUE."
  if [[ -n "$open" ]]; then
    echo "Open PRs into $QUEUE:"
    echo "$open"
  fi
}

[[ $# -eq 1 ]] || fail "Usage: scripts/mobile-build.sh queue | build"
case "$1" in
  queue)
    waiting="$(queued)"
    echo "${waiting:-Nothing is waiting for the next build.}"
    ;;
  build)
    waiting="$(queued)"
    [[ -z "$waiting" ]] || fail "$waiting

This build would leave those out. Merge or close the open PRs, then merge $QUEUE
into main. See \"Ship a build\" in apps/mobile/README.md."
    [[ -z "$(git status --porcelain)" ]] || fail "Commit or remove your local changes first: a build ships the files on disk."
    [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] ||
      fail "Builds ship what's on main. Run: git switch main && git pull"
    npm ci --no-audit --no-fund
    eas build --platform ios --profile production
    eas submit --platform ios --profile production --latest
    ;;
  *) fail "Usage: scripts/mobile-build.sh queue | build" ;;
esac
