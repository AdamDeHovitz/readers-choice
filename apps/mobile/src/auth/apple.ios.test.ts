import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAppleCredential } from "./apple.ios";

const { signInAsync } = vi.hoisted(() => ({ signInAsync: vi.fn() }));
vi.mock("expo", () => ({ isRunningInExpoGo: () => false }));
vi.mock("expo-apple-authentication", () => ({
  signInAsync,
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

describe("getAppleCredential", () => {
  beforeEach(() => signInAsync.mockReset());

  it("passes on the code, and the name when Apple gives one", async () => {
    signInAsync.mockResolvedValueOnce({
      authorizationCode: "c1",
      fullName: { givenName: "Bob", familyName: "Lee" },
    });
    expect(await getAppleCredential()).toEqual({
      authorizationCode: "c1",
      name: "Bob Lee",
    });
    signInAsync.mockResolvedValueOnce({
      authorizationCode: "c2",
      fullName: { givenName: null, familyName: null },
    });
    expect(await getAppleCredential()).toEqual({ authorizationCode: "c2" });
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
