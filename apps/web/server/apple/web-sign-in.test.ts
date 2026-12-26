import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { admitAppleSignIn, appleSessionClaims } from "./web-sign-in";

const { state } = vi.hoisted((): { state: { db: unknown } } => ({
  state: { db: null },
}));
vi.mock("../db", () => ({ createAdminClient: () => state.db }));

const bob = { id: "u1", name: "Bob", email: "bob@example.test" };
const account = { providerAccountId: "a-1", refresh_token: "r-1" };

function useDb(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  state.db = fake.db;
  return fake;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admitAppleSignIn", () => {
  it("lets a known person in and keeps the website's token", async () => {
    const { calls } = useDb([{ data: bob }, {}]);
    expect(await admitAppleSignIn({}, account, {})).toBe(true);
    expect(calls[1].join()).toContain(
      '"client_id":"com.dehovitz.readerschoiceapp.web","refresh_token":"r-1"'
    );
  });

  it("won't use an email Apple hasn't verified", async () => {
    const { calls } = useDb([{ data: null }]);
    expect(
      await admitAppleSignIn({ email: bob.email }, account, {
        email_verified: "false",
      })
    ).toBe("/login?error=apple_email");
    expect(calls).toHaveLength(1);
  });

  it("sends people back to sign in when something breaks", async () => {
    useDb([{ error: { message: "down" } }]);
    expect(await admitAppleSignIn({}, account, {})).toBe("/login?error=apple");
  });
});

describe("appleSessionClaims", () => {
  it("names the session from our account", async () => {
    useDb([{ data: bob }]);
    expect(await appleSessionClaims("a-1")).toEqual({
      userId: "u1",
      name: "Bob",
      email: "bob@example.test",
    });
  });
});
