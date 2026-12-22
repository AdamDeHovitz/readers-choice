import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { isRunningInExpoGo } = vi.hoisted(() => ({
  isRunningInExpoGo: vi.fn<() => boolean>(),
}));
vi.mock("expo", () => ({ isRunningInExpoGo }));
// What a TestFlight build reports: the app config, not null.
vi.mock("expo-constants", () => ({
  default: { expoGoConfig: { name: "Readers' Choice" } },
}));

async function available() {
  return (await import("./google.ios")).googleSignInAvailable;
}

describe("googleSignInAvailable on iOS", () => {
  beforeEach(() => {
    vi.resetModules();
    isRunningInExpoGo.mockReturnValue(false);
    vi.stubEnv("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID", "id.example.test");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is on in a store build with a client ID", async () => {
    expect(await available()).toBe(true);
  });

  it("is off in Expo Go, which lacks the native module", async () => {
    isRunningInExpoGo.mockReturnValue(true);
    expect(await available()).toBe(false);
  });

  it("is off without a client ID", async () => {
    vi.stubEnv("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID", "");
    expect(await available()).toBe(false);
  });
});
