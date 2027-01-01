#!/usr/bin/env bash
# Opens a PR with a rebuilt book catalog, or updates the one still open. Run by
# .github/workflows/book-catalog.yml, after the rebuild's checks passed.
#
#   RUN_URL=<the workflow run> scripts/catalog-pr.sh <folder>
#
# The folder holds book-catalog.tsv.gz and comparison.md.
set -euo pipefail
cd "$(dirname "$0")/.."

folder="${1:?usage: $0 <folder>}"
: "${RUN_URL:?}"
branch=catalog-refresh
title="chore: refresh the book catalog"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch -C "$branch"
cp "$folder/book-catalog.tsv.gz" apps/web/server/book-catalog.tsv.gz
git commit -qam "$title"
# Replaces last month's, if nobody merged it.
git push --force origin "$branch"

{
  echo "Book search's catalog of popular books, rebuilt from Open Library's newest dumps by [this run]($RUN_URL)."
  echo
  cat "$folder/comparison.md"
  echo
  echo "**Close and reopen this PR to start its checks.** GitHub doesn't run them on a PR that a workflow opened. Merging deploys to production."
} > "$folder/body.md"

pr="$(gh pr list --head "$branch" --state open --json number --jq '.[0].number // empty')"
if [[ -n $pr ]]; then
  gh pr edit "$pr" --body-file "$folder/body.md"
else
  url="$(gh pr create --base main --head "$branch" --title "$title" --body-file "$folder/body.md")"
  pr="${url##*/}"
fi

cat > "verifications/$pr.md" <<EOF
# Verification: $title

Written by the workflow that rebuilt the catalog. Nobody has looked at this by hand.

## Change

Book search's own catalog is rebuilt from Open Library's newest dumps. Only the data changes.

## Checks

All in [the run that built it]($RUN_URL):

- \`scripts/download-book-dumps.ts\`: every dump is complete, and matches archive.org's checksum where it lists one.
- \`scripts/compare-book-catalogs.ts\`: the differences are within its limits.
- \`apps/web/server/book-catalog-titles.test.ts\`: searches for well-known books put the right one first.

## Behavior

The new catalog against the one it replaces:

$(cat "$folder/comparison.md")

## Not verified

- The website and the app with this catalog. Only the search code ran on it.
- Whether each book's details are right. Open Library has mistakes, above all in years.

## Harness gaps

None.
EOF
scripts/check-verification.sh "$pr"
git add "verifications/$pr.md"
git commit -qm "docs: verification for #$pr"
git push origin "$branch"
echo "PR #$pr is open."
