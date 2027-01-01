#!/usr/bin/env bash
# Wait for a PR's checks to finish, then print only what matters: the ones that
# failed with the end of their logs, and whether the PR can merge.
#   scripts/pr-checks.sh 148
# Exits 0 if all passed, 1 if any failed or the PR has conflicts, 2 if the PR
# can't be read or its checks didn't finish in time.
# CI takes a few minutes, so agents should run this in the background.
set -uo pipefail

pr="${1:?Usage: scripts/pr-checks.sh PR_NUMBER}"
interval="${PR_CHECKS_INTERVAL:-15}"
deadline=$((SECONDS + ${PR_CHECKS_TIMEOUT:-1200}))
lines="${CHECK_LINES:-40}"

# Bucket, name and link of each check. Fails quietly before any are registered.
checks() {
  gh pr checks "$pr" --json bucket,name,link \
    --jq '.[] | [.bucket, .name, .link] | @tsv' 2>/dev/null
}

# Right after a push only some checks are listed, and those can all have
# passed. Every PR lists CI's Test job and the Verification file check (skipped
# for Dependabot), from separate workflows that can start minutes apart.
finished() {
  grep -q $'\tTest\t' <<<"$1" && grep -q $'\tVerification file\t' <<<"$1" &&
    ! grep -q '^pending' <<<"$1"
}

# Drops the timestamps and colors from a job's log. gh prints a color's escape
# character as the two characters ^[, but a real one is handled too.
plain() {
  sed -E $'s/^[0-9-]+T[0-9:.]+Z //; s/(\x1b|\\^\\[)\\[[0-9;]*m//g'
}

# A push or `gh pr ready` takes a few seconds to start new runs. Until then the
# previous runs are listed, and their passes say nothing about this one.
sleep "${PR_CHECKS_SETTLE:-20}"

# GitHub doesn't run CI on a PR with conflicts, so waiting would be for nothing.
mergeable="$(gh pr view "$pr" --json mergeable --jq .mergeable)" || exit 2
if [[ "$mergeable" == CONFLICTING ]]; then
  echo "PR $pr has merge conflicts, so CI won't run. Merge main into it first." >&2
  exit 1
fi

all="$(checks)"
until finished "$all"; do
  if ((SECONDS >= deadline)); then
    echo "PR $pr: checks didn't finish in time. So far:" >&2
    cut -f1,2 <<<"${all:-none listed}" >&2
    exit 2
  fi
  sleep "$interval"
  all="$(checks)"
done

failed="$(grep -E '^(fail|cancel)' <<<"$all")"
if [[ -n "$failed" ]]; then
  while IFS=$'\t' read -r bucket name link; do
    echo "$bucket  $name  $link"
    job="${link##*/job/}"
    if [[ "$job" != "$link" ]]; then
      gh run view --job "$job" --log-failed 2>/dev/null </dev/null |
        cut -f3- | plain | tail -n "$lines" | sed 's/^/      /'
    fi
  done <<<"$failed"
else
  echo "PR $pr: all $(wc -l <<<"$all" | tr -d ' ') checks passed or were skipped"
fi

gh pr view "$pr" --json isDraft,mergeable,mergeStateStatus,headRefOid \
  --jq '(if .isDraft then "Still a draft: the Verification check only warns until it is marked ready\n" else "" end) + "draft=\(.isDraft) mergeable=\(.mergeable) state=\(.mergeStateStatus) head=\(.headRefOid)"'
[[ -z "$failed" ]]
