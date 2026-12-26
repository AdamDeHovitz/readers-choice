import type { AppleCredential } from "./apple.ios";

export const appleSignInAvailable = false;

export async function forgetAppleName(): Promise<void> {}

export async function getAppleCredential(): Promise<AppleCredential | null> {
  throw new Error("Apple sign-in is unavailable on this platform.");
}
