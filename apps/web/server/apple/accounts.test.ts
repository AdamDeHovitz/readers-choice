import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const { revokeAppleToken } = vi.hoisted(() => ({ revokeAppleToken: vi.fn() }));
vi.mock("./client", () => ({ revokeAppleToken }));

import { revokeAppleTokens, signInWithApple } from "./accounts";

const signIn = {
  appleId: "a-1",
  email: "Bob@Example.test",
  name: "Robert",
  clientId: "web",
  refreshToken: "r-1",
};
const bob = { id: "u1", name: "Bob", email: "bob@example.test" };
const row = (extra: object) => ({
  data: {
    ...bob,
    avatar_url: null,
    google_id: null,
    apple_id: null,
    password_hash: null,
    ...extra,
  },
});
const none = { data: null };

describe("signInWithApple", () => {
  it("finds a returning person by Apple id, whatever their email is now", async () => {
    const { db, calls } = fakeDb([{ data: bob }, {}]);
    expect(await signInWithApple(db, { ...signIn, email: null })).toEqual(bob);
    expect(calls[0]).toContain('eq("apple_id", "a-1")');
    expect(calls[1].join()).toContain(
      '"user_id":"u1","client_id":"web","refresh_token":"r-1"'
    );
  });

  it("links a password account only after ending what the password started", async () => {
    const { db, calls } = fakeDb([
      none,
      row({ password_hash: "hash" }),
      {},
      {},
      {},
      {},
      {},
      {},
    ]);
    expect(await signInWithApple(db, signIn)).toEqual(bob);
    expect(calls.slice(2, 7).map(([table, change]) => [table, change])).toEqual(
      [
        [
          'from("users")',
          expect.stringContaining(
            '"password_hash":null,"sessions_valid_after"'
          ),
        ],
        ['from("oauth_authorization_codes")', "delete()"],
        ['from("mobile_sessions")', expect.stringContaining("revoked_at")],
        ['from("oauth_grants")', expect.stringContaining("revoked_at")],
        [
          'from("users")',
          'update({"apple_id":"a-1","email_unverified":false})',
        ],
      ]
    );
  });

  it("links a Google account without signing it out", async () => {
    const { db, calls } = fakeDb([none, row({ google_id: "g-1" }), {}, {}]);
    await signInWithApple(db, signIn);
    expect(calls[2]).toContain(
      'update({"apple_id":"a-1","email_unverified":false})'
    );
    expect(calls).toHaveLength(4);
  });

  it("refuses an email linked to another Apple account, or no email", async () => {
    const taken = fakeDb([none, row({ apple_id: "a-other" })]);
    await expect(signInWithApple(taken.db, signIn)).rejects.toThrow(
      "already linked"
    );
    const hidden = fakeDb([none]);
    await expect(
      signInWithApple(hidden.db, { ...signIn, email: null })
    ).rejects.toThrow("didn't share an email");
  });

  it("names a new account Reader when Apple gives no name", async () => {
    const { db, calls } = fakeDb([none, none, { data: bob }, {}]);
    await signInWithApple(db, { ...signIn, name: null });
    expect(calls[2].join()).toContain('"name":"Reader"');
  });
});

describe("revokeAppleTokens", () => {
  it("tries every token, and only logs a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    revokeAppleToken.mockRejectedValueOnce(new Error("down"));
    await revokeAppleTokens([
      { client_id: "web", refresh_token: "r-1" },
      { client_id: "app", refresh_token: "r-2" },
    ]);
    expect(revokeAppleToken.mock.calls).toEqual([
      ["web", "r-1"],
      ["app", "r-2"],
    ]);
  });
});
