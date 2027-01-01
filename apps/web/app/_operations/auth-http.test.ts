import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { fakeDb } from "@/test/fake-db";

const { state } = vi.hoisted(
  (): {
    state: {
      db: unknown;
      google: unknown;
      apple: unknown;
      appleSecret: string | null;
    };
  } => ({
    state: { db: null, google: null, apple: null, appleSecret: "secret" },
  })
);
vi.mock("@/server/db", () => ({ createAdminClient: () => state.db }));
vi.mock("@/server/google-id-token", () => ({
  verifyGoogleIdToken: async () => state.google,
}));
vi.mock("@/server/apple/client", () => ({
  appleClientSecret: () => state.appleSecret,
  redeemAppCode: async () => state.apple,
}));

import {
  appleSignIn,
  googleSignIn,
  passwordSignIn,
  refresh,
  register,
  signOut,
} from "./auth-http";
import { verifyAccessToken } from "@/server/mobile-sessions";

const post = (body: unknown, contentType = "application/json") =>
  new Request("https://site.example/api/v1/auth/x", {
    method: "POST",
    headers: { "content-type": contentType, "x-forwarded-for": "1.2.3.4" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const allowed = { data: true };
const blocked = { data: false };
let hash: string;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long";
  hash = await bcrypt.hash("password123", 4);
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function useDb(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  state.db = fake.db;
  return fake;
}

const bob = () => ({
  data: {
    id: "user-1",
    email: "bob@example.test",
    name: "Bob",
    avatar_url: null,
    google_id: null,
    apple_id: null,
    password_hash: hash,
  },
});

async function send(
  handler: (r: Request) => Promise<Response>,
  request: Request
) {
  const response = await handler(request);
  return { status: response.status, body: await response.json() };
}

describe("passwordSignIn", () => {
  it("signs in with the right password and returns a usable session", async () => {
    const { calls } = useDb([
      allowed,
      allowed,
      bob(),
      { data: { id: "session-1" } },
    ]);
    const { status, body } = await send(
      passwordSignIn,
      post({
        email: " Bob@Example.test ",
        password: "password123",
        deviceName: "iPhone",
      })
    );
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.user).toEqual({
      id: "user-1",
      name: "Bob",
      email: "bob@example.test",
    });
    expect(await verifyAccessToken(body.data.accessToken)).toEqual({
      userId: "user-1",
      name: "Bob",
      sessionId: expect.any(String),
    });
    expect(calls[2]).toContain('eq("email", "bob@example.test")');
  });

  it("gives the same answer for a wrong password, an unknown email and a Google-only account", async () => {
    const wrong = {
      success: false,
      error: "Incorrect email or password",
      code: "refused",
    };
    useDb([allowed, allowed, bob()]);
    expect(
      await send(
        passwordSignIn,
        post({ email: "bob@example.test", password: "nope" })
      )
    ).toEqual({ status: 401, body: wrong });
    useDb([allowed, allowed, { data: null }]);
    expect(
      await send(
        passwordSignIn,
        post({ email: "x@example.test", password: "nope" })
      )
    ).toEqual({ status: 401, body: wrong });
    useDb([allowed, allowed, { data: { ...bob().data, password_hash: null } }]);
    expect(
      await send(
        passwordSignIn,
        post({ email: "bob@example.test", password: "password123" })
      )
    ).toEqual({ status: 401, body: wrong });
  });

  it("rate-limits by IP before reading the body, then by email", async () => {
    const { calls } = useDb([blocked]);
    expect(await send(passwordSignIn, post("{not json"))).toEqual({
      status: 429,
      body: {
        success: false,
        error: "Too many attempts. Please try again later.",
        code: "rate_limited",
      },
    });
    expect(calls).toHaveLength(1);

    const second = useDb([allowed, blocked]);
    expect(
      (
        await send(
          passwordSignIn,
          post({ email: "bob@example.test", password: "x" })
        )
      ).status
    ).toBe(429);
    expect(second.calls).toHaveLength(2);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("rejects bad bodies before touching accounts", async () => {
    const { calls } = useDb([allowed, allowed, allowed]);
    expect(
      (await send(passwordSignIn, post({ email: "bob@example.test" }))).body
    ).toEqual({
      success: false,
      error: "Invalid input: expected string, received undefined",
      code: "invalid_input",
    });
    expect(
      (
        await send(
          passwordSignIn,
          post("email=x", "application/x-www-form-urlencoded")
        )
      ).status
    ).toBe(400);
    expect((await send(passwordSignIn, post("{"))).status).toBe(400);
    expect(calls).toHaveLength(3);
  });
});

describe("register", () => {
  const carol = {
    name: " Carol ",
    email: " Carol@Example.test ",
    password: "password123",
    deviceName: "iPhone",
  };
  const rejected = {
    status: 401,
    body: {
      success: false,
      error:
        "Could not register with these details. If you already have an account, try signing in.",
      code: "refused",
    },
  };

  it("creates the account and signs in to it", async () => {
    const account = {
      id: "user-9",
      name: "Carol",
      email: "carol@example.test",
    };
    const { calls } = useDb([
      allowed,
      allowed,
      { data: null },
      { data: account },
      { data: { id: "session-9" } },
    ]);
    const { status, body } = await send(register, post(carol));
    expect(status).toBe(200);
    expect(body.data.user).toEqual(account);
    expect(await verifyAccessToken(body.data.accessToken)).toMatchObject({
      userId: "user-9",
    });
    const insert = calls[3].join(" ");
    expect(insert).toContain('"email":"carol@example.test","name":"Carol"');
    expect(insert).not.toContain("password123");
  });

  it("gives the same answer for a taken email, a race for one, and a demo address", async () => {
    useDb([allowed, allowed, bob()]);
    expect(await send(register, post(carol))).toEqual(rejected);
    useDb([
      allowed,
      allowed,
      { data: null },
      { error: { code: "23505", message: "duplicate key" } },
    ]);
    expect(await send(register, post(carol))).toEqual(rejected);
    useDb([allowed, allowed]);
    expect(
      await send(register, post({ ...carol, email: "maya@demo.invalid" }))
    ).toEqual(rejected);
  });

  it("checks the fields before touching accounts", async () => {
    const { calls } = useDb([allowed, allowed, allowed, allowed]);
    const error = async (fields: object) =>
      (await send(register, post({ ...carol, ...fields }))).body.error;
    expect(await error({ name: "  " })).toBe("Name is required");
    expect(await error({ email: "carol" })).toBe(
      "Enter a full email address, like you@example.com"
    );
    expect(await error({ password: "short" })).toBe(
      "Password must be at least 8 characters"
    );
    // 72 characters or fewer, but more than 72 bytes.
    expect(await error({ password: "é".repeat(40) })).toBe(
      "Password is too long"
    );
    expect(calls).toHaveLength(4);
  });

  it("says the account exists when only signing in failed", async () => {
    useDb([
      allowed,
      allowed,
      { data: null },
      { data: { id: "user-9", name: "Carol", email: "carol@example.test" } },
      { error: { code: "XX000", message: "down" } },
    ]);
    const { body } = await send(register, post(carol));
    expect(body.error).toContain("Your account was created");
  });

  it("rate-limits by IP, then by email", async () => {
    useDb([blocked]);
    expect((await send(register, post(carol))).status).toBe(429);
    const { calls } = useDb([allowed, blocked]);
    expect((await send(register, post(carol))).status).toBe(429);
    expect(calls).toHaveLength(2);
  });
});

describe("googleSignIn", () => {
  it("rejects a token that doesn't verify", async () => {
    state.google = null;
    const { calls } = useDb([allowed]);
    expect(await send(googleSignIn, post({ idToken: "x" }))).toEqual({
      status: 401,
      body: {
        success: false,
        error: "Google sign-in failed. Please try again.",
        code: "refused",
      },
    });
    expect(calls).toHaveLength(1);
  });

  it("links or creates the account like the web, then starts a session", async () => {
    state.google = {
      googleId: "g-1",
      email: "bob@example.test",
      name: "Bob",
      image: null,
    };
    const { calls } = useDb([
      allowed,
      bob(), // upsertGoogleAccount: existing password account
      {}, // drop the password
      {}, // drop approvals on their way to apps
      {}, // revoke mobile sessions
      {}, // revoke connected apps
      {}, // ...linked
      bob(), // account lookup
      { data: { id: "session-2" } },
    ]);
    const { status, body } = await send(
      googleSignIn,
      post({ idToken: "valid" })
    );
    expect(status).toBe(200);
    expect(body.data.user.id).toBe("user-1");
    // The pre-registered password's sessions and grants end on linking.
    expect(calls[2].join(" ")).toContain('"password_hash":null');
    expect(calls[4].join(" ")).toContain('from("mobile_sessions")');
    expect(calls[4].join(" ")).toContain('eq("user_id", "user-1")');
    expect(calls[5].join(" ")).toContain('from("oauth_grants")');
    expect(calls[6].join(" ")).toContain('"google_id":"g-1"');
  });

  it("refuses an email already linked to a different Google account", async () => {
    state.google = {
      googleId: "g-other",
      email: "bob@example.test",
      name: "Bob",
      image: null,
    };
    const { calls } = useDb([
      allowed,
      { data: { ...bob().data, google_id: "g-1", password_hash: null } },
    ]);
    const { status, body } = await send(
      googleSignIn,
      post({ idToken: "valid" })
    );
    expect(status).toBe(401);
    expect(body.code).toBe("refused");
    expect(calls).toHaveLength(2); // nothing written
  });
});

describe("appleSignIn", () => {
  it("creates an account with the name from the app and signs in", async () => {
    state.apple = {
      appleId: "a-1",
      email: "x1@privaterelay.appleid.com",
      refreshToken: "apple-refresh",
    };
    const created = {
      id: "user-2",
      name: "Ann",
      email: "x1@privaterelay.appleid.com",
    };
    const { calls } = useDb([
      allowed,
      { data: null }, // no account with this Apple id
      { data: null }, // nor this email
      { data: created },
      {}, // keep Apple's token
      { data: { id: "session-3" } },
    ]);
    const { status, body } = await send(
      appleSignIn,
      post({ authorizationCode: "code", name: "Ann" })
    );
    expect(status).toBe(200);
    expect(body.data.user).toEqual(created);
    expect(calls[3].join(" ")).toContain('"name":"Ann","apple_id":"a-1"');
    expect(calls[4].join(" ")).toContain('"refresh_token":"apple-refresh"');
  });

  it("refuses a code Apple refuses, and everyone when it isn't set up", async () => {
    state.apple = null;
    useDb([allowed]);
    const refused = await send(appleSignIn, post({ authorizationCode: "x" }));
    expect(refused.status).toBe(401);
    expect(refused.body.error).toBe("Apple sign-in failed. Please try again.");

    state.appleSecret = null;
    useDb([allowed]);
    const off = await send(appleSignIn, post({ authorizationCode: "x" }));
    expect(off.body.error).toBe("Apple sign-in isn't available yet.");
    state.appleSecret = "secret";
  });
});

describe("refresh and signOut", () => {
  it("returns refused for a dead refresh token", async () => {
    useDb([allowed, { data: null }, { data: null }]);
    expect(await send(refresh, post({ refreshToken: "dead" }))).toEqual({
      status: 401,
      body: {
        success: false,
        error: "Your session has ended. Please sign in again.",
        code: "refused",
      },
    });
  });

  it("signs out idempotently", async () => {
    useDb([allowed, {}]);
    expect(await send(signOut, post({ refreshToken: "t" }))).toEqual({
      status: 200,
      body: { success: true },
    });
  });
});
