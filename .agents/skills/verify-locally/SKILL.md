---
name: verify-locally
description: Run Readers' Choice against the local Supabase stack and seed data, log in as seed users, drive flows in a real browser, check the database, and run the e2e smoke specs. Use to verify a UI or data change before committing, to reproduce a bug, or when asked to run or test the app.
---

# Verify a change locally

The local stack (Docker) mirrors production's schema, and `supabase/seed.sql` fills it with test data. Nothing here touches production, unless you point the app at `.env.local`; see Pitfalls.

## 1. Start

```bash
npm run dev:local              # starts the stack if needed, then the app; prints its address
scripts/dev-local.sh --build   # the same on a production build: slower to start, no compiling mid-test
npm run db:reset               # every migration plus the seed, on a stack that's already running
```

Each git worktree has its own database and ports, so you can reset and edit data without disturbing anyone. The main checkout uses the standard ones (app on 3000); `scripts/stack-env.sh` prints yours.

Seed dates are relative to the reset time, so reset again if the phases look stale.

## 2. Log in

Use email/password (Google sign-in doesn't work locally). Every password is `password123`.

| User                                     | Role                                   |
| ---------------------------------------- | -------------------------------------- |
| `alice@example.test`                     | Seed Club admin and global super admin |
| `bob@example.test`, `carol@example.test` | Seed Club members                      |
| `dave@example.test`                      | Other Club admin, not in Seed Club     |

Browse lists two clubs dave runs: Open House Readers (open) and Night Shift Book Club (takes requests).

`apps/web/e2e/seed.ts` has the meeting IDs, one meeting per phase: finalized, voting closed, voting open, nominating. Seed Club's invite link is `/join/seedInviteCode00000000`.

## 3. Drive the flow

- Use Playwright with accessibility snapshots rather than screenshots. Prefer the Playwright MCP tools. If they're unavailable, write a short script with the `playwright` package; `apps/web/e2e/seed.ts` has a `logIn` helper to copy.
- To log in, open `/login`, press **Email & Password** to show the form, fill Email and Password, and press **Sign In**. If that button isn't there, you're already signed in as someone else: clear the cookies (`page.context().clearCookies()`) and reload.
- Check every mutation in the database, not just the UI:

  ```bash
  npm run db:sql -- -c "select id, is_finalized from meetings"
  ```

  The Supabase MCP tools point at **production**; never use them for local data.

- Show who can and who can't with `scripts/api-as.sh`. It calls an `/api/v1` operation as each user and prints lines to paste into the verification file:

  ```bash
  scripts/api-as.sh alice,dave,anon themes.deck '{"bookClubId":"22222222-0000-4000-8000-000000000001"}'
  ```

- Studio (a browser UI for local data) is at the address `npm run dev:local` prints.

## 4. Run the smoke specs

```bash
npm run db:reset && npm run test:e2e   # mobile viewport; specs only read seed data
```

The setup project signs in once per seed user and saves the sessions in `test-results/sessions/`; `logIn` in `apps/web/e2e/seed.ts` reuses them.

Reset first if you mutated data: e.g. joining Seed Club as dave breaks the non-member spec. Add a spec to `apps/web/e2e/` when a flow is worth guarding.

## 5. Record it

Paste what you observed (snapshot text, URLs, `db:sql` output) into the PR's `verifications/<pr-number>.md`; `verifications/README.md` has the format and evidence standards.

## Pitfalls

- **Work in a worktree.** Sessions in the main checkout share one database, so a `db:reset` there wipes whatever another is in the middle of.
- **Finished with a worktree?** Run `npm run db:stop -- --no-backup` in it before removing it. `npm run db:prune` deletes the stacks of worktrees that are already gone.
- **Sign-in refused, or stuck on `/login`?** The app allows 10 sign-ins per user and 20 per address in 15 minutes, and the page doesn't say that's why. Clear them: `npm run db:sql -- -c "delete from rate_limits"`.
- **The port may already be serving.** `test:e2e` reuses any server on this checkout's port (`reuseExistingServer`). A server started with plain `npm run dev` uses `.env.local`, which can point at production. In the main checkout, check what's running (`lsof -i :3000`) before running specs or mutating data.
- **Need a second server?** Don't start another in the same checkout, since they share `.next`. Create a git worktree and run `npm ci` in it.
- **Build fails right after many file changes while a dev server runs in this checkout?** They share `.next`; rerun the build before debugging.
- **Production build check:** `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co SUPABASE_SERVICE_ROLE_KEY=dummy npm run build`.
