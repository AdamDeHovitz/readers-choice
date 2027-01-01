import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { deleteAccount, signedInUserId, upsertGoogleAccount } from "./users";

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
    apple_id: null,
    password_hash: googleId ? null : "hash",
  },
});

describe("deleteAccount", () => {
  it("tries once more after a deadlock", async () => {
    const deadlock = { error: { code: "40P01" } };
    const { db, calls } = fakeDb([deadlock, {}]);
    await deleteAccount(db, "u1");
    expect(calls).toHaveLength(2);
    await expect(
      deleteAccount(fakeDb([deadlock, deadlock]).db, "u1")
    ).rejects.toEqual(deadlock.error);
  });
});

describe("upsertGoogleAccount", () => {
  it("drops the password, then ends its sessions, then links Google", async () => {
    const { db, calls } = fakeDb([account(null), {}, {}, {}, {}, {}]);
    await upsertGoogleAccount(db, profile);
    expect(calls.slice(1).map(([table, change]) => [table, change])).toEqual([
      [
        'from("users")',
        expect.stringContaining('"password_hash":null,"sessions_valid_after"'),
      ],
      ['from("oauth_authorization_codes")', "delete()"],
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

  it("doesn't bring back a name a super admin removed", async () => {
    const linked = account("g-1").data;
    const { db, calls } = fakeDb([
      { data: { ...linked, profile_removed_at: "2026-12-26T00:00:00Z" } },
      {},
    ]);
    await upsertGoogleAccount(db, profile);
    expect(calls[1]?.[1]).toBe(
      'update({"google_id":"g-1","email_unverified":false})'
    );
  });

  it("refuses an email linked to a different Google account", async () => {
    const { db, calls } = fakeDb([account("g-other")]);
    await expect(upsertGoogleAccount(db, profile)).rejects.toThrow(
      "already linked"
    );
    expect(calls).toHaveLength(1);
  });
});

describe("signedInUserId", () => {
  it("uses the id a password or demo sign-in already found", async () => {
    const { db, calls } = fakeDb([]);
    const user = { id: "u1", email: profile.email };
    expect(await signedInUserId(db, user, { type: "credentials" })).toBe("u1");
    expect(calls).toHaveLength(0);
  });

  it("looks a Google user up by email, not by NextAuth's random id", async () => {
    const { db } = fakeDb([account("g-1")]);
    const user = { id: "random", email: profile.email };
    expect(await signedInUserId(db, user, { type: "oidc" })).toBe("u1");
  });

  it("is null when a Google user has no account", async () => {
    const { db } = fakeDb([{ data: null }]);
    const user = { id: "random", email: profile.email };
    expect(await signedInUserId(db, user, { type: "oidc" })).toBeNull();
  });
});
