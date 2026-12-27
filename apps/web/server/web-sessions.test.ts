import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const { state } = vi.hoisted((): { state: { db: unknown } } => ({
  state: { db: null },
}));
vi.mock("./db", () => ({ createAdminClient: () => state.db }));

import { newSessionClaims, recheckSession } from "./web-sessions";

const START = Date.parse("2026-12-26T12:00:00Z");
const LATER = START + 6 * 60_000;
const token = { userId: "u1", ...newSessionClaims(START) };

function account(result: Parameters<typeof fakeDb>[0][number]) {
  const fake = fakeDb([result]);
  state.db = fake.db;
  return fake;
}
const endedAt = (ms: number) =>
  account({ data: { sessions_valid_after: new Date(ms).toISOString() } });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("doesn't ask the database about a session it just checked", async () => {
  const { calls } = endedAt(LATER);
  expect(await recheckSession(token, START + 60_000)).toBe(token);
  expect(calls).toHaveLength(0);
});

it("ends sessions from before the cutoff, and keeps later ones", async () => {
  endedAt(START + 1);
  expect(await recheckSession(token, LATER)).toBeNull();
  endedAt(START - 1);
  expect(await recheckSession(token, LATER)).toEqual({
    ...token,
    checkedAt: LATER,
  });
});

it("keeps a session from before this check, unless the account was cut off", async () => {
  account({ data: { sessions_valid_after: null } });
  expect(await recheckSession({ userId: "u1" }, LATER)).toMatchObject({
    userId: "u1",
  });
  endedAt(START);
  expect(await recheckSession({ userId: "u1" }, LATER)).toBeNull();
});

it("ends the session of a deleted account, but not when the database is down", async () => {
  account({ data: null });
  expect(await recheckSession(token, LATER)).toBeNull();
  account({ error: { message: "down" } });
  expect(await recheckSession(token, LATER)).toBe(token);
});
