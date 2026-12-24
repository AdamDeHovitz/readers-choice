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

worktrees="$(git rev-parse --path-format=absolute --git-common-dir)/worktrees"
docker ps -a --format '{{.Names}}' | sed -n 's/^supabase_db_\(readers-choice-wt-.*\)$/\1/p' |
  while read -r project; do
    if [[ -d "$worktrees/${project#readers-choice-wt-}" ]]; then
      echo "keep    $project"
    else
      npx supabase stop --project-id "$project" --no-backup </dev/null >/dev/null
      echo "deleted $project"
    fi
  done
