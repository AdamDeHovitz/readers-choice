import { beforeAll, describe, expect, it } from "vitest";
import { decodeJwt } from "jose";
import { fakeDb } from "@/test/fake-db";
import {
  endSession,
  refreshSession,
  startSession,
  verifyAccessToken,
} from "./mobile-sessions";
import { hashToken } from "./tokens";

const user = { id: "user-1", name: "Bob", email: "bob@example.test" };
const NOW = new Date("2026-11-11T12:00:00Z");

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long";
});

const insertedRow = (chain: string[]) =>
  JSON.parse(chain.find((c) => c.startsWith("insert("))!.slice(7, -1));
const updatedRow = (chain: string[]) =>
  JSON.parse(chain.find((c) => c.startsWith("update("))!.slice(7, -1));

describe("startSession", () => {
  it("stores only the refresh token's hash and signs a 15-minute access token", async () => {
    const { db, calls } = fakeDb([{}]);
    const session = await startSession(db, user, "Bob's iPhone", NOW);

    const row = insertedRow(calls[0]);
    expect(row).toMatchObject({
      id: session.refreshToken.split(".")[0],
      user_id: "user-1",
      refresh_token_hash: hashToken(session.refreshToken),
      device_name: "Bob's iPhone",
    });
    expect(JSON.stringify(calls)).not.toContain(session.refreshToken);
    expect(session.refreshToken).toMatch(
      /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/
    );
    expect(session.user).toEqual(user);
    expect(session.accessTokenExpiresAt).toBe("2026-11-11T12:15:00.000Z");
    expect(decodeJwt(session.accessToken)).toMatchObject({
      sub: "user-1",
      sid: row.id,
      name: "Bob",
      aud: "readers-choice-mobile",
    });
  });
});

describe("verifyAccessToken", () => {
  it("accepts a fresh token and rejects tampered, foreign or expired ones", async () => {
    const { db } = fakeDb([{}]);
    const { accessToken } = await startSession(db, user, undefined);
    expect(await verifyAccessToken(accessToken)).toEqual({
      userId: "user-1",
      name: "Bob",
      sessionId: expect.any(String),
    });

    const [head, body, sig] = accessToken.split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...decodeJwt(accessToken), sub: "admin" })
    ).toString("base64url");
    expect(await verifyAccessToken(`${head}.${forged}.${sig}`)).toBeNull();
    expect(await verifyAccessToken(`${head}.${body}.x${sig}`)).toBeNull();
    expect(await verifyAccessToken("not-a-jwt")).toBeNull();

    const old = await startSession(
      fakeDb([{}]).db,
      user,
      undefined,
      new Date("2026-01-01")
    );
    expect(await verifyAccessToken(old.accessToken)).toBeNull();

    process.env.AUTH_SECRET = "a-different-secret-also-32-characters-x";
    expect(await verifyAccessToken(accessToken)).toBeNull();
    process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long";
  });
});

/** A token as the server issues it, and the session it names. */
async function issued() {
  const { refreshToken } = await startSession(fakeDb([{}]).db, user, "", NOW);
  return { token: refreshToken, sessionId: refreshToken.split(".")[0] };
}
const holdsToken = (token: string) =>
  `or("refresh_token_hash.eq.${hashToken(token)},previous_token_hash.eq.${hashToken(token)}")`;

describe("refreshSession", () => {
  it("replaces the current token, or the one just replaced, in one statement", async () => {
    const { token, sessionId } = await issued();
    const { db, calls } = fakeDb([{ data: { users: user } }]);
    const session = await refreshSession(db, token, NOW);

    expect(session.refreshToken).not.toBe(token);
    expect(session.refreshToken.split(".")[0]).toBe(sessionId);
    expect(updatedRow(calls[0])).toMatchObject({
      refresh_token_hash: hashToken(session.refreshToken),
      previous_token_hash: hashToken(token),
      last_used_at: NOW.toISOString(),
    });
    expect(calls[0]).toContain(`eq("id", "${sessionId}")`);
    expect(calls[0]).toContain(holdsToken(token));
    expect(calls[0]).toContain('is("revoked_at", null)');
    // Sessions idle for 90 days are dead.
    expect(calls[0]).toContain(
      'gt("last_used_at", "2026-08-13T12:00:00.000Z")'
    );
    expect(decodeJwt(session.accessToken).sid).toBe(sessionId);
  });

  it("revokes the session when any other token we issued comes back", async () => {
    const { token, sessionId } = await issued();
    const { db, calls } = fakeDb([{ data: null }, {}]);
    await expect(refreshSession(db, token, NOW)).rejects.toThrow(
      "Your session has ended. Please sign in again."
    );
    expect(updatedRow(calls[1])).toEqual({ revoked_at: NOW.toISOString() });
    expect(calls[1]).toContain(`eq("id", "${sessionId}")`);
  });

  it("revokes nothing for a token we didn't issue", async () => {
    const { token, sessionId } = await issued();
    const [, secret, signature] = token.split(".");
    for (const forged of [
      "nope",
      `${sessionId}.made-up`,
      `${sessionId}.${secret}x.${signature}`,
      `${sessionId}.${secret}.`,
    ]) {
      const { db, calls } = fakeDb([{ data: null }]);
      await expect(refreshSession(db, forged, NOW)).rejects.toThrow(
        "Your session has ended. Please sign in again."
      );
      expect(calls).toHaveLength(1);
      expect(calls[0]).toContain('select("id")');
    }
  });

  it("upgrades a token from before they were signed", async () => {
    const { db, calls } = fakeDb([
      { data: { id: "session-1" } },
      { data: { users: user } },
    ]);
    const session = await refreshSession(db, "unsigned", NOW);
    expect(calls[0]).toContain(holdsToken("unsigned"));
    expect(calls[1]).toContain('eq("id", "session-1")');
    expect(session.refreshToken).toMatch(/^session-1\./);
  });
});

describe("endSession", () => {
  it("ends the session a token names, even if it was replaced", async () => {
    const { token, sessionId } = await issued();
    const { db, calls } = fakeDb([{}]);
    await endSession(db, token, NOW);
    expect(updatedRow(calls[0])).toEqual({ revoked_at: NOW.toISOString() });
    expect(calls[0]).toContain(`eq("id", "${sessionId}")`);
  });

  it("finds the session of a token from before they were signed", async () => {
    const { db, calls } = fakeDb([{}]);
    await endSession(db, "unsigned", NOW);
    expect(calls[0]).toContain(holdsToken("unsigned"));
  });
});
