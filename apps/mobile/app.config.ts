import type { ExpoConfig } from "expo/config";
import { colors } from "@readers-choice/tokens";

const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const easProjectId = "f93d34e6-4fb4-4961-8ad1-4a0d9e986806";
const googleIosUrlScheme = googleIosClientId?.split(".").reverse().join(".");

/**
 * The Readers' Choice iOS (and later Android) app. It talks to the website's
 * API (/api/v1, see docs/architecture.md); EXPO_PUBLIC_API_URL points it at a
 * local server during development.
 */
const config: ExpoConfig = {
  name: "Readers' Choice",
  slug: "readers-choice",
  owner: "adehovitz",
  version: "1.0.1",
  scheme: "readerschoice",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  ios: {
    bundleIdentifier: "com.dehovitz.readerschoiceapp",
    supportsTablet: false,
    usesAppleSignIn: true,
    // Invite links (/join/<code>) open the app, and passwords saved for the
    // website fill in here (and the reverse). The website agrees in
    // apps/web/app/.well-known/apple-app-site-association.
    associatedDomains: [
      "applinks:readers-choice.dehovitz.com",
      "webcredentials:readers-choice.dehovitz.com",
    ],
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: "com.dehovitz.readerschoiceapp",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: colors.primary,
    },
  },
  web: { output: "single", favicon: "./assets/favicon.png" },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-notifications",
    ...(googleIosUrlScheme
      ? [
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: googleIosUrlScheme },
          ] satisfies [string, { iosUrlScheme: string }],
        ]
      : []),
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        backgroundColor: colors.background,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: { eas: { projectId: easProjectId } },
  // Over-the-air updates (README, "Ship an update without a build"). The
  // runtime version is a hash of everything native, so an update can't reach
  // a build that lacks a native module it needs.
  updates: { url: `https://u.expo.dev/${easProjectId}` },
  runtimeVersion: { policy: "fingerprint" },
};

export default config;
