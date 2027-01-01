#!/usr/bin/env bash
# Which local Supabase stack and app port this checkout uses. The main checkout
# (and CI) uses supabase/config.toml and port 3000. Each git worktree gets its
# own database and ports, so sessions can reset and edit data at the same time.
#   source scripts/stack-env.sh   export the settings (scripts that use the stack)
#   scripts/stack-env.sh          print them
# The Supabase CLI reads SUPABASE_* variables over config.toml. Values already
# set win, so `PORT=3100 npm run dev:local` still works.

# Other shells (macOS's zsh) don't set BASH_SOURCE, so a worktree would get the
# main checkout's database, and a `db:reset` after it would wipe that one.
if [ -z "${BASH_SOURCE:-}" ]; then
  echo "Source scripts/stack-env.sh from bash, or run it to see the settings." >&2
  return 1
fi

# Start of the project ids of this repo's worktrees. The checksum keeps another
# clone's `db:prune` away from them. The CLI cuts ids at 40 characters.
_stack_prefix() {
  echo "readers-choice-wt-$(printf %s "$1" | cksum | cut -c1-4)-"
}

_port_in_use() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

# Pick a number no other worktree has, and whose ports are free: a removed
# worktree can leave its app or stack running. Saves "<slot> <project id>" in
# the worktree's git dir, so removing the worktree frees the slot.
_claim_stack() {
  local git_dir="$1" common_dir="$2" lock="$2/stack-slot.lock" taken slot=1 tries=0
  # One claim at a time. Give up on a lock left by a killed script after 5s.
  until mkdir "$lock" 2>/dev/null || [[ $tries -ge 50 ]]; do
    tries=$((tries + 1))
    sleep 0.1
  done
  if [[ ! -s "$git_dir/stack-slot" ]]; then
    taken=" $(cat "$common_dir"/worktrees/*/stack-slot 2>/dev/null | cut -d' ' -f1 | tr '\n' ' ' || true) "
    while [[ "$taken" == *" $slot "* ]] || _port_in_use $((3000 + slot)) ||
      _port_in_use $((44001 + slot * 10)) || _port_in_use $((44002 + slot * 10)); do
      slot=$((slot + 1))
    done
    # The random part keeps a new worktree off an old one's leftover data.
    echo "$slot $(_stack_prefix "$common_dir")$slot-$RANDOM" >"$git_dir/stack-slot"
  fi
  rmdir "$lock" 2>/dev/null || true
}

_stack_env() {
  local root git_dir common_dir slot project
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"

  # Only a linked worktree has a git dir of its own beside the shared one.
  if git_dir="$(git -C "$root" rev-parse --path-format=absolute --git-dir 2>/dev/null)" &&
    common_dir="$(git -C "$root" rev-parse --path-format=absolute --git-common-dir)" &&
    [[ "$git_dir" != "$common_dir" ]]; then
    [[ -s "$git_dir/stack-slot" ]] || _claim_stack "$git_dir" "$common_dir"
    read -r slot project <"$git_dir/stack-slot"
    # Below 49152, where macOS starts handing out ports to other programs.
    export SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-$project}"
    export SUPABASE_DB_SHADOW_PORT="${SUPABASE_DB_SHADOW_PORT:-$((44000 + slot * 10))}"
    export SUPABASE_API_PORT="${SUPABASE_API_PORT:-$((44001 + slot * 10))}"
    export SUPABASE_DB_PORT="${SUPABASE_DB_PORT:-$((44002 + slot * 10))}"
    export SUPABASE_STUDIO_PORT="${SUPABASE_STUDIO_PORT:-$((44003 + slot * 10))}"
    export PORT="${PORT:-$((3000 + slot))}"
    export PUSH_PORT="${PUSH_PORT:-$((44004 + slot * 10))}"
  else
    export SUPABASE_PROJECT_ID="${SUPABASE_PROJECT_ID:-readers-choice}"
    export SUPABASE_DB_PORT="${SUPABASE_DB_PORT:-54322}"
    export PORT="${PORT:-3000}"
    export PUSH_PORT="${PUSH_PORT:-54330}" # scripts/fake-expo-push.mjs
  fi
}
_stack_env

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  echo "PORT=$PORT"
  env | grep -E '^SUPABASE_(PROJECT_ID|(API|DB|DB_SHADOW|STUDIO)_PORT)=' | sort
fi
