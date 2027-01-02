# Readers' Choice mobile app

The Expo (React Native) app for iOS, and later Android. It's a client of the
website: it reads and writes through the same operations, over
`POST /api/v1/<operation>`, and shares `@readers-choice/contract` (operation
schemas and types), `@readers-choice/core` (pure logic) and
`@readers-choice/tokens` (colors and type) with the web. See
`docs/architecture.md` for the layers and #75 for the plan.

## Run it

From the repo root (npm workspaces; Node 22, see `.nvmrc`):

```bash
npm install
npm run start -w @readers-choice/mobile      # Expo dev server; press i for the iOS Simulator, w for web
```

- **iOS Simulator** needs Xcode selected as the developer directory
  (`sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`) and an iOS
  simulator runtime (`xcodebuild -downloadPlatform iOS`).
- **The app as TestFlight ships it** (Release build, native modules, no Expo Go):
  `scripts/ios-sim.sh build`; see the `ios-simulator` skill.
- **A real iPhone:** install Expo Go and scan the QR code the dev server prints.

The app talks to production (`https://readers-choice.dehovitz.com`) unless
you point it elsewhere. Against the local stack and seed users:

```bash
npm run dev:local   # website + API; prints its address (another port in a git worktree)
EXPO_PUBLIC_API_URL=http://localhost:3000 npm run start -w @readers-choice/mobile
```

Sign in as `bob@example.test` / `password123` (see the verify-locally skill).
From a phone, use your computer's LAN address instead of `localhost`.

## Check it

```bash
npm run check                                      # repo-wide; covers this app
npm run export:ios -w @readers-choice/mobile       # bundle for iOS (CI's Mobile job)
npm run doctor -w @readers-choice/mobile           # dependency versions vs the latest Expo SDK release (weekly in CI: expo-health.yml)
```

## Get a change onto phones

Merging to `main` deploys the website, not the app. From an up-to-date `main`,
this says whether the app change can go out as an update or needs a build:

```bash
npm ci && scripts/mobile-update.sh check
```

Screens, wording and logic can go out as an update. Native packages, the Expo
SDK, the icon and most of `app.config.ts` need a build.

### Ship an update without a build

```bash
scripts/mobile-update.sh publish "Fix the date on the meeting screen"
```

This skips Apple's review and reaches everyone on the builds it lists. Phones
download it the first time the app opens and show it the second. Test first with
`scripts/ios-sim.sh js`, and let the website deploy if the app needs it.

**To undo a bad update,** pass its group ID. Without one, the command asks which
update to send, and picking the bad one sends it again.

```bash
cd apps/mobile
npx eas-cli update:list --branch production   # the newest is the bad one
npx eas-cli update:rollback <group ID>
```

### Queue a change that needs a build

Once `main` has native code that no build has, updates from `main` reach nobody.
So native changes wait in the `next-build` branch, and `main` stays free to send
updates. `scripts/native-change.sh` says whether your branch has one, and CI's
Native code job fails a PR into `main` that does.

1. Put whatever doesn't need the build, such as website and API changes, in its
   own PR into `main`. Nothing in `next-build` is live until the build.
2. Open the native PR into `next-build`: `gh pr create --base next-build`, or
   `gh pr edit <pr> --base next-build`. Changing the
   base doesn't rerun CI, so push a commit after. Merge it like any other PR.

`next-build` exists only while something is waiting. If it doesn't, start it from
`main`, and once your change is merged into it, open its draft PR into `main`,
which shows what's queued:

```bash
git push origin origin/main:refs/heads/next-build
gh pr create --draft --base main --head next-build --title "chore: next iPhone build"
```

Bring `main` into it with a merge commit pushed straight to `next-build`, at least
before shipping.

### Ship a build

Expo's Free plan allows 15 iOS builds a month, so batch native changes and test
with `scripts/ios-sim.sh build`, which is free. `npx eas-cli build:list` shows
what's been used.

1. See what's waiting: `scripts/mobile-build.sh queue`. Merge or close the open
   PRs it lists.
2. If Apple has approved the current `version` in `app.config.ts`, raise it in
   `next-build`. Build numbers go up by themselves.
3. Publish any app updates `main` still owes people on the current build. After
   the next step, updates only reach the new one.
4. Merge `main` into `next-build`, then mark the `next-build` PR ready and merge
   it. That deletes the branch, which marks the queue as empty.
5. From an up-to-date `main`, build and upload. This refuses to run while
   anything is still queued:

   ```bash
   scripts/mobile-build.sh build
   ```

6. Install it from TestFlight. To release it, add the version in App Store
   Connect under Distribution, choose the build and submit it for review.

### Google sign-in

The app's OAuth client ID (type iOS, bundle ID `com.dehovitz.readerschoiceapp`)
is public and set in two places: `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in Expo's
production environment, and `GOOGLE_MOBILE_CLIENT_IDS` on the website, which
must list it to accept the app's sign-ins. It needs a native build; to test it
locally, see the `ios-simulator` skill.

### Links that open the app

Invite links (`https://readers-choice.dehovitz.com/join/<code>`) open the app
when it's installed. The app claims them with `associatedDomains` in
`app.config.ts`; the website agrees in
`apps/web/app/.well-known/apple-app-site-association/route.ts`, which names the
Apple team and bundle ID. Both must be live, and the build's provisioning
profile must include Associated Domains. EAS turns that on in a build where
you're signed in to Apple; if a build fails on that entitlement, turn it on for
the App ID in Apple's developer portal and build again.

In Safari, every page of the website also shows Apple's Smart App Banner, which
offers the app or opens it (`apps/web/lib/app-banner.ts`). On an invite, and on
the sign-in page an invite leads to, it opens that invite.

The same pairing lets iOS suggest and save passwords for the website in the app
(`webcredentials`).

The Simulator can't check the website's side. Test the rest with the app's own
scheme: `xcrun simctl openurl booted readerschoice://join/<code>`.

## Notifications

`src/features/notifications/` (see "Notifications" in `docs/architecture.md`).
Store builds need an Apple push key on the Expo project: `eas build` offers to
make one, or run `npx eas-cli credentials`. Without it Expo refuses every send.

## Layout

```
app.config.ts      app name, bundle id (com.dehovitz.readerschoiceapp), plugins
assets/            icon and splash, rendered from apps/web/app/icon.svg by
                   scripts/render-mobile-assets.mjs (rerun it when the icon changes)
src/app/           screens (Expo Router: one file per route)
                   (auth)/ signed-out screens, (app)/ signed-in screens; the
                   root layout's Stack.Protected guards pick one set
src/auth/          the session: sign-in, token refresh, sign-out (session.ts,
                   plain TypeScript with unit tests), keychain storage, useSession()
src/api/           where the API lives (EXPO_PUBLIC_API_URL), the query cache, and
                   useOperationQuery / useOperationMutation
src/features/      UI for one domain (clubs/, themes/, …), used by its screens
src/components/    shared UI built on the theme: Text, Screen, …
src/theme/         @readers-choice/tokens adapted for React Native: fonts, spacing, type
```

## What the app doesn't do yet

`parity.json` lists every website feature the app lacks: `missing` ones to
build, and `webOnly` ones that will stay on the website. A test keeps it true,
so when you add a feature here, delete its line. See "Keeping the mobile app in
step" in `docs/architecture.md`.

## Conventions

- **Colors and type come from `@/theme`**, which reads `@readers-choice/tokens`.
  Don't hard-code hex values or font names, and use `Text` from
  `@/components/text`, not React Native's `Text` (it defaults to the system font).
- **Rules shared with the website live in `packages/core`**, not in a screen.
  The themes ballot and shelf (`themeBallot`, `themeShelf`), meeting phases
  and their labels (`meeting-schedule.ts`), date formats (`formatDate`), and
  the book details line (`bookMetaLine`) are used by both apps, so they can't
  drift. Book descriptions are HTML from outside sources: show them with
  `descriptionToPlainText`, never as markup.
- **Each tab has its own stack.** `(app)/_layout.tsx` is iOS's own tab bar
  (My clubs, Browse, Settings, as on the website); a tab's `_layout.tsx` lists
  its screens. Everything inside a club goes in the `(clubs)` tab. Scrolling
  screens set `contentInsetAdjustmentBehavior="automatic"`, so the last row
  clears the tab bar.
- **Push to go deeper; use a sheet for a short task.** Joining a club is a
  sheet (`sheetOptions` in `src/theme/stack-options.ts`), and a long form like
  Schedule a meeting is a full modal with Cancel in its header
  (`formOptions`). Header buttons are native bar items
  (`unstable_headerRightItems`): VoiceOver can't reach a custom view there.
- **Tappable cards and rows that open a screen use `PressableLink`**
  (`@/components/pressable-link`), not `<Link asChild><Pressable>`: on the
  web build, Link drops the Pressable's style function and the surface loses
  its background and padding.
- **Icons come from `@/components/icon`** (Ionicons, imported from its own
  entry point so only its font is bundled). Label the control, not the icon.
- **Swipes use Gesture Handler and Reanimated**, as in
  `src/features/themes/swipe-card.tsx`. Always offer a button that does the
  same, and set `failOffsetY` so the page still scrolls.
- **Confirm destructive actions with `confirm()`** (`@/lib/confirm`): a native
  dialog on iOS, the browser's on the web build (React Native Web's `Alert`
  does nothing).
- **Fonts:** React Native selects a font file by family name, so each weight is
  its own family (`fontFamily.bodyBold`, not `fontWeight: "700"`), and so are
  italics (`fontFamily.bodyItalic`). Import each one from its
  own `@expo-google-fonts/<font>/<weight>` entry point, so only those in use
  are bundled.
- **Screens read with `useOperationQuery(contract, input)` and write with
  `useOperationMutation(contract)`** (`@/api/queries`). Queries are cached under
  their contract's `cacheKey`; a mutation refetches the keys the server reports
  stale, so screens stay in step without manual refreshes. The cache is cleared
  on sign-out.
- **Under the hooks, `sessions.call(contract, input)`** (`@/auth`). It
  adds the access token and refreshes it when needed, including the one-at-a-time
  rule the server requires (see `src/auth/session.ts`).
- **Logic that isn't UI goes in plain TypeScript modules with tests**
  (`*.test.ts`, run by `npm run test:run` as the `mobile` project). Keep React
  Native imports out of them so they run under Vitest.
- **Data comes only from `/api/v1`.** ESLint stops this app from importing the
  website's code, the database client, `server-only` or Node built-ins.
- **Versions follow the Expo SDK** (`npm run doctor`). The one exception is
  React: it's pinned to the web's version (`expo.install.exclude` in
  `package.json`), because two copies of React in one workspace break hooks.
