import { describe, expect, it } from "vitest";
import { clubSetup, type SetupMeeting } from "./club-setup";

const now = new Date("2026-11-10T12:00:00Z");
const PAST = "2026-11-01T19:00:00Z";
const SOON = "2026-11-12T19:00:00Z";
const LATER = "2026-12-01T19:00:00Z";

const meeting = (fields: Partial<SetupMeeting> = {}): SetupMeeting => ({
  id: "m1",
  meetingDate: LATER,
  nominationDeadline: null,
  votingDeadline: null,
  isFinalized: false,
  selectedBook: null,
  nominationCount: 0,
  ...fields,
});
const picked = { isFinalized: true, selectedBook: {} };

const setup = (memberCount: number, meetings: SetupMeeting[] = []) =>
  clubSetup({ memberCount, meetings }, now);
const states = (memberCount: number, meetings: SetupMeeting[] = []) =>
  setup(memberCount, meetings)?.steps.map((step) => step.state);
const detail = (key: string, memberCount: number, meetings: SetupMeeting[]) =>
  setup(memberCount, meetings)?.steps.find((step) => step.key === key)?.detail;

describe("clubSetup", () => {
  it("starts a new club with people and a date; books wait for the date", () => {
    expect(setup(1)).toEqual({
      meetingId: null,
      steps: [
        {
          key: "invite",
          label: "Invite people",
          detail: "Just you so far",
          state: "ready",
        },
        {
          key: "schedule",
          label: "Schedule the first meeting",
          detail: "You can move it later",
          state: "ready",
        },
        {
          key: "nominate",
          label: "Nominate the first book",
          detail: "Once there's a meeting",
          state: "waiting",
        },
      ],
    });
  });

  it("offers nominating once there's a meeting", () => {
    expect(states(1, [meeting()])).toEqual(["ready", "done", "ready"]);
    expect(setup(1, [meeting()])?.meetingId).toBe("m1");
  });

  it("keeps asking for people until a vote has three", () => {
    const meetings = [meeting({ nominationCount: 2 })];
    expect(states(2, meetings)).toEqual(["ready", "done", "done"]);
    expect(detail("invite", 2, meetings)).toBe("Just you and one other so far");
    expect(setup(3, meetings)).toBeNull();
  });

  it("counts a book decided without a vote", () => {
    expect(states(1, [meeting(picked)])).toEqual(["ready", "done", "done"]);
  });

  it("says when nominations closed with nothing in them", () => {
    const closed = meeting({ nominationDeadline: PAST, meetingDate: SOON });
    expect(states(3, [closed])).toEqual(["done", "done", "ready"]);
    expect(detail("nominate", 3, [closed])).toBe(
      "Nominations closed with no books"
    );
  });

  it("nominates for the soonest meeting still taking books", () => {
    const closed = meeting({ nominationDeadline: PAST, meetingDate: SOON });
    const open = meeting({ id: "m2" });
    expect(setup(3, [open, closed])?.meetingId).toBe("m2");
  });

  // Established clubs must never see it, whatever they have coming up.
  it.each([
    ["with a book", meeting({ meetingDate: PAST, ...picked })],
    ["whose book nobody recorded", meeting({ meetingDate: PAST })],
  ])("is over once the club has met, %s", (_, past) => {
    expect(setup(1, [past])).toBeNull();
    expect(setup(1, [meeting(), past])).toBeNull();
  });
});
