import { describe, expect, it } from "vitest";
import {
  DEFAULT_MEETING_TIME,
  nominationDeadlineFor,
  suggestMeetingSchedule,
  toScheduleInput,
  votesTooLate,
  withMeetingDate,
  withMovedDate,
  withNominationDeadline,
  type PastMeetingSchedule,
} from "./meeting-defaults";
import { fromDateTimeInput, toDateTimeInput } from "./datetime-input";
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

  it("starts over with both deadlines once voting would have closed", () => {
    const result = suggestMeetingSchedule(
      [
        meeting(at(2026, 11, 3), at(2026, 10, 1), at(2026, 10, 9)),
        meeting(at(2026, 10, 6)),
      ],
      now
    );
    expect(result).toMatchObject({
      meetingDate: "2026-12-01T19:00",
      nominationDeadline: "2026-11-15T21:00",
      votingDeadline: "2026-11-17T21:00",
    });
  });

  it("suggests deadlines to a club that never set any", () => {
    const result = suggestMeetingSchedule(
      [meeting(at(2026, 11, 3)), meeting(at(2026, 10, 6))],
      now
    );
    expect(result).toMatchObject({
      meetingDate: "2026-12-01T19:00",
      nominationDeadline: "2026-11-15T21:00",
      votingDeadline: "2026-11-17T21:00",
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

describe("withMeetingDate", () => {
  const now = new Date(2026, 10, 10, 12); // Tue Nov 10 2026, noon
  const blank = {
    meetingDate: "",
    nominationDeadline: "",
    votingDeadline: "",
    details: "Bring snacks",
  };
  const pick = (
    meetingDate: string,
    form = blank,
    past: PastMeetingSchedule[] = []
  ) => withMeetingDate(form, meetingDate, past, now);

  it.each([
    ["today", "2026-11-10T19:00", "", ""],
    ["in 2 days", "2026-11-12T19:00", "", ""],
    ["in 3 days", "2026-11-13T19:00", "2026-11-11T21:00", "2026-11-12T21:00"],
    ["in a week", "2026-11-17T19:00", "2026-11-11T21:00", "2026-11-12T21:00"],
    ["in 2 weeks", "2026-11-24T19:00", "2026-11-13T21:00", "2026-11-15T21:00"],
    ["in 30 days", "2026-12-10T19:00", "2026-11-17T21:00", "2026-11-20T21:00"],
    ["in 3 months", "2027-02-10T19:00", "2026-11-19T21:00", "2026-11-24T21:00"],
  ])(
    "suggests deadlines for a first meeting %s",
    (_, meetingDate, nominationDeadline, votingDeadline) => {
      expect(pick(meetingDate)).toEqual({
        ...blank,
        meetingDate,
        nominationDeadline,
        votingDeadline,
      });
    }
  );

  it("always leaves a day to nominate, a day to vote, and one to read", () => {
    for (let days = 3; days <= 120; days++) {
      const date = toDateTimeInput(at(2026, 11, 10 + days));
      const form = pick(date);
      const day = (value: string) => value.slice(0, 10);
      expect(day(form.nominationDeadline) > "2026-11-10").toBe(true);
      expect(day(form.votingDeadline) > day(form.nominationDeadline)).toBe(
        true
      );
      expect(day(date) > day(form.votingDeadline)).toBe(true);
    }
  });

  it("moves suggested deadlines with the date", () => {
    const moved = pick("2026-12-10T19:00", pick("2026-11-24T19:00"));
    expect(moved).toEqual(pick("2026-12-10T19:00"));
  });

  it.each([
    ["changed", "2026-11-14T21:00"],
    ["cleared", ""],
  ])("leaves deadlines alone once one is %s", (_, nominationDeadline) => {
    const form = { ...pick("2026-11-24T19:00"), nominationDeadline };
    expect(pick("2026-12-10T19:00", form)).toEqual({
      ...form,
      meetingDate: "2026-12-10T19:00",
    });
  });

  it("keeps both cleared", () => {
    const form = {
      ...pick("2026-11-24T19:00"),
      nominationDeadline: "",
      votingDeadline: "",
    };
    expect(pick("2026-12-10T19:00", form)).toMatchObject({
      nominationDeadline: "",
      votingDeadline: "",
    });
  });

  it("follows the club's last vote when there is one", () => {
    const past = [
      meeting(at(2026, 11, 3), at(2026, 10, 9, 23, 59), at(2026, 10, 12, 21)),
    ];
    expect(pick("2026-12-10T19:00", blank, past)).toMatchObject({
      nominationDeadline: "2026-11-15T23:59",
      votingDeadline: "2026-11-18T21:00",
    });
  });
});

describe("withMovedDate", () => {
  const now = new Date(2026, 10, 10, 12); // Tue Nov 10 2026, noon
  type Stored = PastMeetingSchedule & { isFinalized: boolean };
  const stored = (
    nominationDeadline: string | null,
    votingDeadline: string | null,
    isFinalized = false
  ): Stored => ({
    ...meeting(at(2026, 11, 24), nominationDeadline, votingDeadline),
    isFinalized,
  });
  const move = (from: Stored, meetingDate: string) => {
    const moved = withMovedDate(toScheduleInput(from), meetingDate, from, now);
    expect(moved.meetingDate).toBe(meetingDate);
    return [moved.nominationDeadline, moved.votingDeadline];
  };
  const nominating = stored(at(2026, 11, 15, 21), at(2026, 11, 18, 21));
  const voting = stored(at(2026, 11, 8, 21), at(2026, 11, 18, 21));

  it.each<[string, Stored, string, [string, string]]>([
    [
      "moves both as far as the meeting",
      nominating,
      "2026-12-01T19:00",
      ["2026-11-22T21:00", "2026-11-25T21:00"],
    ],
    [
      "moves both earlier",
      nominating,
      "2026-11-20T19:00",
      ["2026-11-11T21:00", "2026-11-14T21:00"],
    ],
    [
      "starts over when they would have passed",
      nominating,
      "2026-11-15T19:00",
      ["2026-11-11T21:00", "2026-11-12T21:00"],
    ],
    [
      "leaves them when there's no time for a vote",
      nominating,
      "2026-11-12T19:00",
      ["2026-11-15T21:00", "2026-11-18T21:00"],
    ],
    [
      "doesn't reopen nominations that have closed",
      voting,
      "2026-12-01T19:00",
      ["2026-11-08T21:00", "2026-11-25T21:00"],
    ],
    [
      "starts the vote over without reopening nominations",
      voting,
      "2026-11-15T19:00",
      ["2026-11-08T21:00", "2026-11-12T21:00"],
    ],
    [
      "leaves a vote that's over",
      stored(at(2026, 11, 5), at(2026, 11, 9)),
      "2026-12-01T19:00",
      ["2026-11-05T19:00", "2026-11-09T19:00"],
    ],
    [
      "leaves a meeting whose book is picked",
      { ...nominating, isFinalized: true },
      "2026-12-01T19:00",
      ["2026-11-15T21:00", "2026-11-18T21:00"],
    ],
    ["adds none", stored(null, null), "2026-12-01T19:00", ["", ""]],
    [
      "adds no voting deadline",
      stored(at(2026, 11, 15), null),
      "2026-11-15T19:00",
      ["2026-11-11T21:00", ""],
    ],
    [
      "brings a vote that closed after the meeting before it",
      stored(at(2026, 11, 15), at(2026, 11, 26)),
      "2026-12-01T19:00",
      ["2026-11-15T21:00", "2026-11-17T21:00"],
    ],
  ])("%s", (_, from, meetingDate, expected) => {
    expect(move(from, meetingDate)).toEqual(expected);
  });

  it("puts the deadlines back with the date", () => {
    // To the minute as the form opens it, so nothing looks edited.
    const from = stored("2026-11-15T21:00:45.678Z", "2026-11-18T21:00:45.678Z");
    const form = toScheduleInput(from);
    const moved = withMovedDate(form, "2026-12-01T19:00", from, now);
    expect(moved).not.toMatchObject(form);
    expect(withMovedDate(moved, form.meetingDate, from, now)).toEqual(form);
  });

  it.each([
    ["changed", "2026-11-19T20:00"],
    ["cleared", ""],
  ])("leaves deadlines alone once one is %s", (_, votingDeadline) => {
    const form = { ...toScheduleInput(nominating), votingDeadline };
    expect(withMovedDate(form, "2026-12-01T19:00", nominating, now)).toEqual({
      ...form,
      meetingDate: "2026-12-01T19:00",
    });
  });

  it("never suggests a vote that closes after the meeting", () => {
    for (let days = 3; days <= 60; days++) {
      const date = toDateTimeInput(at(2026, 11, 10 + days));
      for (const from of [nominating, voting]) {
        const form = withMovedDate(toScheduleInput(from), date, from, now);
        expect(votesTooLate(form)).toBe(false);
      }
    }
  });
});

it.each([
  ["before the meeting", "2026-12-01T19:00", "2026-12-01T18:59", false],
  ["as it starts", "2026-12-01T19:00", "2026-12-01T19:00", false],
  ["after it starts", "2026-12-01T19:00", "2026-12-01T19:01", true],
  ["never", "2026-12-01T19:00", "", false],
  ["before there's a date", "", "2026-12-01T19:00", false],
])("votesTooLate: voting closes %s", (_, meetingDate, votingDeadline, late) => {
  expect(votesTooLate({ meetingDate, votingDeadline })).toBe(late);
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

  // Reminders go out once per exact time, and the forms drop the seconds.
  it.each([
    ["weeks away", "2026-11-29T21:00:45.678Z"],
    ["hours away", new Date(now.getTime() + 6 * 3_600_000 + 45_678)],
    ["under a minute away", new Date(now.getTime() + 40_000)],
    ["already past", "2026-11-01T21:00:45.678Z"],
  ])("is unchanged by a form when voting is %s", (_, voting) => {
    const closes = new Date(voting).toISOString();
    const later = new Date(now.getTime() + 12_345);
    const deadline = nominationDeadlineFor(closes, later);
    expect(fromDateTimeInput(toDateTimeInput(deadline))).toBe(deadline);
    expect(Date.parse(deadline)).toBeLessThanOrEqual(Date.parse(closes));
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
          null,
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
    const stored = at(2026, 11, 15);
    expect(withNominationDeadline(deadlines, stored, now)).toEqual(deadlines);
  });

  it.each([
    ["keeps one before voting closes", at(2026, 11, 28), at(2026, 11, 28)],
    ["keeps one that has passed", at(2026, 11, 5), at(2026, 11, 5)],
    ["replaces one at voting's", at(2026, 11, 29), at(2026, 11, 20)],
    ["replaces a later one", at(2026, 11, 30), at(2026, 11, 20)],
  ])("%s", (_, stored, expected) => {
    const deadlines = {
      nominationDeadline: null,
      votingDeadline: at(2026, 11, 29),
    };
    expect(
      withNominationDeadline(deadlines, stored, now).nominationDeadline
    ).toBe(expected);
  });
});
