import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import { getBookHistory, listRepeatNominations } from "./books";

const CLUB = "22222222-0000-4000-8000-000000000001";
const ME = "11111111-0000-4000-8000-000000000001";
const BOB = "11111111-0000-4000-8000-000000000002";
const GONE = "11111111-0000-4000-8000-000000000009";
const DUNE = "33333333-0000-4000-8000-000000000001";
const EMMA = "33333333-0000-4000-8000-000000000002";
/** Dune again, from another Open Library work. */
const DUNE_2 = "33333333-0000-4000-8000-000000000003";

const book = (id: string) => ({
  id,
  title: { [DUNE]: "Dune", [EMMA]: "Emma", [DUNE_2]: "DUNE" }[id]!,
  author: id === EMMA ? "Jane Austen" : "Frank Herbert",
  cover_url: null,
});

const PAST = "2026-06-01T19:00:00Z";
const FUTURE = "2027-06-01T19:00:00Z";

/** A meeting as the first query returns it. Options are `<meeting>-<book>`. */
function meeting(
  id: string,
  nominated: string[],
  { picked = null as string | null, votingDeadline = PAST } = {}
) {
  return {
    id,
    meeting_date: PAST,
    voting_deadline: votingDeadline,
    is_finalized: picked !== null,
    themes: null,
    picked: picked && book(picked),
    book_options: nominated.map((b) => ({ id: `${id}-${b}`, books: book(b) })),
  };
}

const nomination = (id: string, addedBy: string) => ({
  id,
  added_by: addedBy,
  description_override: null,
  page_count_override: null,
  nomination_note: "Read this!",
  nominator: { name: "Bob" },
});

const votes = (id: string, byOption: Record<string, string[]>) => ({
  id,
  tally_rules: 2,
  book_options: Object.entries(byOption).map(([option, voters]) => ({
    id: option,
    votes: voters.map((user_id) => ({ user_id })),
  })),
  meeting_ranked_votes: [],
  meeting_voting_preferences: [],
});

const rank = (year: number, user_id: string, place: number) => ({
  year,
  user_id,
  rank: place,
  users: { name: user_id === ME ? "Me" : "Bob", avatar_url: null },
});

interface Rows {
  isAdmin?: boolean;
  meetings?: unknown[];
  nominations?: unknown[];
  votes?: unknown[];
  ranks?: unknown[];
  blocked?: string[];
}

async function history(rows: Rows, member = true) {
  const row = {
    ...book(DUNE),
    description: "Sand.",
    page_count: 600,
    published_year: 1965,
  };
  const fake = fakeDb(
    [
      { data: member ? { is_admin: rows.isAdmin ?? false } : null },
      { data: row },
      { data: rows.meetings ?? [] },
      { data: [{ user_id: ME }, { user_id: BOB }] },
      { data: rows.nominations ?? [] },
      { data: rows.votes ?? [] },
      { data: rows.ranks ?? [] },
    ],
    rows.blocked
  );
  const viewer: Viewer = { userId: ME, name: "Me", db: fake.db };
  const { result } = await executeOperation(getBookHistory, viewer, {
    bookClubId: CLUB,
    bookId: DUNE,
  });
  return { result, calls: fake.calls };
}

async function repeats(meetings: unknown[], member = true) {
  const fake = fakeDb([
    { data: member ? { is_admin: false } : null },
    { data: meetings },
  ]);
  const viewer: Viewer = { userId: ME, name: "Me", db: fake.db };
  const { result } = await executeOperation(listRepeatNominations, viewer, {
    bookClubId: CLUB,
  });
  return result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const decided: Rows = {
  meetings: [meeting("m1", [DUNE, EMMA], { picked: EMMA })],
  nominations: [nomination(`m1-${DUNE}`, BOB)],
  // The third voter has left the club, so they don't count.
  votes: [
    votes("m1", { [`m1-${DUNE}`]: [BOB, GONE], [`m1-${EMMA}`]: [ME, BOB] }),
  ],
};

describe("books.history", () => {
  it("refuses non-members, whatever there is to see", async () => {
    const { result } = await history(decided, false);
    expect(result).toEqual({
      success: false,
      error: "You must be a member of this book club",
      code: "refused",
    });
  });

  it("refuses a book the club never voted on, picked or ranked", async () => {
    const { result } = await history({ meetings: [meeting("m1", [EMMA])] });
    expect(result).toMatchObject({ success: false, code: "refused" });
  });

  it("says nothing of a meeting until its voting is over", async () => {
    const open = meeting("m2", [DUNE], { votingDeadline: FUTURE });
    const { result } = await history({ meetings: [open] });
    expect(result).toMatchObject({ success: false, code: "refused" });

    const both = await history({
      ...decided,
      meetings: [open, ...decided.meetings!],
    });
    expect(both.result.success && both.result.data.meetings).toHaveLength(1);
    expect(JSON.stringify(both.calls)).not.toContain("m2");
  });

  it("counts the vote like the results page, current members only", async () => {
    const { result } = await history(decided);
    expect(result).toMatchObject({
      data: {
        meetings: [
          {
            outcome: "passed_over",
            pickedTitle: "Emma",
            vote: { won: false, support: 1, voters: 2, rounds: 1 },
          },
        ],
      },
    });
  });

  it("names the nominator to admins only", async () => {
    const named = async (isAdmin: boolean) => {
      const { result } = await history({ ...decided, isAdmin });
      return result.success && result.data.meetings[0]?.nomination;
    };
    expect(await named(true)).toMatchObject({ nominatorName: "Bob" });
    expect(await named(false)).toEqual({
      id: `m1-${DUNE}`,
      isViewerNomination: false,
      nominatorName: null,
      nominationNote: "Read this!",
    });
  });

  it("drops the note of someone the viewer blocked", async () => {
    const { result } = await history({ ...decided, blocked: [BOB] });
    expect(result).toMatchObject({
      data: { meetings: [{ nomination: { nominationNote: null } }] },
    });
  });

  it("joins one book's history across its ids", async () => {
    const { result, calls } = await history({
      meetings: [
        meeting("m2", [], { picked: DUNE_2 }),
        meeting("m1", [DUNE, EMMA], { picked: EMMA }),
      ],
      nominations: decided.nominations,
      votes: decided.votes,
      ranks: [rank(2026, ME, 1), rank(2026, BOB, 2), rank(2026, ME, 3)],
    });
    expect(result).toMatchObject({
      data: {
        meetings: [
          { meetingId: "m2", outcome: "picked", nomination: null, vote: null },
          { meetingId: "m1", outcome: "passed_over" },
        ],
        // Ranked twice in a year, under two ids: the better one.
        rankings: [{ year: 2026, readers: [{ rank: 1 }, { rank: 2 }] }],
      },
    });
    expect(calls.at(-1)).toContain(
      `in("book_id", ${JSON.stringify([DUNE, DUNE_2])})`
    );
  });

  it("still shows rankings after an admin changed the meeting's pick", async () => {
    const { result } = await history({
      ranks: [rank(2025, BOB, 2), rank(2026, BOB, 1)],
    });
    expect(result).toMatchObject({
      data: { meetings: [], rankings: [{ year: 2026 }, { year: 2025 }] },
    });
  });
});

describe("books.repeatNominations", () => {
  it("refuses non-members", async () => {
    expect(await repeats([], false)).toMatchObject({ code: "refused" });
  });

  it("lists books nominated at two closed meetings, whatever their ids", async () => {
    const result = await repeats([
      meeting("m4", [EMMA], { votingDeadline: FUTURE }),
      meeting("m3", [DUNE_2]),
      meeting("m2", [EMMA], { picked: EMMA }),
      meeting("m1", [DUNE]),
    ]);
    expect(result).toMatchObject({
      success: true,
      data: { books: [{ bookId: DUNE_2, times: 2, picks: 0 }] },
    });
    expect(result.success && result.data.books).toHaveLength(1);
  });
});
