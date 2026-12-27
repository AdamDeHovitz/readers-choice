import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const { afterwards } = vi.hoisted((): { afterwards: Promise<void>[] } => ({
  afterwards: [],
}));
vi.mock("next/server", () => ({
  after: (run: () => Promise<void>) => afterwards.push(run()),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "site.example" }),
}));

import { requestPasswordReset, resetPassword } from "./password-reset";
import { canSendEmail } from "./send";
import { resendVerificationEmail } from "./verification";
import { hashToken } from "../tokens";
import { registerAccount } from "../registration";

const allowed = { data: true };
const account = {
  id: "u1",
  email: "bob@example.test",
  name: "Bob",
  password_hash: "hash",
};
const fetchMock = vi.fn();

/** The one email sent, once whatever ran after the response has finished. */
async function sentEmail() {
  await Promise.all(afterwards);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  return JSON.parse(init.body);
}

beforeEach(() => {
  afterwards.length = 0;
  fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("EMAIL_OUTBOX", "");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("RESEND_EMAIL_DOMAIN", "mail.example");
  vi.spyOn(console, "error").mockImplementation(() => {});
  return () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  };
});

describe("registerAccount", () => {
  const fields = {
    name: "Win a prize at evil.example",
    email: account.email,
    password: "password123",
  };
  const results = [allowed, { data: null }, { data: account }, {}, {}];

  it("emails a link whose token is stored only as a hash", async () => {
    const { db, calls } = fakeDb(results);
    expect(await registerAccount(db, fields)).toMatchObject({ kind: "ok" });
    const email = await sentEmail();
    expect(calls[2]?.[1]).toContain('"email_unverified":true');
    expect(email).toMatchObject({
      to: account.email,
      from: "Readers' Choice <noreply@mail.example>",
    });
    const token = /https:\/\/site\.example\/verify-email\?token=(\S+)/.exec(
      email.text
    )![1];
    expect(calls.at(-1)?.[1]).toContain(hashToken(token));
    expect(JSON.stringify(calls)).not.toContain(token);
    // Anyone can sign up with someone else's address.
    expect(JSON.stringify(email)).not.toContain("prize");
  });

  it("keeps the account when the email can't be sent", async () => {
    fetchMock.mockResolvedValue(new Response("no", { status: 500 }));
    const { db } = fakeDb(results);
    expect(await registerAccount(db, fields)).toMatchObject({ kind: "ok" });
    await expect(Promise.all(afterwards)).resolves.toBeDefined();
  });

  it("asks nobody to verify where email isn't set up", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(canSendEmail()).toBe(false);
    const { db, calls } = fakeDb(results);
    await registerAccount(db, fields);
    expect(calls[2]?.[1]).toContain('"email_unverified":false');
    expect(afterwards).toHaveLength(0);
  });
});

describe("requestPasswordReset", () => {
  it("emails a link if there's an account", async () => {
    const { db } = fakeDb([allowed, allowed, { data: account }, {}, {}]);
    expect(await requestPasswordReset(db, " Bob@Example.test ")).toBe(true);
    expect((await sentEmail()).text).toContain(
      "https://site.example/reset-password?token="
    );
  });

  it("gives the same answer when there isn't, and for a demo account", async () => {
    const { db } = fakeDb([allowed, allowed, { data: null }]);
    expect(await requestPasswordReset(db, "nobody@example.test")).toBe(true);
    const demo = fakeDb([allowed, allowed]);
    expect(await requestPasswordReset(demo.db, "visitor@demo.invalid")).toBe(
      true
    );
    await Promise.all(afterwards);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops after too many", async () => {
    const { db } = fakeDb([allowed, { data: false }]);
    expect(await requestPasswordReset(db, account.email)).toBe(false);
    expect(afterwards).toHaveLength(0);
  });
});

describe("resetPassword", () => {
  it("doesn't touch the account for a dead link", async () => {
    const { db, calls } = fakeDb([{ data: null }]);
    expect(await resetPassword(db, "made-up", "password123")).toBe(false);
    expect(calls).toHaveLength(1);
  });
});

describe("resendVerificationEmail", () => {
  it("sends nothing to someone who has verified", async () => {
    const { db } = fakeDb([
      { data: { email: account.email, email_unverified: false } },
    ]);
    await resendVerificationEmail(db, "u1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when there have been too many", async () => {
    const { db } = fakeDb([
      { data: { email: account.email, email_unverified: true } },
      { data: false },
    ]);
    await expect(resendVerificationEmail(db, "u1")).rejects.toThrow("spam");
  });
});
