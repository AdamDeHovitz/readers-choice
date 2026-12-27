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

Merging to `main` deploys the website, but not the app. The app's changes reach
phones in one of two ways:

| You changed                                                                              | Ship                                         | Apple's review | Reaches                                            |
| ---------------------------------------------------------------------------------------- | -------------------------------------------- | -------------- | -------------------------------------------------- |
| Screens, wording, logic, styles, images they show                                        | [An update](#ship-an-update-without-a-build) | No             | Phones that have the app, after they open it twice |
| A native package, the Expo SDK, the icon, splash screen, permissions, or `app.config.ts` | [A build](#ship-a-build)                     | Yes            | People who install the new version                 |

Not sure? `scripts/mobile-update.sh check` tells you, on any branch. It changes
nothing.

Builds 1.0.0 (1) and (2) predate updates and can't receive them. The first
version that can is 1.0.1.

### Ship an update without a build

1. Merge the change, and wait for the website to deploy if the app needs
   something new from it.
2. From an up-to-date `main`, with no local changes:

   ```bash
   npm ci   # so check sees main's packages; publish runs it again
   scripts/mobile-update.sh check
   scripts/mobile-update.sh publish "Fix the date on the meeting screen"
   ```

3. See it on your phone: close the app fully (swipe it away in the app
   switcher), open it, wait a few seconds, then close and open it again. The
   first opening downloads the update; the second shows it.

An update goes to everyone at once, so test with `scripts/ios-sim.sh js` first.
Apple allows updates that fix or improve the app, not ones that change what it's
for. Save anything a reviewer would want to see for a build.

**Ship urgent fixes before merging native changes.** Once a native change is on
`main`, updates from `main` reach only people on a build that has it. If that
build is still in review, people using the App Store version get nothing.
`check` and `publish` list the builds an update reaches.

**If an update is bad,** undo it. List the updates, and copy the group ID of the
newest one, which is the bad one:

```bash
cd apps/mobile
npx eas-cli update:list --branch production
npx eas-cli update:rollback <group ID>
```

That sends out the update before it again, or, if there wasn't one, the version
inside the build. Include the ID: without it, the command asks which update to
send out, and choosing the bad one sends it again.

Phones get the rollback the way they get an update: after opening the app twice.

**If `check` says it needs a build** and you didn't expect that, run the
`fingerprint:compare` command it prints. The app only accepts updates made for
the exact native code it was built with, identified by a fingerprint. That's
what stops an update from calling a native module the phone doesn't have.
A few files count as native though they don't look it: `packages/tokens`
(the splash screen's color comes from there), and `scripts` in
`apps/mobile/package.json`.

### Ship a build

1. Test it with `scripts/ios-sim.sh build`. That makes a Release build on your
   Mac and uses no Expo quota.
2. If Apple has already approved the current `version` in `app.config.ts`, raise
   it (1.0.1 to 1.0.2) and merge. Build numbers go up by themselves.
3. Build and send it to App Store Connect, from this directory:

   ```bash
   cd apps/mobile
   npx eas-cli build --platform ios --profile production
   npx eas-cli submit --platform ios --profile production --latest
   ```

4. In App Store Connect, it appears under TestFlight after a few minutes.
   Internal testers can install it right away. To release it, add the version
   under Distribution, choose the build and submit it for review.

Uploading a build doesn't disturb one that's in review.

Expo's Free plan allows 15 iOS and 15 Android builds a month, then blocks new
ones until the 1st. Updates don't count. So:

- Batch native changes into one build, not one per PR.
- Check what's been used: `npx eas-cli build:list --platform ios`.
- Nothing in this repo starts a build or publishes an update automatically.
  Keep it that way: agents do either only when asked, and
  `.claude/settings.json` makes Claude Code ask first.

### Accounts and Google sign-in

The app ships from Apple team `83GM83W25W`, App Store Connect app `6852547996`
and Expo project `@adehovitz/readers-choice`. Earlier TestFlight builds came
from another team under other bundle IDs; those apps are retired.

To enable Google sign-in, create an OAuth client of type **iOS** in the
website's Google Cloud project for bundle ID `com.dehovitz.readerschoiceapp`.
Set its client ID as the plaintext `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in the
Expo production environment. Add the same client ID to the website's
`GOOGLE_MOBILE_CLIENT_IDS` (comma-separated) and redeploy the website so it
accepts the app's Google ID tokens. The client ID is public. No Google client
secret belongs in the app.

Google sign-in requires a native iOS build. For local development, set
`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, then run `npx expo prebuild --platform ios`
and `npx expo run:ios` from `apps/mobile`.

### Links that open the app

Invite links (`https://readers-choice.dehovitz.com/join/<code>`) open the app
when it's installed. The app claims them with `associatedDomains` in
`app.config.ts`; the website agrees in
`apps/web/app/.well-known/apple-app-site-association/route.ts`, which names the
Apple team and bundle ID. Both must be live, and the build's provisioning
profile must include Associated Domains. EAS turns that on in a build where
you're signed in to Apple; if a build fails on that entitlement, turn it on for
the App ID in Apple's developer portal and build again.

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
  Schedule a meeting is a full `modal`. Header buttons are native bar items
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
  its own family (`fontFamily.bodyBold`, not `fontWeight: "700"`). Import each
  weight from its own `@expo-google-fonts/<font>/<weight>` entry point, so
  only the weights in use are bundled.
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
