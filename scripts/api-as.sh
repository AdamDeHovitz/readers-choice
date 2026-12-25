#!/usr/bin/env bash
# Call an operation on the local app as seed users, to show who can and who
# can't. Prints one line per user, ready to paste into a verification file.
#   scripts/api-as.sh alice,dave,anon themes.deck '{"bookClubId":"22222222-0000-4000-8000-000000000001"}'
#   alice  200  {"success":true,...}
#   dave   200  {"success":false,"error":"You must be a member of this book club",...}
#   anon   401  {"success":false,...}
# Needs the app running (npm run dev:local). `anon` sends no sign-in.
# FULL=1 prints whole responses instead of the first 300 characters.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ $# -lt 2 ]]; then
  echo "usage: $0 <user>[,<user>...] <operation> [json-input]" >&2
  exit 2
fi
users="$1"
operation="$2"
input="${3:-"{}"}"

source scripts/stack-env.sh
base="http://localhost:$PORT"
# Sign-in is limited to 20 per 15 minutes, so keep each token while it's good.
tokens="${TMPDIR:-/tmp}/readers-choice-tokens-$(id -u)-$PORT"
mkdir -p -m 700 "$tokens"

token_for() {
  local file="$tokens/$1" response
  # Access tokens last 15 minutes.
  if [[ -z "$(find "$file" -mmin -14 2>/dev/null)" ]]; then
    response="$(curl -sS "$base/api/v1/auth/password" -H 'content-type: application/json' \
      -d "{\"email\":\"$1@example.test\",\"password\":\"password123\"}")" || return 1
    if ! jq -er '.data.accessToken' <<<"$response" >"$file" 2>/dev/null; then
      rm -f "$file"
      echo "Couldn't sign in as $1: $response" >&2
      return 1
    fi
  fi
  cat "$file"
}

IFS=',' read -ra names <<<"$users"
for name in "${names[@]}"; do
  auth=()
  if [[ "$name" != "anon" ]]; then
    token="$(token_for "$name")" || exit 1
    auth=(-H "authorization: Bearer $token")
  fi
  response="$(curl -sS "$base/api/v1/$operation" -H 'content-type: application/json' \
    ${auth[@]+"${auth[@]}"} -d "$input" -w '\n%{http_code}')"
  body="${response%$'\n'*}"
  [[ -n "${FULL:-}" || ${#body} -le 300 ]] || body="${body:0:300}…"
  printf '%-6s %s  %s\n' "$name" "${response##*$'\n'}" "$body"
done
