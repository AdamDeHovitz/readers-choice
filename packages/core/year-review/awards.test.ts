import { describe, expect, it } from "vitest";
import { computeClubRanking } from "../club-ranking";
import { AWARDS, computeYearReview, type ComputedAward } from "./awards";
import type {
  YearMeeting,
  YearMember,
  YearOption,
  YearRanking,
  YearReviewInput,
} from "./stats";

const members: YearMember[] = ["ann", "ben", "cat", "dan", "eve"].map(
  (userId) => ({ userId, name: userId.toUpperCase(), joinedAt: null })
);

function option(
  meeting: number,
  letter: string,
  addedBy: string | null,
  extra: Partial<YearOption> = {}
): YearOption {
  return {
    optionId: `m${meeting}-${letter}`,
    bookId: `book-${meeting}-${letter}`,
    title: `Book ${meeting}${letter.toUpperCase()}`,
    author: `Author ${meeting}${letter}`,
    coverUrl: null,
    pageCount: 300,
    addedBy,
    createdAt: `2026-0${meeting}-01T0${letter.charCodeAt(0) - 96}:00:00Z`,
    ...extra,
  };
}

/** A meeting with approval ballots; `votes` maps voter to approved letters. */
function meeting(
  n: number,
  options: YearOption[],
  votes: Record<string, string[]>,
  winner: string | null,
  extra: Partial<YearMeeting> = {}
): YearMeeting {
  return {
    id: `meeting-${n}`,
    meetingDate: `2026-0${n}-15T12:00:00Z`,
    votingDeadline: `2026-0${n}-10T12:00:00Z`,
    tallyRules: 2,
    pick: winner
      ? {
          bookId: `book-${n}-${winner}`,
          title: `Book ${n}${winner.toUpperCase()}`,
          coverUrl: null,
          pageCount: n === 4 ? 900 : 300,
        }
      : null,
    themeSubmittedBy: null,
    options,
    approvalBallots: Object.entries(votes).map(([odId, letters]) => ({
      odId,
      approvedBookIds: letters.map((l) => `m${n}-${l}`),
    })),
    rankedBallots: [],
    lastVoteAt: Object.keys(votes).map((userId, i) => ({
      userId,
      at: `2026-0${n}-0${i + 1}T12:00:00Z`,
    })),
    ...extra,
  };
}

// Ann nominates the winner three times; Eve always votes against the room.
const meetings: YearMeeting[] = [
  meeting(
    1,
    [
      option(1, "a", "ann"),
      option(1, "b", "ben"),
      option(1, "c", "eve"),
      option(1, "d", null),
    ],
    { ann: ["a"], ben: ["a", "b"], cat: ["a"], dan: ["a"], eve: ["c", "d"] },
    "a"
  ),
  meeting(
    2,
    [
      option(2, "a", "ann"),
      option(2, "b", "cat"),
      option(2, "c", "eve"),
      option(2, "d", null),
    ],
    { ann: ["a"], ben: ["a"], cat: ["b"], dan: ["a", "b"], eve: ["c", "d"] },
    "a"
  ),
  meeting(
    3,
    [
      option(3, "a", "ben"),
      option(3, "b", "ann"),
      option(3, "c", "dan"),
      option(3, "d", null),
    ],
    { ann: ["b"], ben: ["a", "b"], cat: ["b"], dan: ["b", "c"], eve: ["d"] },
    "b"
  ),
  meeting(
    4,
    [
      option(4, "a", "cat", { pageCount: 900 }),
      option(4, "b", "eve"),
      option(4, "c", "ann"),
      option(4, "d", null),
    ],
    { ann: ["a"], ben: ["a"], cat: ["a"], dan: ["b"], eve: ["b", "d"] },
    "a"
  ),
];

/** Every nominated book, as the ranked books unless a test says otherwise. */
const nominatedBooks = meetings.flatMap((m) =>
  m.options.map(({ bookId, title, coverUrl }) => ({ bookId, title, coverUrl }))
);

function review(overrides: Partial<YearReviewInput> = {}) {
  const awards = computeYearReview({
    year: 2026,
    members,
    meetings,
    rankings: [],
    rankedBooks: nominatedBooks,
    ...overrides,
  });
  return (key: string): ComputedAward => {
    const award = awards.find((a) => a.key === key);
    if (!award) throw new Error(`No award ${key}`);
    return award;
  };
}

function winners(award: ComputedAward) {
  if (award.outcome.status !== "ready") {
    throw new Error(`${award.key}: ${award.outcome.reason}`);
  }
  return award.outcome.winners;
}

describe("computeYearReview", () => {
  it("returns every award once, in catalog order", () => {
    const keys = computeYearReview({
      year: 2026,
      members,
      meetings,
      rankings: [],
      rankedBooks: [],
    }).map((a) => a.key);
    expect(keys).toEqual(AWARDS.map((a) => a.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("starts with the club, then members, and ends with books", () => {
    const kinds = AWARDS.map((a) => a.kind);
    expect(kinds[0]).toBe("club");
    const firstBook = kinds.indexOf("book");
    expect(kinds.slice(1, firstBook).every((k) => k === "member")).toBe(true);
    expect(kinds.slice(firstBook).every((k) => k === "book")).toBe(true);
  });

  it("places tied runners-up together, as 1, 2, 3, 3", () => {
    const award = review()("most-nominations");
    if (award.outcome.status !== "ready") throw new Error("not ready");
    expect(award.display).toBe("podium");
    expect(
      [...award.outcome.winners, ...award.outcome.runnersUp].map(
        (e) => `${e.place} ${e.name} ${e.stat}`
      )
    ).toEqual([
      "1 ANN 4 nominations",
      "2 EVE 3 nominations",
      "3 BEN 2 nominations",
      "3 CAT 2 nominations",
    ]);
  });

  it("shares first place on a tie and skips to 3rd, never splitting a tie", () => {
    // Eve gets a 4th nomination, tying Ann; Ben and Cat tie on 2.
    const tied = meetings.map((m) =>
      m.id === "meeting-1"
        ? { ...m, options: [...m.options, option(1, "e", "eve")] }
        : m
    );
    const award = review({ meetings: tied })("most-nominations");
    if (award.outcome.status !== "ready") throw new Error("not ready");
    expect(
      [...award.outcome.winners, ...award.outcome.runnersUp].map(
        (e) => `${e.place} ${e.name}`
      )
    ).toEqual(["1 ANN", "1 EVE", "3 BEN", "3 CAT"]);
  });

  it("ranks low-is-best awards from the lowest score", () => {
    const award = review()("buzzer-beater");
    if (award.outcome.status !== "ready") throw new Error("not ready");
    expect(award.outcome.winners.map((e) => e.place)).toEqual([1]);
    expect(
      award.outcome.runnersUp.every((e) => e.place > 1 && e.place <= 3)
    ).toBe(true);
  });

  it("names no runners-up where a ranking could sting", () => {
    const get = review();
    for (const key of ["independent-thinker", "discerning-palate"]) {
      const award = get(key);
      expect(
        award.outcome.status === "ready" && award.outcome.runnersUp
      ).toEqual([]);
    }
  });

  it("names no runner-up for Buyer's Remorse", () => {
    const rankings = ["ann", "ben", "cat"].flatMap((userId) => [
      { userId, bookId: "book-4-a", rank: 1 },
      { userId, bookId: "book-1-a", rank: 2 },
      { userId, bookId: "book-2-a", rank: 3 },
    ]);
    const award = review({ rankings })("buyers-remorse");
    expect(award.outcome.status === "ready" && award.outcome.runnersUp).toEqual(
      []
    );
  });

  it("says why when no meeting had votes", () => {
    const award = review({ meetings: [] })("hit-maker");
    expect(award.outcome).toEqual({
      status: "not_enough_data",
      reason: "No meetings had votes in 2026.",
    });
  });

  it("names the winning books behind Hit Maker", () => {
    const award = review()("hit-maker");
    expect(winners(award)).toEqual([
      {
        place: 1,
        name: "ANN",
        stat: "3 winning picks",
        detail: "Book 1A, Book 2A, Book 3B",
        coverUrl: null,
      },
    ]);
    expect(award.outcome.status === "ready" && award.outcome.runnersUp).toEqual(
      [
        {
          place: 2,
          name: "CAT",
          stat: "1 winning pick",
          detail: "Book 4A",
          coverUrl: null,
        },
      ]
    );
  });

  it("counts every pick in the year in numbers, voted on or not", () => {
    const unvoted = meeting(5, [], {}, null, {
      pick: {
        bookId: "either-or",
        title: "Either/Or",
        coverUrl: null,
        pageCount: 800,
      },
    });
    // Picked again at a second meeting: counted twice, not guessed away.
    const again = meeting(6, [], {}, null, {
      pick: {
        bookId: "either-or",
        title: "Either/Or",
        coverUrl: null,
        pageCount: 800,
      },
    });
    const award = review({ meetings: [...meetings, unvoted, again] })(
      "year-in-numbers"
    );
    expect(winners(award).slice(0, 2)).toEqual([
      {
        place: 1,
        name: "6 books",
        stat: "read this year",
        detail: null,
        coverUrl: null,
      },
      {
        place: 1,
        name: "3,400 pages",
        stat: "across the books we read",
        detail: null,
        coverUrl: null,
      },
    ]);
    expect(winners(award)[3].stat).toBe("cast by 5 members in 4 votes");
  });

  it("gives the year in numbers for a year without any votes", () => {
    const unvoted = meeting(5, [], {}, null, {
      pick: { bookId: "dune", title: "Dune", coverUrl: null, pageCount: 600 },
    });
    const get = review({ meetings: [unvoted] });
    expect(winners(get("year-in-numbers")).map((w) => w.name)).toEqual([
      "1 book",
      "600 pages",
    ]);
    expect(get("hit-maker").outcome.status).toBe("not_enough_data");
  });

  it("lets everyone tied at the top share an award", () => {
    expect(
      winners(review()("most-dedicated-voter")).map((w) => w.name)
    ).toEqual(["ANN", "BEN", "CAT", "DAN", "EVE"]);
  });

  it("counts attendance from a member's join date, or their first vote if earlier", () => {
    const late = members.map((m) =>
      m.userId === "ann" ? { ...m, joinedAt: "2026-12-01T00:00:00Z" } : m
    );
    const lateMeetings = meetings.map((m) =>
      m.id === "meeting-1"
        ? {
            ...m,
            approvalBallots: m.approvalBallots.filter((b) => b.odId !== "ben"),
          }
        : m
    );
    const award = review({ members: late, meetings: lateMeetings })(
      "most-dedicated-voter"
    );
    const ann = winners(award).find((w) => w.name === "ANN");
    expect(ann?.stat).toBe("voted in 4 of 4 meetings");
    expect(winners(award).map((w) => w.name)).not.toContain("BEN");
  });

  it("ignores meetings without votes, such as ones entered after the fact", () => {
    const backfilled = meeting(
      5,
      [option(5, "a", "ben"), option(5, "b", "ben")],
      {},
      "a"
    );
    const award = review({ meetings: [...meetings, backfilled] })("hit-maker");
    expect(winners(award).map((w) => w.name)).toEqual(["ANN"]);
  });

  it("gives awards for people only to current members", () => {
    const award = review({
      members: members.filter((m) => m.userId !== "ann"),
    })("hit-maker");
    expect(winners(award).map((w) => w.name)).toEqual(["CAT"]);
  });

  it("finds the voter most in step with the group and the one least", () => {
    expect(winners(review()("hive-mind")).map((w) => w.name)).not.toContain(
      "EVE"
    );
    expect(winners(review()("independent-thinker")).map((w) => w.name)).toEqual(
      ["EVE"]
    );
  });

  it("counts who backed the eventual winner", () => {
    const [top] = winners(review()("bellwether"));
    expect(top).toMatchObject({
      name: "ANN",
      stat: "backed the winner in 4 of 4 votes",
    });
  });

  it("reports the longest pick in pages", () => {
    expect(winners(review()("doorstopper"))[0]).toMatchObject({
      name: "Book 4A",
      stat: "900 pages",
      detail: "April",
    });
  });

  it("describes a tie decided by the tiebreak as a photo finish", () => {
    const tied = meeting(
      6,
      [option(6, "a", "ann"), option(6, "b", "ben")],
      { ann: ["a"], ben: ["b"], cat: ["a"], dan: ["b"] },
      "a"
    );
    const top = winners(
      review({ meetings: [...meetings, tied] })("photo-finish")
    );
    expect(top[0].stat).toMatch(/^tied 2–2 with Book 6B/);
  });

  it("skips round stats when an admin finalized a book the tally didn't pick", () => {
    const overridden = meetings.map((m, i) =>
      i === 0
        ? {
            ...m,
            pick: {
              bookId: "book-1-c",
              title: "Book 1C",
              coverUrl: null,
              pageCount: 300,
            },
          }
        : m
    );
    const landslide = winners(review({ meetings: overridden })("landslide"));
    expect(landslide.map((w) => w.name)).not.toContain("Book 1C");
  });

  it("waits for enough year rankings", () => {
    const rankings: YearRanking[] = [
      { userId: "ann", bookId: "book-1-a", rank: 1 },
      { userId: "ann", bookId: "book-2-a", rank: 2 },
    ];
    expect(review({ rankings })("book-of-the-year").outcome).toEqual({
      status: "not_enough_data",
      reason: "1 member ranked 2026's books so far; needs 3.",
    });
  });

  it("crowns the book of the year from combined rankings", () => {
    const rankings: YearRanking[] = ["ann", "ben", "cat"].flatMap((userId) => [
      { userId, bookId: "book-4-a", rank: 1 },
      { userId, bookId: "book-1-a", rank: 2 },
      { userId, bookId: "book-2-a", rank: userId === "cat" ? null : 3 },
    ]);
    const get = review({ rankings });
    expect(winners(get("book-of-the-year"))[0]).toMatchObject({
      name: "Book 4A",
      stat: "scored 81 of 100",
    });
    expect(winners(get("buyers-remorse"))[0].name).toBe("Book 1A");
  });

  it("ranks a book picked without a vote, as the Club ranking does", () => {
    // Chosen outright: in everyone's rankings but never nominated.
    const outright = {
      bookId: "book-outright",
      title: "Outright",
      coverUrl: null,
    };
    const rankings: YearRanking[] = ["ann", "ben", "cat"].flatMap((userId) => [
      { userId, bookId: "book-outright", rank: 1 },
      { userId, bookId: "book-4-a", rank: 2 },
      { userId, bookId: "book-1-a", rank: 3 },
    ]);
    const get = review({
      rankings,
      rankedBooks: [...nominatedBooks, outright],
    });
    expect(winners(get("book-of-the-year"))[0]?.name).toBe("Outright");
    expect(winners(get("buyers-remorse"))[0]?.name).toBe("Book 1A");
    expect(computeClubRanking(rankings).placed[0]?.bookId).toBe(
      "book-outright"
    );
  });

  it("pairs members by how alike their year rankings are", () => {
    const books = ["b1", "b2", "b3", "b4", "b5", "b6"];
    const ranked = (userId: string, order: string[]): YearRanking[] =>
      order.map((bookId, i) => ({ userId, bookId, rank: i + 1 }));
    const rankings: YearRanking[] = [
      ...ranked("ann", books),
      // Ben matches Ann on the five books he read; b6 isn't held against him.
      ...ranked("ben", ["b1", "b2", "b3", "b4", "b5"]),
      { userId: "ben", bookId: "b6", rank: null },
      ...ranked("cat", [...books].reverse()),
      ...ranked("dan", ["b2", "b1", "b3", "b5", "b4", "b6"]),
      // Too few books in common with anyone.
      ...ranked("eve", ["b1", "b2", "b3", "b4"]),
    ];
    const get = review({ rankings });

    const kindred = get("kindred-spirits").outcome;
    expect(kindred).toMatchObject({
      status: "ready",
      winners: [
        {
          name: "ANN & BEN",
          stat: "agreement 1.00",
          detail: "across 5 books they both ranked",
        },
      ],
    });
    expect(
      kindred.status === "ready" && kindred.runnersUp.map((e) => e.name)
    ).toEqual(["ANN & DAN", "BEN & DAN"]);

    const opposites = get("opposites-attract").outcome;
    expect(opposites).toMatchObject({
      status: "ready",
      winners: [
        { name: "ANN & CAT", stat: "agreement -1.00" },
        { name: "BEN & CAT", stat: "agreement -1.00" },
      ],
      runnersUp: [],
    });
  });

  it("waits for two members who ranked enough of the same books", () => {
    const rankings: YearRanking[] = ["ann", "ben"].flatMap((userId) =>
      ["b1", "b2", "b3", "b4"].map((bookId, i) => ({
        userId,
        bookId,
        rank: i + 1,
      }))
    );
    expect(review({ rankings })("kindred-spirits").outcome).toEqual({
      status: "not_enough_data",
      reason: "Needs two members who both ranked 5 of 2026's books.",
    });
  });

  it("never calls a clashing pair kindred, or an agreeing pair opposite", () => {
    const ranked = (userId: string, order: string[]): YearRanking[] =>
      order.map((bookId, i) => ({ userId, bookId, rank: i + 1 }));
    const books = ["b1", "b2", "b3", "b4", "b5"];
    const clash = review({
      rankings: [
        ...ranked("ann", books),
        ...ranked("ben", [...books].reverse()),
      ],
    });
    expect(clash("kindred-spirits").outcome).toEqual({
      status: "not_enough_data",
      reason: "No two members' rankings lined up this year.",
    });
    const agree = review({
      rankings: [...ranked("ann", books), ...ranked("ben", books)],
    });
    expect(agree("opposites-attract").outcome).toEqual({
      status: "not_enough_data",
      reason: "No two members' rankings were at odds this year.",
    });
  });

  it("doesn't crown a book only one member read", () => {
    const rankings: YearRanking[] = [
      { userId: "ann", bookId: "book-2-a", rank: 1 },
      { userId: "ann", bookId: "book-1-a", rank: 2 },
      { userId: "ann", bookId: "book-4-a", rank: 3 },
      { userId: "ben", bookId: "book-1-a", rank: 1 },
      { userId: "ben", bookId: "book-4-a", rank: 2 },
      { userId: "cat", bookId: "book-4-a", rank: 1 },
      { userId: "cat", bookId: "book-1-a", rank: 2 },
    ];
    expect(
      winners(review({ rankings })("book-of-the-year")).map((w) => w.name)
    ).toEqual(["Book 1A"]);
  });

  it("finds an author who lost and later won", () => {
    const sameAuthor = meetings.map((m) =>
      m.id === "meeting-1"
        ? {
            ...m,
            options: m.options.map((o) =>
              o.optionId === "m1-b" ? { ...o, author: "Le Guin" } : o
            ),
          }
        : m.id === "meeting-3"
          ? {
              ...m,
              options: m.options.map((o) =>
                o.optionId === "m3-b"
                  ? { ...o, author: "Le Guin, A. Translator" }
                  : o
              ),
            }
          : m
    );
    expect(
      winners(review({ meetings: sameAuthor })("comeback-author"))
    ).toEqual([
      {
        place: 1,
        name: "Le Guin",
        stat: "won with Book 3B in March",
        detail: "after losing with Book 1B in January",
        coverUrl: null,
      },
    ]);
  });
});
