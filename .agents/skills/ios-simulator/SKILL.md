---
name: ios-simulator
description: Build and drive the Readers' Choice iPhone app in the iOS Simulator with Xcode, take screenshots, tap through flows, and debug TestFlight-only bugs. Use for changes under apps/mobile, for native modules or app.config.ts, when something works in Expo Go but not in TestFlight, or to compare the app with the website.
---

# Run the iPhone app in the Simulator

`scripts/ios-sim.sh` runs a Release build: the same kind of build TestFlight gets, with the JavaScript bundled in.

## Which way to run the app

| You changed                                    | Run                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| A screen, and want fast reloads                | `npm run start -w @readers-choice/mobile` (Expo Go; no native modules) |
| JavaScript, to check as it will ship           | `scripts/ios-sim.sh js`                                                |
| `app.config.ts`, a native package, or the icon | `scripts/ios-sim.sh build`                                             |

Expo Go hides problems. Google sign-in was missing from TestFlight build 5 because a check for Expo Go was also true in store builds (#125). Neither Expo Go nor the unit tests showed it; a Release build did at once.

## Set up once

1. Install Xcode, then `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` and `xcodebuild -downloadPlatform iOS`.
2. `brew install cocoapods`

## Run it

```bash
npm run dev:local          # the local site, in another terminal (see the verify-locally skill)
scripts/ios-sim.sh build   # first time, and after native changes
scripts/ios-sim.sh js      # after JavaScript changes
scripts/ios-sim.sh shot /tmp/home.png
```

- The app calls the local site. For production, set `EXPO_PUBLIC_API_URL=https://readers-choice.dehovitz.com`; you're then acting on real data.
- The Google button needs `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` for **`build`** (it also sets the URL scheme) and for `js`. The value is public: `cd apps/mobile && npx eas-cli env:list --environment production`. Stop at Google's page; only a person can enter their password.

## Notifications

Run `npm run push:fake` beside `npm run dev:local`. The app registers with it instead of Expo, and it shows what the site sends in the Simulator. Changing something as another user, such as with `scripts/api-as.sh`, sends one. To see iOS's question again, uninstall the app: `xcrun simctl uninstall booted com.dehovitz.readerschoiceapp`.

## Tap through a flow

```bash
scripts/ios-sim.sh test scripts/ios-ui-test/Schedule.swift
```

Write flows like `Schedule.swift`: subclass `AppTestCase` (`scripts/ios-ui-test/App.swift`), which has `signIn`, `tap`, `expect` and `shot`. Elements are found by accessibility label, so a control you can't find is probably one VoiceOver can't either. Screenshots go to the folder the command prints, or to `SHOTS`. Keep a flow only if it's worth rerunning, and have it undo what it writes.

iOS's strong-password offer swallows a test's typing in a new-password field. Turn it off once in your Simulator: `xcrun simctl spawn "$SIM" defaults write com.apple.WebUI AutoFillPasswords -bool NO`.

To compare with the website, screenshot the same page with Playwright at 402×874 as the same seed user.

## Look inside a TestFlight build

Get the build's `.ipa` URL from `npx eas-cli build:list` (in `apps/mobile`), then download and unzip it:

- `Payload/ReadersChoice.app/main.jsbundle`: `grep -a` it for text or `EXPO_PUBLIC_` values that were inlined at build time.
- `EXConstants.bundle/app.config`: the config the app sees at runtime.
- `Info.plist`: bundle ID, build number, URL schemes (`plutil -p`).

Code merged to `main` doesn't reach phones by itself: it takes an update or a new build ("Get a change onto phones" in `apps/mobile/README.md`). So a phone may be running newer JavaScript than its build contains.
