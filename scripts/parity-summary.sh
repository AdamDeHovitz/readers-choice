#!/usr/bin/env bash
# Counts the website features the mobile app is missing (apps/mobile/parity.json)
# and how that changed since another commit. In GitHub Actions it also writes the
# job summary and an annotation on the run.
# Usage: parity-summary.sh [base-commit]
set -euo pipefail
cd "$(dirname "$0")/.."

ledger=apps/mobile/parity.json
missing=$(jq '.missing | length' "$ledger")
web_only=$(jq '.webOnly | length' "$ledger")
line="The mobile app is missing $missing website features ($web_only more are web-only on purpose)"

if [[ -n "${1:-}" ]] && before=$(git show "$1:$ledger" 2>/dev/null | jq '.missing | length'); then
  change=$((missing - before))
  if ((change > 0)); then line+=", up $change"; fi
  if ((change < 0)); then line+=", down $((-change))"; fi
  if ((change == 0)); then line+=", no change"; fi
fi

echo "$line."
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  echo "::notice title=Mobile parity::$line."
  {
    echo "### Mobile parity"
    echo "$line."
    echo
    jq -r '.missing | to_entries | group_by(.value)[]
      | "- \(.[0].value): \(map("`" + .key + "`") | join(", "))"' "$ledger"
  } >>"$GITHUB_STEP_SUMMARY"
fi
