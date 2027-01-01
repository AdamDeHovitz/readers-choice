import { describe, expect, it } from "vitest";
import { pushTarget } from "./push-target";

const CLUB = "22222222-0000-4000-8000-000000000001";
const MEETING = "44444444-0000-4000-8000-000000000003";

describe("pushTarget", () => {
  it.each([
    [{ kind: "meetingScheduled", meetingId: MEETING }, "/meetings/[id]"],
    [{ kind: "bookPicked", meetingId: MEETING }, "/meetings/[id]"],
    [{ kind: "meetingMoved", meetingId: MEETING }, "/meetings/[id]"],
    [{ kind: "joinRequested" }, "/clubs/[id]/members"],
    [{ kind: "joinApproved" }, "/clubs/[id]"],
    [{ kind: "somethingNewer", meetingId: MEETING }, "/meetings/[id]"],
    [{ kind: "somethingNewer" }, "/clubs/[id]"],
  ])("%j opens %s", (data, pathname) => {
    const target = pushTarget({ bookClubId: CLUB, ...data });
    expect(target?.screen).toEqual({
      pathname,
      params: { id: "meetingId" in data ? MEETING : CLUB },
    });
  });

  it("refreshes the club, and the meeting if there is one", () => {
    const data = { kind: "bookPicked", bookClubId: CLUB, meetingId: MEETING };
    expect(pushTarget(data)?.stale).toEqual([
      ["club", CLUB],
      ["me", "clubs"],
      ["clubs"],
      ["meeting", MEETING],
    ]);
  });

  it.each([undefined, null, {}, { kind: "bookPicked", bookClubId: "../x" }])(
    "ignores %j",
    (data) => expect(pushTarget(data)).toBeNull()
  );
});
