#!/usr/bin/env bash
# The Supabase CLI, pointed at this checkout's own local stack (stack-env.sh).
#   scripts/supabase.sh start | stop | status | db reset --local | ...
#   scripts/supabase.sh prune   delete the stacks of worktrees that are gone
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/stack-env.sh

if [[ "${1:-}" != "prune" ]]; then
  exec npx supabase "$@"
fi

common_dir="$(git rev-parse --path-format=absolute --git-common-dir)"
live=" $(cat "$common_dir"/worktrees/*/stack-slot 2>/dev/null | cut -d' ' -f2 | tr '\n' ' ' || true) "
# Volumes too: a stopped stack has no containers but keeps its data.
{ docker ps -a --format '{{.Names}}' && docker volume ls -q; } |
  sed -n "s/^supabase_db_\($(_stack_prefix "$common_dir").*\)\$/\1/p" | sort -u |
  while read -r project; do
    if [[ "$live" == *" $project "* ]]; then
      echo "keep    $project"
    else
      npx supabase stop --project-id "$project" --no-backup </dev/null >/dev/null
      echo "deleted $project"
    fi
  done
