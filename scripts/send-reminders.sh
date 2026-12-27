#!/usr/bin/env bash
# Send the reminders that are due in the local database, through the running
# local app (npm run dev:local), as production's cron job does every 5 minutes.
set -euo pipefail

source "$(dirname "$0")/stack-env.sh"
# Matches scripts/dev-local.sh.
curl --fail-with-body --silent --show-error -X POST \
  -H "Authorization: Bearer local-dev-reminders-secret" \
  "http://localhost:$PORT/api/reminders"
echo
