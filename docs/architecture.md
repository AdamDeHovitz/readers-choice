# Architecture

Four layers in two kinds of workspace. Each layer imports only from the layers below it; ESLint enforces the boundaries (`eslint.config.mjs`), and type-only imports may cross them so DTO types have one definition.

| Layer                                            | Holds                                                                                                        | Must not                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `apps/web/app/`: pages, `app/actions/`           | Routes, and `"use server"` endpoints                                                                         | Query the database directly                                                      |
| `apps/web/server/` (`server-only`)               | Every query and write, DTO types, rules that need data, and operation implementations (`server/operations/`) | Import actions or UI                                                             |
| `packages/contract` (`@readers-choice/contract`) | Operation contracts: names, zod input schemas, output types, invalidation keys                               | Import anything but zod and `packages/core`                                      |
| `packages/core` (`@readers-choice/core`)         | Pure, isomorphic, unit-tested logic and external API clients                                                 | Import app code or `packages/contract`, create DB clients, or use Node built-ins |
| `packages/tokens` (`@readers-choice/tokens`)     | Design tokens (palette, semantic colors, typefaces). `apps/web/app/globals.css` mirrors them; a test checks  | Import anything                                                                  |

`apps/mobile` (Expo) sits beside `apps/web` at the top: it may import the packages, never the website's code, the database or Node built-ins, and reaches data only through `/api/v1` (see Mobile sign-in below and `apps/mobile/README.md`).

The packages are shared with the mobile app (#75), which has no Node runtime, so ESLint bans Node built-ins (`crypto`, `fs`, …) and `bcryptjs` there. Node-only helpers such as `apps/web/server/password.ts` and `apps/web/server/invite-code.ts` live in the web app. The packages ship TypeScript source (`exports` in each `package.json`); Next compiles them through `transpilePackages`.

Paths below without a prefix are inside `apps/web`, where `@/` imports resolve.

## Request paths

**Page (read):** `getViewer()` (session + typed client, cached per request) → a `server/<domain>.ts` query that takes the viewer, checks membership itself, and returns DTOs → render. Pages never call server actions to read.

**Screen read model (a page the mobile app also shows):** a `query` operation returns everything the screen needs, already authorized, including per-item permissions computed with the same rule the matching write enforces (`canDelete` from `themeDeletionBlocker` in `packages/core/themes.ts`). The page loads it with `loadPageData(op, input, { onRefused })` (`apps/web/app/_operations/page-data.ts`), and mobile calls the same operation over `/api/v1`, so both clients show the same data and permissions. The output schema is the screen's DTO; components import its type from `@readers-choice/contract/<domain>`. Domain contract modules export only contracts at runtime (types are fine), because the registry and the snapshot treat every runtime export as an operation. Examples: the Themes page (`themes.list`), and the club home and Schedule pages (`meetings.list`). Move other screens over as their domains become operations.

**Operation (write, or a read a client component needs):** an operation is declared once and served to every client. The web calls it as a server action; other clients (the mobile app, #75) call the same operation over HTTP at `POST /api/v1/<name>`.

```ts
// packages/contract/themes.ts: what clients see. zod schemas in and out.
export const deleteTheme = defineContract({
  name: "themes.delete",
  kind: "mutation",
  input: z.object({ themeId: rowId }),
  output: z.void(),
});

// server/operations/themes.ts: authorize, call server/, say what's stale.
export const deleteTheme = implement(
  contract.deleteTheme,
  "Failed to delete theme",
  async (ctx, { themeId }) => {
    const theme = await themes.getThemeContext(ctx.db, themeId); // UserError if missing
    const membership = await requireMember(
      ctx.db,
      theme.bookClubId,
      ctx.userId
    );
    if (theme.submittedBy !== ctx.userId && !membership.isAdmin) {
      throw new UserError(
        "You can only delete themes you submitted or be an admin"
      );
    }
    await themes.deleteUnusedTheme(ctx.db, theme); // server/ owns the write
    ctx.invalidate(keys.clubThemes(theme.bookClubId));
  }
);

// app/actions/themes.ts ("use server"): the web transport.
export const deleteTheme = serverAction(themes.deleteTheme);
```

- `executeOperation` (`apps/web/server/operation.ts`) rejects signed-out callers, parses the input with the contract's schema (the first issue's message is the error), runs the implementation, parses its return value with the output schema, and returns `{ success: true, data } | { success: false, error, code }` (`ActionResult`, `packages/contract/result.ts`). Output parsing strips undeclared fields, so a DTO never leaks a column the contract doesn't name. An output that doesn't match is a bug: it's logged and the client gets the fallback error.
- `code` is for clients to branch on; `error` is for people. The codes: `unauthenticated`, `invalid_input`, `refused` (a `UserError`), `internal` (anything else), plus `unavailable` and `bad_request` from the client and transport. Don't match on message text.
- Throw `UserError` (`packages/core/user-error.ts`) for messages users should see. Any other error is logged, and the client gets only the fallback message. `throwIfDbError` maps our Postgres functions' error codes to `UserError`s.
- The schema guards the shape; the implementation still authorizes the viewer for the resource (`apps/web/server/authz.ts`). Every operation is a public endpoint.
- Query contracts declare `cacheKey(input)`, built from the same `keys`. Mobile caches query results under it (TanStack Query), so the keys a write returns refetch exactly the right screens. The web maps each key to pages in `pathsFor` (`apps/web/app/_operations/revalidate.ts`), and TypeScript fails the build if a key has no pages.
- `ctx.invalidate(...)` takes keys from `packages/contract/keys.ts`. Both transports revalidate the web pages behind each key (`pathsFor` in `apps/web/app/_operations/revalidate.ts`), so a change made on mobile also refreshes the website. The HTTP response returns the keys for mobile to use as query keys. Add a key and its paths together.
- Transports live in `apps/web/app/_operations/`: `serverAction(op)` for the web and `handleOperationRequest` for `/api/v1`. The HTTP route takes a JSON body, refuses a foreign `Origin` (403) and non-JSON bodies (415) because browsers send the session cookie, and returns the `ActionResult` plus `invalidate`. The status follows the code: 200 on success or `refused`, 401 `unauthenticated`, 400 `invalid_input`, 500 `internal`, and 404 for an unknown name. `createOperationClient` (`packages/contract/client.ts`) is the typed client for it.
- `packages/contract/index.ts` and `apps/web/server/operations/index.ts` list every domain; a test fails if a contract has no implementation.
- `packages/contract/contracts.snapshot.json` is the public API as JSON Schema, checked by `packages/contract/snapshot.test.ts`. A diff there is an API change, and installed mobile apps keep calling the old shape: adding an operation, an optional input field or an output field is safe; renaming or removing anything, or tightening an input, needs a new operation name. Update it with `npx vitest run -u packages/contract`.

## Mobile sign-in

The web signs in with NextAuth (session cookie). The mobile app signs in at `POST /api/v1/auth/{password,register,forgot-password,google,apple,refresh,sign-out}` (`apps/web/app/_operations/auth-http.ts`; request schemas and the `Session` shape in `packages/contract/auth.ts`) and calls operations with `Authorization: Bearer <accessToken>`.

- The app's side is `apps/mobile/src/auth/session.ts`: the refresh token in the keychain, the access token in memory, one refresh at a time (the server ends a session when an old refresh token comes back), one retry after `unauthenticated`.
- `/api/v1` answers CORS preflights with `Access-Control-Allow-Origin: *` and never allows credentials (`apps/web/app/_operations/cors.ts`). Bearer requests may come from any origin, since they never use the cookie. Cookie requests must still be same-origin JSON, which is what stops request forgery.
- `getRequestViewer` (`apps/web/server/viewer.ts`) resolves `/api/v1` callers: a bearer token if one is sent (a bad one is never "rescued" by a cookie), else the cookie. Operations don't know or care which.
- Access tokens are 15-minute HS256 JWTs signed with a key HKDF-derived from `AUTH_SECRET` (`derivedKey` in `apps/web/server/tokens.ts`; audience `readers-choice-mobile`), not checked against the database, so revocation takes effect within 15 minutes. Refresh tokens are random, stored only as SHA-256 hashes in `mobile_sessions`, replaced on every refresh, and dead after 90 days without one (`apps/web/server/mobile-sessions.ts`). The token just replaced works until its replacement is used, so a phone that never got the response (dropped connection, app killed) tries again instead of being signed out. Every token names its session and is signed, so any other token we ever issued is recognized when it comes back, and revokes the session: after a theft, the phone and the thief can't both go on.
- Google: the app sends the ID token from native Google Sign-In. `verifyGoogleIdToken` checks it against Google's keys and the client IDs in `GOOGLE_MOBILE_CLIENT_IDS`, and the account is linked exactly as on the web (`upsertGoogleAccount`).
- Apple (`apps/web/server/apple/`): the app sends the one-time code from native Sign in with Apple, and the server trades it with Apple for the person's identity. The website uses NextAuth's Apple provider. Both end in `signInWithApple`, which matches accounts by Apple's id and uses the email only to link the first time. Apple requires us to end the link when an account is deleted, so `apple_tokens` keeps one refresh token per client (app, website) and `account.delete` revokes them. It's off until `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` are set.
- Password sign-in, web and mobile alike, goes through `checkPasswordSignIn` (`apps/web/server/password-sign-in.ts`): rate-limited per IP and per email (one email bucket for both clients), one message for every failure, and a bcrypt comparison even for unknown accounts so timing doesn't reveal them.
- Email (`apps/web/server/email/`, sent with Resend): signing up with a password marks the account `email_unverified` and emails a link. Until it's opened they can sign in and look around, but a trigger on `members` and `join_requests` refuses them a club. Google and Apple sign-ins, and accounts from before this, have nothing to verify. Forgot password emails a link that works once, for an hour, and using it ends mobile sessions, website sessions and connected apps. Only token hashes are stored, in `email_tokens`. Links open a page with a button, because mail scanners open links.
- Only production has `RESEND_API_KEY` and `RESEND_EMAIL_DOMAIN`. Without them (previews) nobody is asked to verify. `npm run dev:local` appends emails to `test-results/outbox.jsonl` instead.
- A website session is a signed cookie. `recheckSession` (`apps/web/server/web-sessions.ts`) looks its account up at most every 5 minutes, and ends it if it began before `users.sessions_valid_after` or the account is gone.
- Linking Google or Apple to an account created with a password drops the password and revokes the account's mobile sessions and connected apps, since the password may have been set by someone who pre-registered the address. Website sessions it started end too. An email linked to a different Google (or Apple) account is refused.

## MCP server and OAuth

AI apps (Claude, ChatGPT, VS Code, …) reach the site through the MCP server at `POST /api/mcp` (`apps/web/app/_operations/mcp.ts`), a third transport for operations beside server actions and `/api/v1`. Every operation is a tool (`clubs.join` → `clubs_join`, described by the contract's `description`), dispatched through `executeOperation`, so authorization, input parsing and output filtering are the same as on the other transports. `mcpOperations` (`apps/web/server/operations/index.ts`) leaves out `account` (deleting an account is irreversible), `connectedApps` (an app must not manage its own access), `calendar` (a feed token is a password for the schedule), `notifications` (for the phone the app is on), `clubs.delete`, `meetings.delete` and `meetings.finalize` (irreversible). The endpoint is stateless (MCP 2026-07-28 through `@modelcontextprotocol/server`'s `createMcpHandler`, with 2025-era clients served by its stateless fallback) and never reads cookies.

The site is its own OAuth 2.1 authorization server (`apps/web/server/oauth/`); the SDK only covers the resource-server side.

- Discovery: `/.well-known/oauth-protected-resource/api/mcp` (RFC 9728) names the issuer, the site's origin; `/.well-known/oauth-authorization-server` (RFC 8414) lists the endpoints. A request without a valid token gets 401 with a `WWW-Authenticate` challenge pointing there. Everything derives from the request's origin (`siteOrigin`), so each deployment issues tokens only for itself.
- Clients are public (no secrets; PKCE S256 is required). They register through Client ID Metadata Documents (the client_id is an HTTPS URL we fetch through an SSRF-guarded client, `client-metadata.ts`) or Dynamic Client Registration (`POST /api/oauth/register`, open and rate-limited, so a registered name proves nothing). Redirect URIs must be HTTPS or loopback; loopback ones may change port (RFC 8252).
- Consent: `/oauth/authorize` (signed-in users only; the proxy keeps the query through login) shows where approving sends access and lets the user withhold `write`. Its Allow/Cancel is a server action, not an operation, so a token holder can't approve apps without the screen. The page can't be framed.
- Tokens: codes live 5 minutes, single use, hashed; reusing one revokes what it granted. Access tokens are 1-hour HS256 JWTs with a key HKDF-derived from `AUTH_SECRET` for this purpose alone, audience the deployment's MCP URL, and the grant is checked on every request, so disconnecting in Settings takes effect immediately. Refresh tokens rotate on every use, bound to their client and resource, and replaying the one just replaced revokes the grant. Neither token kind verifies as the other or as a mobile token.
- Limits: `/api/mcp` allows each connection 300 requests per 5 minutes, then answers 429 with `Retry-After`. The token and register endpoints are limited per address, generously, since a hosted AI app's users share its addresses.
- Scopes: `read` (always granted), `write` and `admin`. Mutations need `write`; without it the tool call fails with a message saying so. Without `admin`, which the consent screen leaves unticked, every tool call runs inside `withoutAdminPowers` (`apps/web/server/authz.ts`): `getMembership` and `isSuperAdmin` report an ordinary member, so the app acts as the user minus their club-admin and super-admin powers. Any new admin check must go through those two functions. `clubs.delete` is never offered over MCP, admin or not.

**Cleanup:** credentials that stopped working are deleted daily by a database function, `delete_expired_credentials`, which Supabase Cron calls (set up by hand in production: `supabase/cleanup-cron.sql`). Mobile sessions and grants go 30 days after they end, codes and rate-limit counts after a day, and clients when they're a week old and have no grant or code left. An app that remembers a deleted client has to be added again.

## Demo club

`/demo` is the link to share with people who want to see the app. One tap signs them in as a shared demo account that is a member (and admin) of a sample club, Lantern Street Readers, with made-up members.

- **Content:** `apps/web/server/demo/catalog.json` lists the members and 16 monthly themes with their books. `buildDemoClub` (`server/demo/build.ts`) turns it into rows for a given day: a year of finalized meetings, one open for voting and one for nominations, ballots, theme votes and yearly rankings. Dates are relative to today; the months rotate once per calendar month. Each pick is the real tally's winner.
- **Refresh:** a daily Vercel Cron calls `GET /api/demo-club` (needs `CRON_SECRET`), which rebuilds the club in one transaction (`replace_demo_club`). The function refuses to touch any club, account or book not flagged `is_demo`. Locally: `npm run demo:refresh` while `npm run dev:local` runs; the e2e setup project does the same.
- **Read-only:** everyone shares one account, so its writes are refused (`refuseDemoWrites`, `server/demo/guard.ts`): mutations in `executeOperation`, and OAuth consent. A new write path must call it too. The sample members have no password or Google id and `.invalid` emails, so nobody can sign in as them.

## Moderation

The App Store requires a filter, a way to report things, blocking and a contact address for apps where people post.

- **Filter:** `refuseObjectionable` (`apps/web/server/content-filter.ts`) turns away a short list of slurs and obscene words in everything people write, and swearing too where strangers read it. It runs in `apps/web/server/`, not in the contracts, so installed apps get a message they can show. A new text field that others can read must call it; an edit calls `refuseObjectionableEdit`, which allows what was there already. The list matches whole words, and leaves out any that are also names.
- **Reports:** both apps call `moderation.report` with what's reported; the server checks the reader can see it and copies the text itself. Super admins answer at `/moderation`, linked from the website's Settings with a count of what's waiting. Removing a used theme, a club's name or a person's name replaces it with a plain one, so nobody loses votes or history; an unused theme is deleted. `users.profile_removed_at` stops Google sign-in from bringing a removed name back. Award text and book descriptions have no Report button; `/rules` says to email. Nothing emails anyone yet, so someone has to look.
- **Blocking:** `getBlockedIds` (`apps/web/server/blocks.ts`) says whose writing the viewer doesn't want to see. A read that shows members' notes, themes, join requests or clubs in Browse asks for it alongside its own queries and leaves theirs out. Votes and membership don't change, and the blocked person isn't told. An anonymous note has no Block button, but a member can still block people one at a time and see which note goes; a daily limit only slows that down. Themes to hide stay in `getBookClubThemes` with `isHidden`, because the deck must not offer a starter they stand for. A join request stays, without its note, so an admin can still answer it.
- **Suspending:** a super admin can suspend whoever wrote something reported. `suspend_account` takes them out of their clubs and signs them out of the app and connected apps, and a trigger on `members`, `join_requests`, `mobile_sessions` and `oauth_grants` refuses them from then on. They can still sign in on the website to delete their account. Nothing stops them registering again, so suspending also turns off invite links to the clubs they were in.
- **Rules and help:** `/rules` and `/support` are public. The sign-in screens say that continuing means agreeing to the rules.

## Notifications

The iPhone app gets a push notification when a meeting is scheduled or moved or its book is picked (everyone in the club), when someone asks to join (its admins), when someone is let in (that person), and when a deadline or a meeting is near (see Reminders). They go through Expo's push service, which passes them to Apple. The website has none, and neither does Android yet.

- **Say what happened:** an operation calls `ctx.notify({ kind: "bookPicked", meetingId })`. If it succeeds, `notifyAfterResponse` (`apps/web/server/notifications/`) does the rest after the response, so a slow or failed send never affects the person who acted. Failures are only logged.
- **Who and what:** `describeEvent` (`events.ts`) returns the people concerned and the text. Past meetings, the demo club and a repeated request to join say nothing. Text shows on lock screens and passes through Expo and Apple, so keep notes and email addresses out of it.
- **Which phones:** the `push_recipients` database function leaves out the person who acted, anyone who blocked them, anyone who turned that category off, and suspended accounts.
- **Phones:** each time it opens, the app registers its Expo token and time zone (`push_devices`) under its `mobile_sessions` row. No permission is needed for the time zone. One we don't know is saved as null, and dates are then left out of the text. `last_active_at` says which phone someone uses now. A trigger deletes the row when the session is revoked, so every way of signing someone out also stops their notifications. A token Expo calls `DeviceNotRegistered` is deleted too.
- **Undelivered:** Apple's answer reaches Expo some minutes later. `push_receipts` keeps each message's id until the reminder job asks what became of it, and forgets phones that no longer have the app.
- **A new kind:** add it to `NOTIFICATION_KINDS` (`packages/core/notifications.ts`) under the category that mutes it. A new category goes in `NOTIFICATION_CATEGORIES`, which Settings lists, and in the `notifications.preferences` output. No migration.
- **Book picked:** goes out when an admin confirms the book, not when voting closes. They can turn **Notify the club** off as they do (`notifyClub`; apps from before the switch leave it out, which means yes). Changing a book that was already picked tells nobody.
- **Meeting moved:** goes out when an admin changes an upcoming meeting's date or time (`isMeetingMoved`), with the same switch and default. Correcting a meeting that's over, or moving one into the past, tells nobody. A club that turned off meeting reminders isn't told, so the forms hide the switch (`notifiesMoves`). Setting the first book in the same edit sends both messages: people mute them separately.
- **Taps:** a message carries only ids (`pushData`, `packages/contract/push-data.ts`). The app picks the screen (`pushTarget`), and opens the meeting, or else the club, for a kind it doesn't know.
- **Permission:** iOS asks once, ever. The app offers first, under My clubs and after a request to join, and asks only when someone says yes. Settings has the switches.
- **Locally:** only production sends to Expo. `npm run push:fake` stands in for it (a token with "gone" or "deleted" in it acts like a phone without the app): it prints each message and shows it in the Simulator.

### Reminders

| Reminder                            | To               | When                                    |
| ----------------------------------- | ---------------- | --------------------------------------- |
| Nominations close                   | everyone         | a day and an hour before                |
| Voting is open                      | everyone         | when nominations close                  |
| Voting closes                       | who hasn't voted | a day and an hour before                |
| Voting is closed, and what won      | admins           | when voting closes                      |
| Book club is in a week, or tomorrow | everyone         | 6pm their time, 7 days and 1 day before |

- **The rules** are `dueReminders` (`packages/core/reminders.ts`): what's due, and how late each may still go out after an outage. No deadline means no reminder about it. One that was due before its stage opened is skipped, so a day-long vote doesn't open and "close in a day" at once.
- **The job:** every 5 minutes Supabase Cron calls `POST /api/reminders`, which needs `REMINDERS_SECRET`. Vercel's free crons run once a day. It's set up by hand in production (`supabase/reminders-cron.sql`), so no other database calls the live site. Locally: `npm run reminders:send`.
- **Once each:** `sendDueReminders` claims a row per person in `sent_reminders` before sending, so overlapping runs can't both send. The key includes the date it's about: move a deadline and people hear about the new one. Move it back and they don't hear again: that date was already claimed. If Expo is down past its retries, that reminder is lost rather than repeated.
- **6pm where?** By the time zone of the phone someone used last. If it isn't known, exactly 7 days and 1 day before the meeting starts.
- **Switches:** a club's admins can turn off nominations, voting or meeting reminders for everyone, under Members (`book_clubs.notify_*`). Nominations includes "Nominations are open" for a new meeting, and meeting reminders includes a moved meeting. The admins' own notice always goes out, unless they mute it. Each person's switches in Settings always win.

## Book search

Open Library takes seconds, so a search also looks in our own **catalog** of popular books, which takes milliseconds. It's a file (`apps/web/server/book-catalog.tsv.gz`) that the server keeps in memory: a table would add a trip to the database, and a swap at each update, for data that changes a few times a year. It has the books on 10 or more of Open Library's reading lists, and finds words anywhere in the titles and authors, or a title spelled much the same (`packages/core/book-catalog.ts`). Anything it lacks, new books above all, comes from Open Library. Every month `.github/workflows/book-catalog.yml` rebuilds it from their data dumps and opens a PR with the result. To do that by hand, run `scripts/download-book-dumps.ts` (18 GB), then `scripts/build-book-catalog.ts`.

A search asks Open Library two things at once: works with those title words, and its general search (`OpenLibrarySearch`, `packages/core/open-library.ts`). `rankBooks` (`packages/core/book-ranking.ts`) puts all the answers in order.

Books are often listed under their original title ("L'amica geniale"). The title readers know comes from the edition that matches their words, but asking for that on every result makes a search several times slower. So `addEditions` asks in a second request, about at most three books, and only when the first result's title isn't what was typed.

Every request goes through `request` in `open-library.ts`, which follows [their rules](https://openlibrary.org/developers/api): it names the app and our contact address (3 requests a second instead of 1), and searches are cached for a day. `searchWords` drops punctuation that is query syntax to them. Failures are logged with their status, so look for 429s in Vercel's logs. `/works/_autocomplete` is no faster: it runs the same general search.

- **The website and the iPhone app** call `books.candidates` once for each of the three (`BOOK_SEARCHES`) and rank them with `booksSoFar`. The first with any shows only the books that are plainly right (for the catalog, any titled exactly what was typed). The rest go underneath, so nothing moves as someone taps. The website uses `/api/v1` for this (`apps/web/hooks/use-book-search.ts`), because Next.js runs server actions one at a time.
- **AI apps** call `books.search`, which waits for all three.

## Book history

A book's page (`/book-clubs/[id]/books/[bookId]`, and the same screen in the app) shows what one club did with it, from `books.history` (`apps/web/server/book-history.ts`). `books.repeatNominations` lists the books nominated more than once.

- **Only closed votes count**, as in the year in review. A book that's only in an open vote has no page, so nothing about a vote in progress can leak. Votes are counted by `countMeetingVotes` (`packages/core/meeting-ballots.ts`), like a meeting's own results.
- **One book, several rows:** `books` can hold a book twice under different Open Library ids. The history matches them by title and author (`isSameBook`). Rankings and awards match by id.
- **Links:** use `BookLink` (web) or `BookHistoryLink` (app) wherever a book is something to read about, but not on ballots, where a tap is a vote.

## Theme deck

Members answer themes one card at a time, "interested" or "not for me". `theme_votes.interested` holds each answer, and themes rank by yes minus no (`themeScore`, `packages/core/themes.ts`).

- **Cards:** `themes.deck` returns what a member hasn't answered, ordered by `themeDeck` (`packages/core/theme-deck.ts`): members' suggestions, then starters. That function is the place to order by taste later. It never affects the club's ranking.
- **Starters:** `apps/web/server/starter-themes.json` lists themes offered to every club. A starter gets a `themes` row (with `starter_key`) when the first member answers it, and joins the club's list once someone is interested (`isClubTheme`). If a member suggests it, it becomes theirs and keeps the key. Each has tags, unused so far, that say what liking it means.
- **Editing:** whoever suggested a theme can reword it until a meeting uses it (`themeEditBlocker`). Answers are to the name, so a different one clears other members' answers and deals them the card again. Fixing a typo (`isSameThemeName`) or changing the pitch keeps them.
- **Staying current:** both apps ask again every 30 seconds while the screen is in view, and when it comes back into view (`useLiveRefresh` on the web, `live: true` on a mobile `useOperationQuery`). `syncDeck` never takes away the top card because of someone else's change. On the web that's one `themes.list` call, and the page re-renders only if the answer changed.
- **Privacy:** the API sends totals and the viewer's own answer, never anyone else's.
- **Clients:** both apps keep a sitting's state (queue, undo) with the `DeckState` functions. Installed apps older than the deck still call `themes.toggleUpvote`.

## Keeping the mobile app in step

The website and the app share data, rules and permissions, but each draws its own screens. So a feature can work on the website, and even be in the API, with no way to reach it in the app. Scheduling a meeting was like that: `meetings.list` told the app who may schedule, and the app had no button.

`apps/mobile/parity.json` lists every website feature the app lacks, with the reason. `scripts/mobile-parity.test.ts` (part of `npm run test:run`) compares it with the code and fails when:

- an operation, server action, route handler or page is on the website, and neither in the app nor in the file;
- the app calls an operation, but no file that imports it sets one of its input fields (listed as `meetings.create book`);
- a line is out of date, because the app has the feature now or the website no longer does.

An operation counts as in the app when `apps/mobile/src` imports its contract, and a page when `screens` names its screen. The test can't tell whether anything opens that code, whether a button is easy to find or shows at the right time, or whether a screen shows everything its web page does: check that in the Simulator. Nor does it see workarounds. Admins used to set an upcoming meeting's book on the website by logging a "past" meeting with a future date; no operation said so, so nothing flagged it. When people rely on a workaround, make it a real feature.

## Adding a feature

1. Schema change? Follow the database-migrations skill, then `npm run db:types`.
2. Put queries and writes in the matching `server/<domain>.ts`, or add a domain module. Map rows to camelCase DTOs there and export the DTO type.
3. Pure rules (phases, validation, scoring) go in `packages/core/` with unit tests. Example: `packages/core/meeting-schedule.ts` is the only place that decides whether nominations or voting are open.
4. Reads for a page: call the query from the page. Mutations (and reads a client component needs): add an operation as above, in the domain's `packages/contract/`, `apps/web/server/operations/` and `apps/web/app/actions/` files.
5. Add it to the mobile app too, or list it in `apps/mobile/parity.json` (see above).
6. Components `import type` DTOs from `apps/web/server/`. Call operations with `useAction` (`apps/web/hooks/use-action.ts`), which tracks pending (through the follow-up refresh) and error state and refreshes server data on success. Use `useDebouncedSearch` for search-as-you-type. Prefer loading data in the page (e.g. a `?year=` param) over fetching in effects.

## Data access

- The client is `createAdminClient()` / `Db` from `apps/web/server/db.ts`, typed by the generated `apps/web/server/database.types.ts`. Joins in `select()` strings are typed too, so don't cast query results. A type that looks wrong means the select or the schema is wrong.
- The service-role key bypasses RLS (there are no policies), so authorization is always in code: `requireMember` / `requireAdmin` / `isSuperAdmin` in `apps/web/server/authz.ts`.
- Writes spanning rows that must change together go through Postgres functions (`db.rpc`), which re-check their preconditions atomically.

## Speed

What a reader waits for is mostly trips to the database, one after another. The My ranking page once made six: three of them checked the same membership.

- **Ask for everything at once.** Send queries together with `Promise.all`, or join in the `select()`. For data any member may see, `loadForMember` (`apps/web/server/authz.ts`) reads while it checks membership, and always refuses a non-member. Writes, and reads only admins may see, still check first.
- **Never query per row.** The year in review once sent three queries per meeting.
- **Share lookups.** Wrap a query that a layout and its page both need in React's `cache()`, and pass it `ctx.viewer`. This works on pages only, not for `/api/v1` or MCP.
- **The budget.** `apps/web/test/query-budget.test.ts` runs every page and query operation on sample data and checks how many rounds of queries each one takes. It fails when a number changes, when more rows mean more queries, or when a new page or operation has no budget. It finds async components in what a page returns, but not ones that only appear inside a non-async component.
- **Browser cache.** A page visited in the last 30 seconds shows again without a request (`staleTimes` in `apps/web/next.config.ts`), so another member's change can take that long to appear. The reader's own changes clear it, as long as the write invalidates its keys.

## Code quality checks

`npm run check` and CI's Lint job run these. A lint error for a banned pattern names the helper to use:

- **ESLint** (`eslint.config.mjs`) uses type information to catch promises nobody awaits, `switch`es that miss a case, and deprecated APIs. It also limits how long and how branchy a function or file can be. When you hit a limit, split the code. Lower the limits when the largest offender goes; don't raise them.
- **knip** (`npm run knip`, `knip.config.ts`) finds files, exports and dependencies nothing uses. A test counts as a use.

To stop a pattern from coming back, add the helper, replace every copy, then add a `no-restricted-syntax` rule naming the helper. `count(n, "book")` in `packages/core/plural.ts` is an example.

## Tests

- Unit tests sit next to the code (`*.test.ts`) and run offline with `npm run test:run`. `apps/web/server/` tests use the chainable fake in `apps/web/test/fake-db.ts`.
- `*.integration.test.ts` hit live APIs (`npm run test:integration`).
- `apps/web/e2e/` holds Playwright smoke specs that only read seed data. `accessibility.spec.ts` runs axe (WCAG 2.2 A and AA) on each main page and some dialogs; add a new page or dialog to its list.
