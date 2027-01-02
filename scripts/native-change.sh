#!/usr/bin/env bash
# Does this branch change the iPhone app's native code? Such a change needs a
# new build, so its PR goes into next-build, not main. CI's Native code job runs
# this on every PR into main. See "Queue a change that needs a build" in
# apps/mobile/README.md.
#   scripts/native-change.sh [base]   compare with base (default: origin/main)
# Exits 0 if the native code is the same, 1 if it differs, 2 if it can't tell.
# Uses the installed packages, so run `npm ci` first.
set -euo pipefail
cd "$(dirname "$0")/.."

base="$(git merge-base "${1:-origin/main}" HEAD)" || exit 2

# Everything the fingerprint is made from. Most PRs touch none of it.
if git diff --quiet "$base" -- apps/mobile packages package.json package-lock.json; then
  echo "Same native code: nothing the app is built from changed."
  exit 0
fi

tmp="$(mktemp -d)"
cleanup() {
  git worktree remove --force "$tmp/base" 2>/dev/null || true
  rm -rf "$tmp"
}
trap cleanup EXIT

fingerprint() { (cd "$1/apps/mobile" && npx --no-install @expo/fingerprint fingerprint:generate --platform ios) >"$2"; }

{
  git worktree add --quiet --detach "$tmp/base" "$base" &&
    (cd "$tmp/base" && npm ci --no-audit --no-fund --ignore-scripts >"$tmp/npm.log" 2>&1) &&
    fingerprint "$tmp/base" "$tmp/before.json" &&
    fingerprint . "$tmp/after.json"
} || {
  tail -20 "$tmp/npm.log" >&2 || true
  echo "Couldn't compute the native fingerprint." >&2
  exit 2
}

node - "$tmp/before.json" "$tmp/after.json" <<'JS'
const { readFileSync } = require("node:fs");
const [before, after] = process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, "utf8")));
// Simulator builds leave a git-ignored ios/ here, generated from the rest.
const hashes = ({ sources }) =>
  new Map(sources.map((s) => [s.filePath ?? s.id, s.hash]).filter(([name]) => name !== "ios"));
const [a, b] = [hashes(before), hashes(after)];
const changed = [...new Set([...a.keys(), ...b.keys()])].filter((name) => a.get(name) !== b.get(name));
if (changed.length === 0) {
  console.log("Same native code: this can go out as an app update.");
  process.exit(0);
}
console.log("This changes the app's native code, so it needs a new build:");
for (const name of changed) console.log(`  ${name}`);
console.log(`
Merge it into next-build instead of main, or app updates from main stop reaching
phones. See "Queue a change that needs a build" in apps/mobile/README.md.`);
process.exit(1);
JS
