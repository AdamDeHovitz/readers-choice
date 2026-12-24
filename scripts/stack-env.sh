#!/usr/bin/env bash
# Which local Supabase stack and app port this checkout uses. The main checkout
# (and CI) uses supabase/config.toml and port 3000. Each git worktree gets its
# own database and ports, so sessions can reset and edit data at the same time.
#   source scripts/stack-env.sh   export the settings (scripts that use the stack)
#   scripts/stack-env.sh          print them
# The Supabase CLI reads SUPABASE_* variables over config.toml. Values already
# set win, so `PORT=3100 npm run dev:local` still works.

_stack_env() {
  local root git_dir common_dir slot taken
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
  export PORT="${PORT:-}"

  # Only a linked worktree has a git dir of its own beside the shared one.
  if git_dir="$(git -C "$root" rev-parse --path-format=absolute --git-dir 2>/dev/null)" &&
    common_dir="$(git -C "$root" rev-parse --path-format=absolute --git-common-dir)" &&
    [[ "$git_dir" != "$common_dir" ]]; then
    # The slot lives in the worktree's git dir, so removing the worktree frees it.
    if [[ ! -s "$git_dir/stack-slot" ]]; then
      taken=" $(cat "$common_dir"/worktrees/*/stack-slot 2>/dev/null | tr '\n' ' ') "
      slot=1
      while [[ "$taken" == *" $slot "* ]]; do slot=$((slot + 1)); done
      echo "$slot" >"$git_dir/stack-slot"
    fi
    slot="$(<"$git_dir/stack-slot")"
    # Below 49152, where macOS starts handing out ports to other programs.
    export SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-readers-choice-wt-$(basename "$git_dir")}"
    export SUPABASE_DB_SHADOW_PORT="${SUPABASE_DB_SHADOW_PORT:-$((44000 + slot * 10))}"
    export SUPABASE_API_PORT="${SUPABASE_API_PORT:-$((44001 + slot * 10))}"
    export SUPABASE_DB_PORT="${SUPABASE_DB_PORT:-$((44002 + slot * 10))}"
    export SUPABASE_STUDIO_PORT="${SUPABASE_STUDIO_PORT:-$((44003 + slot * 10))}"
    PORT="${PORT:-$((3000 + slot))}"
  else
    export SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-readers-choice}"
    export SUPABASE_DB_PORT="${SUPABASE_DB_PORT:-54322}"
    PORT="${PORT:-3000}"
  fi
}
_stack_env

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  echo "PORT=$PORT"
  env | grep -E '^SUPABASE_(PROJECT_ID|(API|DB|DB_SHADOW|STUDIO)_PORT)=' | sort
fi
