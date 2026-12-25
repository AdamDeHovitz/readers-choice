import { describe, expect, it } from "vitest";
import {
  clubHomeMeetings,
  getMeetingPhase,
  isNominationClosed,
  isVotingClosed,
  splitMeetingTimeline,
  upNextDeadline,
} from "./meeting-schedule";

const now = new Date("2026-05-01T12:00:00Z");
const before = "2026-05-01T11:59:59Z";
const at = now.toISOString();
const after = "2026-05-02T12:00:00Z";

describe("isNominationClosed", () => {
  it("is closed once the meeting is finalized", () => {
    expect(
      isNominationClosed({ isFinalized: true, nominationDeadline: null }, now)
    ).toBe(true);
  });

  it("stays open without a deadline", () => {
    expect(
      isNominationClosed({ isFinalized: false, nominationDeadline: null }, now)
    ).toBe(false);
  });

  it("is open up to and including the deadline instant", () => {
    const meeting = { isFinalized: false, nominationDeadline: at };
    expect(isNominationClosed(meeting, now)).toBe(false);
    expect(isNominationClosed(meeting, new Date(now.getTime() + 1))).toBe(true);
  });
});

describe("isVotingClosed", () => {
  it("is closed once finalized", () => {
    expect(
      isVotingClosed({ isFinalized: true, votingDeadline: null }, now)
    ).toBe(true);
  });

  it("is open with no deadline", () => {
    expect(
      isVotingClosed({ isFinalized: false, votingDeadline: null }, now)
    ).toBe(false);
  });

  it("is open up to and including the deadline, closed after", () => {
    expect(
      isVotingClosed({ isFinalized: false, votingDeadline: at }, now)
    ).toBe(false);
    expect(
      isVotingClosed({ isFinalized: false, votingDeadline: before }, now)
    ).toBe(true);
  });
});

describe("getMeetingPhase", () => {
  const phase = (
    nominationDeadline: string | null,
    votingDeadline: string | null,
    isFinalized = false
  ) =>
    getMeetingPhase({ isFinalized, nominationDeadline, votingDeadline }, now);

  it("is finalized regardless of deadlines", () => {
    expect(phase(after, after, true)).toBe("finalized");
    expect(phase(before, before, true)).toBe("finalized");
  });

  it("is nominating until the nomination deadline, or forever without one", () => {
    expect(phase(after, after)).toBe("nominating");
    expect(phase(at, after)).toBe("nominating");
    expect(phase(null, null)).toBe("nominating");
    expect(phase(null, before)).toBe("nominating");
  });

  it("is voting after nominations close until the voting deadline", () => {
    expect(phase(before, after)).toBe("voting");
    expect(phase(before, at)).toBe("voting");
    expect(phase(before, null)).toBe("voting");
  });

  it("awaits finalization once both deadlines have passed", () => {
    expect(phase(before, before)).toBe("awaiting_finalization");
  });
});

describe("upNextDeadline", () => {
  const schedule = (
    nominationDeadline: string | null,
    votingDeadline: string | null,
    isFinalized = false
  ) => ({ isFinalized, nominationDeadline, votingDeadline });

  it("names the deadline of the open phase", () => {
    expect(upNextDeadline(schedule(after, after), now)).toEqual({
      label: "Nominations close",
      at: after,
    });
    expect(upNextDeadline(schedule(before, after), now)).toEqual({
      label: "Voting closes",
      at: after,
    });
  });

  it("says the club is waiting once both deadlines pass", () => {
    expect(upNextDeadline(schedule(before, before), now)).toEqual({
      label: "Waiting for an admin to pick the book",
      at: null,
    });
  });

  it("has nothing to say without a deadline or once finalized", () => {
    expect(upNextDeadline(schedule(null, null), now)).toBeNull();
    expect(upNextDeadline(schedule(before, null), now)).toBeNull();
    expect(upNextDeadline(schedule(after, after, true), now)).toBeNull();
  });
});

describe("splitMeetingTimeline", () => {
  const meeting = (id: string, meetingDate: string) => ({ id, meetingDate });

  it("puts upcoming meetings soonest first and past ones latest first", () => {
    const { upcoming, past } = splitMeetingTimeline(
      [
        meeting("old", "2026-01-01T00:00:00Z"),
        meeting("later", "2026-07-01T00:00:00Z"),
        meeting("now", at),
        meeting("recent", "2026-04-01T00:00:00Z"),
        meeting("soon", after),
      ],
      now
    );
    expect(upcoming.map((m) => m.id)).toEqual(["now", "soon", "later"]);
    expect(past.map((m) => m.id)).toEqual(["recent", "old"]);
  });
});

describe("splitMeetingTimeline during a meeting", () => {
  const start = "2026-05-01T19:00:00Z";
  const split = (time: string) =>
    splitMeetingTimeline([{ meetingDate: start }], new Date(time));

  it("keeps a meeting upcoming until it ends", () => {
    expect(split("2026-05-01T20:59:59Z").upcoming).toHaveLength(1);
    expect(split("2026-05-01T21:00:00Z").past).toHaveLength(1);
  });
});

describe("clubHomeMeetings", () => {
  const today = new Date("2026-12-25T12:00:00Z");
  /** A meeting named by its date; `book` finalizes it, as picking one does. */
  const meeting = (day: string, book: string | null = null) => ({
    day,
    meetingDate: `${day}T19:00:00Z`,
    isFinalized: book !== null,
    selectedBook: book === null ? null : { title: book },
  });
  type Meeting = ReturnType<typeof meeting>;
  const home = (...meetings: Meeting[]) => {
    const { next, picking, lastRead } = clubHomeMeetings(meetings, today);
    return {
      next: next?.day ?? null,
      picking: picking.map((m) => m.day),
      lastRead: lastRead?.day ?? null,
    };
  };

  const nov = meeting("2026-11-11", "The Woman Destroyed");
  const dec = meeting("2026-12-15", "East of Eden");
  const jan = meeting("2027-01-12");
  const janPicked = meeting("2027-01-12", "East of Eden");
  const feb = meeting("2027-02-09");
  const febPicked = meeting("2027-02-09", "Dune");
  const mar = meeting("2027-03-09");

  it.each<[string, Meeting[], ReturnType<typeof home>]>([
    ["a new club", [], { next: null, picking: [], lastRead: null }],
    [
      "only past meetings",
      [nov, dec],
      { next: null, picking: [], lastRead: "2026-12-15" },
    ],
    [
      "the next book is being picked",
      [dec, jan],
      { next: "2027-01-12", picking: [], lastRead: "2026-12-15" },
    ],
    [
      "the next book is picked",
      [dec, janPicked],
      { next: "2027-01-12", picking: [], lastRead: null },
    ],
    [
      "the next book is picked and a later one isn't",
      [dec, janPicked, feb],
      { next: "2027-01-12", picking: ["2027-02-09"], lastRead: null },
    ],
    [
      "a later book is picked before the next one",
      [dec, jan, febPicked],
      { next: "2027-01-12", picking: [], lastRead: "2026-12-15" },
    ],
    [
      "several books are being picked",
      [mar, feb, jan],
      {
        next: "2027-01-12",
        picking: ["2027-02-09", "2027-03-09"],
        lastRead: null,
      },
    ],
    [
      "the last meeting never got a book",
      [nov, meeting("2026-12-15")],
      { next: null, picking: [], lastRead: "2026-11-11" },
    ],
    [
      "a finalized meeting lost its book",
      [dec, { ...jan, isFinalized: true }, { ...feb, isFinalized: true }],
      { next: "2027-01-12", picking: [], lastRead: "2026-12-15" },
    ],
  ])("%s", (_, meetings, expected) => {
    expect(home(...meetings)).toEqual(expected);
  });

  it("lists only the next few meetings that need a book", () => {
    const year = ["01", "02", "03", "04", "05", "06"].map((month) =>
      meeting(`2027-${month}-09`)
    );
    expect(home(...year).picking).toEqual([
      "2027-02-09",
      "2027-03-09",
      "2027-04-09",
    ]);
  });
});
