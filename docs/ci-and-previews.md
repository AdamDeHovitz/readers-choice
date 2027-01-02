# CI, previews and deploys

## PR checks

CI (`.github/workflows/ci.yml`) never touches production. It uses dummy env vars and a throwaway local Supabase stack.

Each job on a PR is one command you can run yourself:

| Job         | Command                                                              |
| ----------- | -------------------------------------------------------------------- |
| Lint        | `npm run check -- lint format:check typecheck knip`                  |
| Test        | `npm run test:run` (plain `npm run check` runs this and all of Lint) |
| Build       | `npm run build:check`                                                |
| Mobile      | `npm run export:ios -w @readers-choice/mobile`                       |
| E2E         | `npm run test:db` and `npm run test:e2e`                             |
| Native code | `scripts/native-change.sh`                                           |

To add a check, make it an npm script, then add its name to `scripts/check.sh` and the Lint job.

- **E2E** runs this PR's code on its own migrations and seed, and first checks that `apps/web/server/database.types.ts` matches the migrations.
- **Speed (E2E and Migration compat):** Supabase is the slowest step, so it starts first, in the background (`scripts/ci-background.sh`), and the app builds while it starts. The specs run against that build (`E2E_PREBUILT=1` → `scripts/dev-local.sh --prebuilt`) instead of `next dev`. Each background log line starts with the seconds since that step began, so you can see what was slow.
- **Migration compat** (only when `supabase/migrations/` changes): loads main's migrations and seed, applies the PR's migrations on top (production's order), then runs main's app and main's e2e specs. A failure means the migration would break the deployed code.
- **Native code** (PRs into `main`): fails if the PR changes the iPhone app's native code, which has to wait in `next-build` ("Queue a change that needs a build" in `apps/mobile/README.md`).
- **Verification** (`.github/workflows/verification.yml`, every PR except Dependabot's): fails a PR marked ready for review unless `verifications/<pr-number>.md` has all its sections filled in (`verifications/README.md`). Drafts get a warning. Its run also warns when the PR changes the check itself, or when files changed after the verification file was last updated.
- The Test job counts the website features the mobile app is missing, and how the PR (or the push to `main`) changes that, in its summary and as a notice on the run (`scripts/parity-summary.sh`).
- Each e2e job uploads a Playwright HTML report (a screenshot per test, traces on failure, kept 14 days) and writes pass/fail counts plus the report link to the job summary. To view it: `gh run download <run-id> -n e2e-report -D report && npx playwright show-report report`.

## Deploys

Merging to `main` deploys to production (https://readers-choice.dehovitz.com; the old readers-choice.vercel.app address redirects there, see `apps/web/vercel.json`). Deploys never run migrations. Vercel preview URLs are behind SSO.

## Dependencies

Dependabot opens PRs for security fixes only. Update everything else by hand, in small groups.

- **Update with npm 10, or 11.18 and later.** npm 11.2 to 11.17 drops `overrides` for anything the mobile app brings in, because of how it follows workspace links. `npm ci` then fails, saying the lockfile is out of sync. Check yours with `npm -v`; `npx npm@10 update <package>` works from any version.
- **`minimatch` under `@expo/fingerprint` is overridden** because Expo asks for `^10.2.6`, which has known flaws and no fixed 10.x release. Dependabot resolves versions with an npm that has the same bug, so its `minimatch` run fails with "still resolves it to 10.2.6". Update it yourself with `npx npm@10 update minimatch`. Drop the override when Expo moves to 11.
- **Expo and React Native packages** follow `npm run doctor -w @readers-choice/mobile`. These usually change native code, so they go into `next-build` ("Queue a change that needs a build" in `apps/mobile/README.md`).

## Preview database (staging)

Vercel previews use a shared **staging** Supabase project, never production. Staging also hosts wedding-map and root-registry in their own schemas (`wedding_map`, `root_registry`). Readers-choice owns `public`, and the reset only touches `public`.

- Add the `preview` label to a PR to load its migrations and seed into staging (`.github/workflows/preview-db.yml`, using `supabase/staging-reset.sql`). It reloads on every push while labeled and moves the label off any other PR, so only one PR owns staging at a time. Unlabeled previews see whatever schema was last loaded.
- Log in on a preview with the seed users (`alice@example.test` / `password123`). Google sign-in doesn't work on preview URLs.
- A daily keep-alive cron (`/api/keep-alive`) pings production and staging so neither free-tier project pauses.
