#!/usr/bin/env bash
# Rebuild the demo club (/demo) in the local database, through the running
# local app (npm run dev:local), as the daily cron does in production.
# Run it after `npm run db:reset`, which leaves the demo club out.
set -euo pipefail

source "$(dirname "$0")/stack-env.sh"
# Matches scripts/dev-local.sh.
curl --fail-with-body --silent --show-error \
  -H "Authorization: Bearer local-dev-cron-secret" \
  "http://localhost:$PORT/api/demo-club"
echo
