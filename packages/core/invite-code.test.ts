import { describe, it, expect } from "vitest";
import {
  inviteCodeFrom,
  inviteUrl,
  isWellFormedInviteCode,
} from "./invite-code";

describe("isWellFormedInviteCode", () => {
  it("accepts legacy 8-character codes", () => {
    expect(isWellFormedInviteCode("ab12cd34")).toBe(true);
  });

  it("rejects malformed input", () => {
    expect(isWellFormedInviteCode("")).toBe(false);
    expect(isWellFormedInviteCode("abc")).toBe(false);
    expect(isWellFormedInviteCode("a".repeat(65))).toBe(false);
    expect(isWellFormedInviteCode("abc/def%20")).toBe(false);
    expect(isWellFormedInviteCode(undefined)).toBe(false);
    expect(isWellFormedInviteCode(12345678)).toBe(false);
  });
});

describe("inviteCodeFrom", () => {
  it("reads back the code from a link the website makes", () => {
    const url = inviteUrl("https://example.test", "seedInviteCode00000000");
    expect(url).toBe("https://example.test/join/seedInviteCode00000000");
    expect(inviteCodeFrom(url)).toBe("seedInviteCode00000000");
  });

  it("reads the app's own scheme, a bare path, and a link with a query", () => {
    expect(inviteCodeFrom("readerschoice://join/ab12cd34")).toBe("ab12cd34");
    expect(inviteCodeFrom("/join/ab12cd34")).toBe("ab12cd34");
    expect(inviteCodeFrom("https://x.test/join/ab12cd34?utm=1#a")).toBe(
      "ab12cd34"
    );
  });

  it("ignores anything else", () => {
    expect(inviteCodeFrom("https://x.test/")).toBeNull();
    expect(inviteCodeFrom("https://x.test/join/")).toBeNull();
    expect(inviteCodeFrom("https://x.test/rejoin/ab12cd34")).toBeNull();
    expect(inviteCodeFrom("https://x.test/join/no%20good")).toBeNull();
  });
});
