import { describe, expect, it } from "vitest";
import {
  adminTodo,
  clubHomeMeetings,
  otherMeetingAction,
  getMeetingPhase,
  isMeetingMoved,
  isNominationClosed,
  isVotingClosed,
  splitMeetingTimeline,
  upNextAction,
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

describe("isMeetingMoved", () => {
  it.each([
    ["to another day", "2026-05-03T12:00:00Z", "2026-05-04T12:00:00Z", true],
    ["by minutes", "2026-05-03T12:00:00Z", "2026-05-03T12:30:00Z", true],
    ["while under way", "2026-05-01T11:00:00Z", "2026-05-03T12:00:00Z", true],
    [
      "only in zone",
      "2026-05-03T12:00:00Z",
      "2026-05-03T08:00:00-04:00",
      false,
    ],
    ["only in seconds", "2026-05-03T12:00:42Z", "2026-05-03T12:00:00Z", false],
    ["once over", "2026-05-01T10:00:00Z", "2026-05-03T12:00:00Z", false],
    ["into the past", "2026-05-03T12:00:00Z", "2026-04-03T12:00:00Z", false],
  ])("%s", (_, from, to, moved) => {
    expect(isMeetingMoved(from, to, now)).toBe(moved);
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
    isFinalized = false,
    nominationCount = 2
  ) => ({ isFinalized, nominationDeadline, votingDeadline, nominationCount });

  it("names the deadline of the open phase", () => {
    expect(upNextDeadline(schedule(after, after), false, now)).toEqual({
      label: "Nominations close",
      at: after,
    });
    expect(upNextDeadline(schedule(before, after), false, now)).toEqual({
      label: "Voting closes",
      at: after,
    });
  });

  it("says the club is waiting once both deadlines pass", () => {
    for (const nominated of [2, 0]) {
      const meeting = schedule(before, before, false, nominated);
      expect(upNextDeadline(meeting, false, now)).toEqual({
        label: "Waiting for an admin to pick the book",
        at: null,
      });
    }
  });

  it("tells admins why it's their turn", () => {
    expect(upNextDeadline(schedule(before, before), true, now)).toEqual({
      label: "Voting closed",
      at: before,
    });
    expect(
      upNextDeadline(schedule(before, before, false, 0), true, now)
    ).toEqual({ label: "No books nominated", at: null });
  });

  it("has nothing to say without a deadline or once finalized", () => {
    expect(upNextDeadline(schedule(null, null), false, now)).toBeNull();
    expect(upNextDeadline(schedule(before, null), false, now)).toBeNull();
    expect(upNextDeadline(schedule(after, after, true), false, now)).toBeNull();
  });
});

describe("upNextAction", () => {
  it.each([
    ["nominating", after, after, 0, "Nominate a book", "Nominate a book"],
    ["voting", before, after, 2, "Vote on the book", "Vote on the book"],
    ["voting on nothing", before, after, 0, "View meeting", "Set the book"],
    ["voting closed", before, before, 2, "See the results", "Pick the book"],
    ["closed with no books", before, before, 0, "View meeting", "Set the book"],
  ])(
    "%s",
    (_, nominationDeadline, votingDeadline, nominationCount, member, admin) => {
      const meeting = {
        isFinalized: false,
        nominationDeadline,
        votingDeadline,
        nominationCount,
      };
      expect(upNextAction(meeting, false, now)).toBe(member);
      expect(upNextAction(meeting, true, now)).toBe(admin);
      const picked = { ...meeting, isFinalized: true };
      expect(upNextAction(picked, true, now)).toBe("View meeting");
      expect(adminTodo(picked, now)).toBeNull();
    }
  );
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
    nominationDeadline: null as string | null,
    votingDeadline: null as string | null,
    selectedBook: book === null ? null : { title: book },
  });
  const closedOn = (nominations: string, voting: string) => ({
    nominationDeadline: `${nominations}T19:00:00Z`,
    votingDeadline: `${voting}T19:00:00Z`,
  });
  type Meeting = ReturnType<typeof meeting>;
  const home = (...meetings: Meeting[]) => {
    const { next, others, lastRead } = clubHomeMeetings(meetings, today);
    return {
      next: next?.day ?? null,
      others: others.map((m) => m.day),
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
    ["a new club", [], { next: null, others: [], lastRead: null }],
    [
      "only past meetings",
      [nov, dec],
      { next: null, others: [], lastRead: "2026-12-15" },
    ],
    [
      "the next book is being picked",
      [dec, jan],
      { next: "2027-01-12", others: [], lastRead: "2026-12-15" },
    ],
    [
      "the next book is picked",
      [dec, janPicked],
      { next: "2027-01-12", others: [], lastRead: null },
    ],
    [
      "the next book is picked and a later one isn't",
      [dec, janPicked, feb],
      { next: "2027-01-12", others: ["2027-02-09"], lastRead: null },
    ],
    [
      "a later book is picked before the next one",
      [dec, jan, febPicked],
      { next: "2027-01-12", others: ["2027-02-09"], lastRead: "2026-12-15" },
    ],
    [
      "the next two books are picked",
      [dec, janPicked, febPicked],
      { next: "2027-01-12", others: ["2027-02-09"], lastRead: null },
    ],
    [
      "the last meeting's book was never recorded",
      [
        nov,
        { ...meeting("2026-12-15"), ...closedOn("2026-12-01", "2026-12-05") },
        jan,
      ],
      {
        next: "2027-01-12",
        others: ["2026-12-15"],
        lastRead: "2026-11-11",
      },
    ],
    [
      "several books are being picked",
      [mar, feb, jan],
      {
        next: "2027-01-12",
        others: ["2027-02-09", "2027-03-09"],
        lastRead: null,
      },
    ],
    [
      "the last meeting never closed its voting",
      [nov, meeting("2026-12-15")],
      { next: null, others: [], lastRead: "2026-11-11" },
    ],
    [
      "a finalized meeting lost its book",
      [dec, { ...jan, isFinalized: true }, { ...feb, isFinalized: true }],
      { next: "2027-01-12", others: [], lastRead: "2026-12-15" },
    ],
  ])("%s", (_, meetings, expected) => {
    expect(home(...meetings)).toEqual(expected);
  });

  it("keeps a meeting next while it's under way, then moves on", () => {
    const at = (time: string, m: Meeting) =>
      clubHomeMeetings([nov, m], new Date(`2026-12-15T${time}Z`));
    const unpicked = meeting("2026-12-15");
    expect(at("20:59:59", dec)).toMatchObject({ next: dec, lastRead: null });
    expect(at("21:00:00", dec)).toMatchObject({ next: null, lastRead: dec });
    expect(at("20:59:59", unpicked)).toMatchObject({
      next: unpicked,
      lastRead: nov,
    });
    expect(at("21:00:00", unpicked)).toMatchObject({
      next: null,
      lastRead: nov,
    });
  });

  it("lists a later vote however far down it is", () => {
    const months = ["01", "02", "03", "04", "05"].map((month) =>
      meeting(`2027-${month}-09`)
    );
    const vote = {
      ...meeting("2027-06-09"),
      ...closedOn("2026-12-20", "2026-12-30"),
    };
    expect(home(...months, vote).others).toEqual([
      "2027-02-09",
      "2027-03-09",
      "2027-04-09",
      "2027-06-09",
    ]);
  });

  it("lists only the next few later meetings", () => {
    const year = ["01", "02", "03", "04", "05", "06"].map((month) =>
      meeting(`2027-${month}-09`)
    );
    expect(home(...year).others).toEqual([
      "2027-02-09",
      "2027-03-09",
      "2027-04-09",
    ]);
  });
});

describe("otherMeetingAction", () => {
  const meeting = {
    isFinalized: false,
    nominationDeadline: before,
    votingDeadline: after,
    nominationCount: 2,
    selectedBook: null,
  };

  it("offers the book once there is one, else the phase's step", () => {
    expect(otherMeetingAction(meeting, false, now)).toBe("Vote on the book");
    expect(
      otherMeetingAction(
        { ...meeting, isFinalized: true, selectedBook: { title: "Dune" } },
        true,
        now
      )
    ).toBe("Read Dune");
  });

  it("asks an admin to pick the book once voting has closed", () => {
    const closed = { ...meeting, votingDeadline: before };
    expect(otherMeetingAction(closed, true, now)).toBe("Pick the book");
    expect(otherMeetingAction(closed, false, now)).toBe("See the results");
  });
});
