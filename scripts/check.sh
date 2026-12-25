#!/usr/bin/env bash
# The checks to pass before committing, all at once: lint, format, types,
# unused code, tests.
# Prints one line per check, plus the end of the log of any that fail, so an
# agent doesn't fill its context with passing output.
#   npm run check                 everything
#   npm run check -- lint test    only these
set -uo pipefail
cd "$(dirname "$0")/.." || exit 2

lines="${CHECK_LINES:-40}"
names=("$@")
[[ $# -gt 0 ]] || names=(lint format typecheck knip test)

command_for() {
  case "$1" in
    lint) echo lint ;;
    format) echo format:check ;;
    typecheck) echo typecheck ;;
    knip) echo knip ;;
    test) echo test:run ;;
    *) return 1 ;;
  esac
}

for name in "${names[@]}"; do
  if ! command_for "$name" >/dev/null; then
    echo "Unknown check '$name'. Choose from: lint format typecheck knip test" >&2
    exit 2
  fi
done

logs="$(mktemp -d "${TMPDIR:-/tmp}/check.XXXXXX")"
pids=()
# Each check gets its own process group, so stopping this script stops the
# compilers and test workers npm started, not only npm.
set -m
# `jobs -p` and not `pids`: a signal can arrive before a new pid is added there.
# shellcheck disable=SC2329 # the trap calls it
stop() {
  for pid in $(jobs -p); do kill -TERM -- "-$pid" 2>/dev/null; done
  exit 130
}
trap stop INT TERM
for name in "${names[@]}"; do
  NO_COLOR=1 npm run --silent "$(command_for "$name")" >"$logs/$name.log" 2>&1 &
  pids+=($!)
done

failed=0
for i in "${!names[@]}"; do
  name="${names[$i]}"
  if wait "${pids[$i]}"; then
    echo "ok    $name"
  else
    failed=1
    echo "FAIL  $name (last $lines lines; all of it: $logs/$name.log)"
    tail -n "$lines" "$logs/$name.log" | sed 's/^/      /'
  fi
done

[[ $failed -eq 1 ]] || rm -rf "$logs"
exit "$failed"
