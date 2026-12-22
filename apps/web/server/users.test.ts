import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { upsertGoogleAccount } from "./users";

const profile = {
  email: "bob@example.test",
  name: "Bob",
  image: null,
  googleId: "g-1",
};
const account = (googleId: string | null) => ({
  data: {
    id: "u1",
    email: profile.email,
    name: "Bob",
    avatar_url: null,
    google_id: googleId,
    password_hash: googleId ? null : "hash",
  },
});

describe("upsertGoogleAccount", () => {
  it("drops the password, then ends its sessions, then links Google", async () => {
    const { db, calls } = fakeDb([account(null), {}, {}, {}, {}]);
    await upsertGoogleAccount(db, profile);
    expect(calls.slice(1).map(([table, change]) => [table, change])).toEqual([
      ['from("users")', 'update({"password_hash":null})'],
      ['from("mobile_sessions")', expect.stringContaining("revoked_at")],
      ['from("oauth_grants")', expect.stringContaining("revoked_at")],
      ['from("users")', expect.stringContaining('"google_id":"g-1"')],
    ]);
  });

  it("doesn't link when sessions couldn't be ended, so a retry redoes it", async () => {
    const error = { message: "down" };
    const { db, calls } = fakeDb([account(null), {}, { error }]);
    await expect(upsertGoogleAccount(db, profile)).rejects.toBe(error);
    expect(calls.flat().join()).not.toContain("g-1");
  });

  it("leaves sessions alone for an account that's already linked", async () => {
    const { db, calls } = fakeDb([account("g-1"), {}]);
    await upsertGoogleAccount(db, profile);
    expect(calls).toHaveLength(2);
  });

  it("refuses an email linked to a different Google account", async () => {
    const { db, calls } = fakeDb([account("g-other")]);
    await expect(upsertGoogleAccount(db, profile)).rejects.toThrow(
      "already linked"
    );
    expect(calls).toHaveLength(1);
  });
});
