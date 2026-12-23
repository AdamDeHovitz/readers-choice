import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { DEMO_READ_ONLY_MESSAGE } from "../demo/guard";
import { DEMO_VISITOR_ID } from "../demo/ids";
import { executeOperation, type Operation } from "../operation";
import * as calendar from "./calendar";

const CLUB = "22222222-0000-4000-8000-000000000001";
const input = { bookClubId: CLUB };

function viewerWith(results: Parameters<typeof fakeDb>[0], userId = "user") {
  const fake = fakeDb(results);
  return { viewer: { userId, name: "Me", db: fake.db }, ...fake };
}

describe.each<[string, Operation]>([
  ["getCalendarFeed", calendar.getCalendarFeed as Operation],
  ["resetCalendarFeed", calendar.resetCalendarFeed as Operation],
])("%s", (_, operation) => {
  it("rejects signed-out callers", async () => {
    const { result } = await executeOperation(operation, null, input);
    expect(result).toMatchObject({ success: false, code: "unauthenticated" });
  });

  it("rejects non-members before reading or writing tokens", async () => {
    const { viewer, calls } = viewerWith([{ data: null }]);
    const { result } = await executeOperation(operation, viewer, input);
    expect(result).toEqual({
      success: false,
      error: "Only members can subscribe to the club calendar",
      code: "refused",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe('from("members")');
  });

  it("issues a token to a member", async () => {
    const { viewer, calls } = viewerWith([
      { data: { is_admin: false } },
      { data: null },
      {},
    ]);
    const { result } = await executeOperation(operation, viewer, input);
    expect(result).toEqual({
      success: true,
      data: { token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) },
    });
    expect(calls.some((c) => c[0] === 'from("calendar_feed_tokens")')).toBe(
      true
    );
  });

  it("makes no token for the demo visitor, whom everyone shares", async () => {
    const { viewer, calls } = viewerWith([], DEMO_VISITOR_ID);
    const { result } = await executeOperation(operation, viewer, input);
    expect(result).toMatchObject({ error: DEMO_READ_ONLY_MESSAGE });
    expect(calls).toHaveLength(0);
  });
});
