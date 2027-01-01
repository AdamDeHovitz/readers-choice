import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as rankings from "./rankings";

const CLUB = "22222222-0000-4000-8000-000000000001";
const ME = "11111111-0000-4000-8000-000000000003";
const A = "33333333-0000-4000-8000-000000000001";
const B = "33333333-0000-4000-8000-000000000002";
const OTHER = "33333333-0000-4000-8000-000000000009";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  const viewer: Viewer = { userId: ME, name: "Me", db: fake.db };
  return { viewer, ...fake };
}

const member = { data: { is_admin: false } };
const pick = (id: string, meeting_date: string) => ({
  meeting_date,
  selected_book_id: id,
  books: { id, title: id, author: "Someone", cover_url: null },
});
const picks = { data: [pick(A, "2026-03-01"), pick(B, "2026-06-01")] };

describe("who can see rankings", () => {
  it.each([
    [rankings.getMyRanking, {}],
    [rankings.getClubRanking, {}],
    [rankings.getBookReaders, { bookId: A, year: 2026 }],
  ] as const)("refuses non-members", async (op, input) => {
    const rows = { data: [] };
    const { viewer } = viewerWith([{ data: null }, rows, rows]);
    const { result } = await executeOperation(op as never, viewer, {
      bookClubId: CLUB,
      ...input,
    });
    expect(result).toEqual({
      success: false,
      error: "You must be a member of this book club",
      code: "refused",
    });
  });

  it("refuses to save a non-member's ranking before reading anything", async () => {
    const { viewer, calls } = viewerWith([{ data: null }]);
    const { result } = await executeOperation(rankings.saveMyRanking, viewer, {
      bookClubId: CLUB,
      year: 2026,
      ranking: [A],
      notRead: [],
    });
    expect(result).toMatchObject({ success: false, code: "refused" });
    expect(calls).toHaveLength(1);
  });
});

describe("getMyRanking", () => {
  it("shows the latest year by default, ranked books first", async () => {
    const { viewer } = viewerWith([
      member,
      { data: [pick(OTHER, "2025-02-01"), ...picks.data] },
      {
        data: [
          { book_id: B, year: 2026, rank: 1 },
          // Another year's rank for the same book doesn't count here.
          { book_id: A, year: 2025, rank: 1 },
        ],
      },
    ]);
    const { result } = await executeOperation(rankings.getMyRanking, viewer, {
      bookClubId: CLUB,
    });
    expect(result).toMatchObject({
      success: true,
      data: {
        year: 2026,
        years: [2026, 2025],
        books: [
          { id: B, rank: 1 },
          { id: A, rank: null },
        ],
      },
    });
  });

  it("works for a club with a meeting from before 2000", async () => {
    const old = { data: [pick(A, "1998-05-01")] };
    const { viewer } = viewerWith([member, old, { data: [] }]);
    const { result } = await executeOperation(rankings.getMyRanking, viewer, {
      bookClubId: CLUB,
    });
    expect(result).toMatchObject({
      success: true,
      data: { year: 1998, years: [1998] },
    });
  });

  it("lists a book picked twice in a year once", async () => {
    const twice = { data: [pick(A, "2026-03-01"), pick(A, "2026-09-01")] };
    const { viewer } = viewerWith([member, twice, { data: [] }]);
    const { result } = await executeOperation(rankings.getMyRanking, viewer, {
      bookClubId: CLUB,
    });
    expect(result).toMatchObject({ data: { books: [{ id: A }] } });
    expect(result.success && result.data.books).toHaveLength(1);
  });

  it("has no year when the club hasn't picked a book", async () => {
    const { viewer } = viewerWith([member, { data: [] }, { data: [] }]);
    const { result } = await executeOperation(rankings.getMyRanking, viewer, {
      bookClubId: CLUB,
    });
    expect(result).toMatchObject({
      data: { year: null, years: [], books: [] },
    });
  });
});

describe("getClubRanking", () => {
  const ranked = (year: number, title: string) => ({
    user_id: ME,
    book_id: A,
    rank: 1,
    year,
    books: { id: A, title, author: "Someone", cover_url: null },
  });
  const read = async (results: Parameters<typeof fakeDb>[0], year?: number) => {
    const { viewer, calls } = viewerWith([member, ...results]);
    const { result } = await executeOperation(rankings.getClubRanking, viewer, {
      bookClubId: CLUB,
      year,
    });
    if (!result.success) throw new Error(result.error);
    const { placed, tooFewReaders } = result.data;
    const titles = [...placed, ...tooFewReaders].map((book) => book.title);
    return { ...result.data, titles, calls };
  };

  it("shows the year asked for", async () => {
    const { year, titles, calls } = await read(
      [
        { data: [{ year: 2024 }, { year: 2025 }] },
        { data: [ranked(2024, "From 2024")] },
      ],
      2024
    );
    expect(year).toBe(2024);
    expect(titles).toEqual(["From 2024"]);
    expect(calls).toHaveLength(3);
  });

  it("falls back to the latest year with rankings, and shows that year's", async () => {
    const { year, years, titles, calls } = await read(
      [
        { data: [{ year: 2001 }, { year: 2003 }] },
        { data: [] },
        { data: [ranked(2003, "From 2003")] },
      ],
      2002
    );
    expect(year).toBe(2003);
    expect(years).toEqual([2003, 2001]);
    expect(titles).toEqual(["From 2003"]);
    expect(calls[3]).toContain('eq("year", 2003)');
  });
});

describe("saveMyRanking", () => {
  const save = (viewer: Viewer, ranking: string[], notRead: string[]) =>
    executeOperation(rankings.saveMyRanking, viewer, {
      bookClubId: CLUB,
      year: 2026,
      ranking,
      notRead,
    });

  it("saves the order as ranks, and refreshes the awards made from them", async () => {
    const { viewer, calls } = viewerWith([member, picks, {}]);
    expect(await save(viewer, [B], [A])).toEqual({
      result: { success: true, data: undefined },
      invalidated: [
        ["club", CLUB, "rankings"],
        ["club", CLUB, "books"],
        ["club", CLUB, "yearReview", "2026"],
      ],
    });
    expect(calls[2][0]).toContain(
      `"p_ranked":[{"book_id":"${B}","rank":1}],"p_unread":["${A}"]`
    );
  });

  it.each([
    ["a book twice", [A, A], []],
    ["a book both ranked and not read", [A], [A]],
    ["a book the club didn't pick that year", [OTHER], []],
  ])("refuses %s without writing", async (_, ranking, notRead) => {
    const { viewer, calls } = viewerWith([member, picks]);
    expect((await save(viewer, ranking, notRead)).result).toMatchObject({
      success: false,
      code: "refused",
    });
    expect(calls).toHaveLength(2);
  });
});
