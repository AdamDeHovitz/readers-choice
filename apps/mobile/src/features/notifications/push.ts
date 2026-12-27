import type { PermissionState } from "./push.types";

/** Notifications come from Apple, so only the iPhone app has them for now. */
export const pushAvailable = false;

export async function getPermission(): Promise<PermissionState> {
  return "denied";
}

export async function requestPermission(): Promise<PermissionState> {
  return "denied";
}

export async function getPushToken(): Promise<string> {
  throw new Error("Notifications are unavailable on this platform.");
}

export async function stopPushes(): Promise<void> {}

export function onPushReceived(_listener: (data: unknown) => void): () => void {
  return () => {};
}

export function useTappedPush(): { data?: unknown } | null {
  return null;
}

export function clearTappedPush(): void {}
