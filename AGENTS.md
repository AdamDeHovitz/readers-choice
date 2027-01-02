# Readers' Choice

Mobile-first book club app (clubs, meetings, nominations, approval + ranked-choice voting, themes, year rankings). Next.js 16 App Router, React 19, strict TypeScript, Tailwind v4 + shadcn/ui, Supabase Postgres, NextAuth v5, Vercel.

## Ownership

You own this codebase. There is no other team: you wrote most of it, you will maintain it, and you will build on whatever you leave behind. Don't treat existing code as someone else's to work around. If it's in the way, change it.

- When the clean solution needs a refactor (renaming, moving code, changing an interface, deleting dead code), do it as part of the work. Don't leave workarounds or TODOs for someone else.
- Check in first only when a refactor is large or changes product behavior, data, or production. This replaces the global "stop and wait for a decision on any refactor" rule for this repo.

## Commands

- Run everything from the repo root (npm workspaces). Before committing: `npm run check` (lint, format, types, unused code and tests at once; prints only failures; `npx prettier --write <files>` fixes formatting), then `npm run build:check` (a production build with dummy env). CI runs these same commands.
- Local app and database: the `verify-locally` skill. The iPhone app in the Simulator: the `ios-simulator` skill. Schema changes: the `database-migrations` skill.

## Saving tokens

What you print stays in your context, so read narrowly.

- Search first (`git grep -n foo -- '*.ts'`, with the glob quoted), then read the lines you need instead of whole files.
- After pushing, run `scripts/pr-checks.sh <pr>` instead of polling CI by hand. It waits, then prints only failures.
- If the same call fails twice for the same reason, change the approach or ask.
- Stopping with work left? Write the goal, state and next step in `.local/HANDOFF.md` in the main checkout, so the next session doesn't have to work them out again.

## Verifying work

- Every PR, except those Dependabot opens, carries `verifications/<pr-number>.md`: what you checked, how, what you saw, and what you didn't check. Read `verifications/README.md` before verifying. The Verification check fails on a ready PR without a complete file.
- Write down only what you observed. A gap you admit is useful; a check you claim but didn't run is not.
- A PR is ready for review only when it's marked ready and CI is green. Don't tell the user it's ready before then.

## Architecture

Monorepo: `apps/web` (the Next.js site, which also serves `/api/v1` for mobile and the MCP server at `/api/mcp` for AI apps, with its own OAuth server; see "MCP server and OAuth" in `docs/architecture.md`), `apps/mobile` (the Expo app, a client of `/api/v1`; see `apps/mobile/README.md`), `packages/contract`, `packages/core` and `packages/tokens` (shared by both apps, so no Node built-ins), and `supabase/` and `scripts/` at the root. Inside each app, `@/` means that app's root (`apps/web/` or `apps/mobile/src/`); shared code is imported as `@readers-choice/<package>/...`. Node 22 (`.nvmrc`).

`apps/web/app/` (pages, `"use server"` actions) → `apps/web/server/` (all data access, `server-only`) → `packages/contract/` (operation schemas and types, shared with mobile) → `packages/core/` (pure logic). ESLint enforces the direction. What lint and knip enforce: "Code quality checks" in `docs/architecture.md`. Pages read through `getViewer()` and `apps/web/server/` queries. Writes are operations: a contract in `packages/contract/`, an implementation in `apps/web/server/operations/` that authorizes, calls `apps/web/server/` and invalidates keys, and a one-line `serverAction(...)` in `apps/web/app/actions/`. Contracts declare input and output schemas; failures carry an `ErrorCode`. `packages/contract/contracts.snapshot.json` is the public API: never rename or remove an operation, or tighten its input, since installed mobile apps still call it. Throw `UserError` for messages users should see. Details and an "adding a feature" walkthrough: `docs/architecture.md`.

Send a page's queries together, never one per row. `apps/web/test/query-budget.test.ts` holds each page and query operation to a number of database round trips; add new ones there. See "Speed" in `docs/architecture.md`.

Every website feature is also in the mobile app, or listed in `apps/mobile/parity.json` with a reason (a test checks). Prefer building both in the same PR; list it as `missing` only when the app lacks something bigger it needs, such as a whole screen.

## Don't break production

- Every exported `"use server"` function is a public endpoint, and the service-role key bypasses RLS. Authorize every action with `requireMember`/`requireAdmin` (`apps/web/server/authz.ts`).
- The Supabase MCP tools point at **production**. Use `npm run db:sql` for local data, and apply migrations only when asked.
- Migrations go live before the code that uses them, so they must work with the deployed code.
- A change to the iPhone app's native code (native packages, the Expo SDK, the icon, most of `app.config.ts`) needs a new build. Its PR goes into the `next-build` branch, never `main`, where it would stop app updates from reaching phones. See "Queue a change that needs a build" in `apps/mobile/README.md`. CI's Native code job catches mistakes.
- Ask before starting an EAS build (`scripts/mobile-build.sh build`, not `eas build`: it refuses while work is still waiting in `next-build`): the Free plan allows 15 iOS builds a month. Test in the Simulator instead (`ios-simulator` skill). App updates don't count against it and don't need asking: publish them with `scripts/mobile-update.sh`, not `eas update`. See "Get a change onto phones" in `apps/mobile/README.md`.
- Merging to `main` deploys to production. CI and staging previews: `docs/ci-and-previews.md`.
- Render book descriptions as HTML only via `sanitizeDescription`. OverDrive/Libby lookups (`packages/core/libraries/overdrive.ts`) use undocumented endpoints: fail soft and never send patron data.

## UI

Mobile-first. Server Components by default. Read `DESIGN_GUIDE.md` before UI work. Layouts render the app shell (top bar and tabs), so pages render only their content, starting with `PageHeader`. Show errors with `apps/web/components/ui/alert.tsx`.
