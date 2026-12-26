import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAppleName, getAppleCredential } from "./apple.ios";

const { signInAsync, store } = vi.hoisted(() => ({
  signInAsync: vi.fn(),
  store: new Map<string, string>(),
}));
vi.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => store.get(key) ?? null,
  setItemAsync: async (key: string, value: string) =>
    void store.set(key, value),
  deleteItemAsync: async (key: string) => void store.delete(key),
}));
vi.mock("expo", () => ({ isRunningInExpoGo: () => false }));
vi.mock("expo-apple-authentication", () => ({
  signInAsync,
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

describe("getAppleCredential", () => {
  beforeEach(() => {
    signInAsync.mockReset();
    store.clear();
  });

  const answer = (user: string, givenName: string | null) =>
    signInAsync.mockResolvedValueOnce({
      user,
      authorizationCode: "code",
      fullName: { givenName, familyName: givenName && "Lee" },
    });

  it("passes on the code and name, and the name again if that try failed", async () => {
    answer("a-1", "Bob");
    const first = await getAppleCredential();
    expect(first).toEqual({ authorizationCode: "code", name: "Bob Lee" });
    answer("a-1", null);
    expect(await getAppleCredential()).toEqual(first);
  });

  it("never uses a kept name for someone else, or after signing in", async () => {
    answer("a-1", "Bob");
    await getAppleCredential();
    answer("a-2", null);
    expect(await getAppleCredential()).toEqual({ authorizationCode: "code" });
    await forgetAppleName();
    answer("a-1", null);
    expect(await getAppleCredential()).toEqual({ authorizationCode: "code" });
  });

  it("is null when the person closes the sheet, and throws otherwise", async () => {
    signInAsync.mockRejectedValueOnce({ code: "ERR_REQUEST_CANCELED" });
    expect(await getAppleCredential()).toBeNull();
    signInAsync.mockRejectedValueOnce({ code: "ERR_REQUEST_FAILED" });
    await expect(getAppleCredential()).rejects.toEqual({
      code: "ERR_REQUEST_FAILED",
    });
  });
});
