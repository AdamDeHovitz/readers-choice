import { describe, expect, it } from "vitest";
import {
  DEFAULT_MEETING_TIME,
  nominationDeadlineFor,
  suggestMeetingSchedule,
  withNominationDeadline,
  type PastMeetingSchedule,
} from "./meeting-defaults";
import { getMeetingPhase } from "./meeting-schedule";

/** Local time → ISO, the way the database returns timestamps. */
const at = (y: number, m: number, d: number, h = 19, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString();

const meeting = (
  meetingDate: string,
  nominationDeadline: string | null = null,
  votingDeadline: string | null = null
): PastMeetingSchedule => ({ meetingDate, nominationDeadline, votingDeadline });

describe("suggestMeetingSchedule", () => {
  const now = new Date(2026, 10, 10, 12); // Tue Nov 10 2026, noon

  it("suggests only a time for a club's first meeting", () => {
    expect(suggestMeetingSchedule([], now)).toEqual({
      meetingDate: "",
      nominationDeadline: "",
      votingDeadline: "",
      meetingTime: DEFAULT_MEETING_TIME,
    });
  });

  it("reuses the last meeting's time when there's no cadence yet", () => {
    const result = suggestMeetingSchedule(
      [meeting(at(2026, 11, 3, 18, 30))],
      now
    );
    expect(result.meetingDate).toBe("");
    expect(result.meetingTime).toBe("18:30");
  });

  it("continues the cadence after the latest meeting", () => {
    const result = suggestMeetingSchedule(
      [meeting(at(2026, 11, 17)), meeting(at(2026, 10, 20))],
      now
    );
    expect(result.meetingDate).toBe("2026-12-15T19:00");
  });

  it("skips cadence dates that have already passed", () => {
    // Meetings every 2 weeks, last one Oct 6: Oct 20 and Nov 3 are past.
    const result = suggestMeetingSchedule(
      [meeting(at(2026, 10, 6)), meeting(at(2026, 9, 22))],
      now
    );
    expect(result.meetingDate).toBe("2026-11-17T19:00");
  });

  it("keeps deadlines the same days before the meeting, at the same time", () => {
    const result = suggestMeetingSchedule(
      [
        meeting(
          at(2026, 11, 3),
          at(2026, 10, 9, 23, 59), // Friday after the previous meeting
          at(2026, 10, 12, 21) // Monday after that
        ),
        meeting(at(2026, 10, 6)),
      ],
      new Date(2026, 10, 4, 9) // the morning after the latest meeting
    );
    expect(result).toMatchObject({
      meetingDate: "2026-12-01T19:00",
      nominationDeadline: "2026-11-06T23:59",
      votingDeadline: "2026-11-09T21:00",
    });
  });

  it("takes deadlines from the last meeting that had a vote", () => {
    const result = suggestMeetingSchedule(
      [
        meeting(at(2026, 11, 3)), // its book was already decided
        meeting(at(2026, 10, 6), null, at(2026, 10, 4, 21)),
      ],
      now
    );
    expect(result).toMatchObject({
      meetingDate: "2026-12-01T19:00",
      // That vote had none, so about halfway to this one's voting deadline.
      nominationDeadline: "2026-11-20T21:00",
      votingDeadline: "2026-11-29T21:00",
    });
  });

  it("replaces a nomination deadline that has already passed", () => {
    const result = suggestMeetingSchedule(
      [
        meeting(at(2026, 11, 3), at(2026, 10, 1), at(2026, 11, 1)),
        meeting(at(2026, 10, 6)),
      ],
      now
    );
    expect(result.nominationDeadline).toBe("2026-11-20T19:00");
    expect(result.votingDeadline).toBe("2026-11-29T19:00");
  });

  it("drops both deadlines once voting would have closed", () => {
    const result = suggestMeetingSchedule(
      [
        meeting(at(2026, 11, 3), at(2026, 10, 1), at(2026, 10, 9)),
        meeting(at(2026, 10, 6)),
      ],
      now
    );
    expect(result).toMatchObject({
      meetingDate: "2026-12-01T19:00",
      nominationDeadline: "",
      votingDeadline: "",
    });
  });

  it("ignores gaps that don't look like a cadence", () => {
    const result = suggestMeetingSchedule(
      [meeting(at(2026, 11, 3)), meeting(at(2026, 1, 3))],
      now
    );
    expect(result.meetingDate).toBe("");
    expect(result.meetingTime).toBe("19:00");
  });
});

describe("nominationDeadlineFor", () => {
  const now = new Date(2026, 10, 10, 12);

  it.each([
    [
      "weeks away: whole days before",
      at(2026, 11, 29, 21),
      at(2026, 11, 20, 21),
    ],
    [
      "two days away: the day before",
      at(2026, 11, 12, 12),
      at(2026, 11, 11, 12),
    ],
    ["hours away: halfway", at(2026, 11, 10, 18), at(2026, 11, 10, 15)],
    ["now", at(2026, 11, 10, 12), at(2026, 11, 10, 12)],
    ["already past", at(2026, 11, 1), at(2026, 11, 1)],
  ])("voting closes %s", (_, voting, expected) => {
    expect(nominationDeadlineFor(voting, now)).toBe(expected);
  });
});

describe("withNominationDeadline", () => {
  const now = new Date(2026, 10, 10, 12);
  const phaseAt = (voting: string, when: Date) =>
    getMeetingPhase(
      {
        isFinalized: false,
        ...withNominationDeadline(
          { nominationDeadline: null, votingDeadline: voting },
          now
        ),
      },
      when
    );

  it("lets a meeting with only a voting deadline reach voting", () => {
    const voting = at(2026, 11, 29, 21);
    expect(phaseAt(voting, now)).toBe("nominating");
    expect(phaseAt(voting, new Date(2026, 10, 25))).toBe("voting");
    expect(phaseAt(voting, new Date(2026, 10, 30))).toBe(
      "awaiting_finalization"
    );
  });

  it("closes a meeting whose voting is already over", () => {
    expect(phaseAt(at(2026, 11, 1), now)).toBe("awaiting_finalization");
  });

  it.each([
    [null, null],
    [at(2026, 11, 20), null],
    [at(2026, 11, 20), at(2026, 11, 29)],
  ])("leaves %s and %s alone", (nominationDeadline, votingDeadline) => {
    const deadlines = { nominationDeadline, votingDeadline };
    expect(withNominationDeadline(deadlines, now)).toEqual(deadlines);
  });
});
