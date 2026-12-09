import { describe, it, expect } from "vitest";
import {
  computeClubRanking,
  MIN_READERS,
  type PersonalRankingRow,
} from "./club-ranking";

/** Rows for members' lists, best first; `unread` books get rank null. */
function ballots(
  lists: readonly (readonly string[])[],
  unread: readonly (readonly string[])[] = []
): PersonalRankingRow[] {
  return lists.flatMap((list, u) => [
    ...list.map((bookId, i) => ({ userId: `u${u}`, bookId, rank: i + 1 })),
    ...(unread[u] ?? []).map((bookId) => ({
      userId: `u${u}`,
      bookId,
      rank: null,
    })),
  ]);
}

const order = (lists: readonly (readonly string[])[]) =>
  computeClubRanking(ballots(lists)).placed.map((b) => b.bookId);

describe("computeClubRanking", () => {
  it("returns nothing for no rankings", () => {
    expect(computeClubRanking([])).toEqual({
      placed: [],
      tooFewReaders: [],
      members: 0,
      minReaders: 1,
    });
  });

  it("averages each member's 1-to-0 scores", () => {
    const { placed } = computeClubRanking(
      ballots([
        ["A", "B"],
        ["B", "A"],
        ["A", "B"],
      ])
    );
    // A: (0.75 + 0.25 + 0.75) / 3, B: (0.25 + 0.75 + 0.25) / 3
    expect(placed.map((b) => [b.bookId, b.score])).toEqual([
      ["A", 1.75 / 3],
      ["B", 1.25 / 3],
    ]);
    expect(placed[0]).toMatchObject({ readers: 3, averageRank: 4 / 3 });
  });

  it("counts every member the same, however many books they ranked", () => {
    // Each member's scores average a neutral 0.5 whatever their list length,
    // so across all books the club's scores do too. Under a points total,
    // u1's longer list handed out twice the points of u0's.
    const { placed, tooFewReaders } = computeClubRanking(
      ballots([
        ["A", "B"],
        ["B", "A", "C", "D"],
        ["C", "D", "A"],
      ])
    );
    const scores = [...placed, ...tooFewReaders].map((b) => b.score);
    expect(scores.reduce((sum, s) => sum + s, 0) / scores.length).toBeCloseTo(
      0.5
    );
  });

  it("doesn't reward a book just for having more readers", () => {
    // Everyone read M and ranked it in the middle. Only two read F, and both
    // ranked it first. A points total put M first (7 points to F's 6).
    expect(
      order([
        ["F", "X", "M"],
        ["F", "M", "Y"],
        ["X", "M", "Y"],
        ["Y", "M", "X"],
      ])
    ).toEqual(["F", "X", "M", "Y"]);
  });

  it("treats a book a member marked unread as neutral, not as last", () => {
    const { placed } = computeClubRanking(
      ballots(
        [
          ["A", "B"],
          ["A", "B"],
          ["B", "C"],
          ["C", "B"],
        ],
        [["C"], ["C"], ["A"], ["A"]]
      )
    );
    const a = placed.find((b) => b.bookId === "A")!;
    expect(a.score).toBe((0.75 + 0.75 + 0.5 + 0.5) / 4);
    expect(a.readers).toBe(2);
  });

  it(`doesn't place a book with fewer than ${MIN_READERS} readers`, () => {
    const result = computeClubRanking(
      ballots([
        ["Solo", "A", "B"],
        ["A", "B"],
        ["B", "A"],
      ])
    );
    expect(result.placed.map((b) => b.bookId)).toEqual(["A", "B"]);
    expect(result.tooFewReaders).toEqual([
      { bookId: "Solo", score: (5 / 6 + 1) / 3, readers: 1, averageRank: 1 },
    ]);
    expect(result).toMatchObject({ members: 3, minReaders: MIN_READERS });
  });

  it("places books when only one member ranked", () => {
    const result = computeClubRanking(ballots([["A", "B"]]));
    expect(result.placed.map((b) => b.bookId)).toEqual(["A", "B"]);
    expect(result.minReaders).toBe(1);
  });

  it("ignores members who only marked books unread", () => {
    const result = computeClubRanking(
      ballots([["A", "B"], ["B", "A"], []], [[], [], ["A", "B"]])
    );
    expect(result.members).toBe(2);
    expect(result.placed.every((b) => b.score === 0.5)).toBe(true);
  });

  it("breaks score ties by readers, then book id", () => {
    // B and C both score 0.5; B has more readers.
    expect(
      order([
        ["A", "B", "C"],
        ["C", "B", "A"],
        ["B", "D"],
        ["D", "B"],
      ])
    ).toEqual(["B", "A", "C", "D"]);

    const rows = [
      { userId: "u1", bookId: "b", rank: 1 },
      { userId: "u1", bookId: "a", rank: 2 },
      { userId: "u2", bookId: "a", rank: 1 },
      { userId: "u2", bookId: "b", rank: 2 },
    ];
    expect(computeClubRanking(rows).placed.map((b) => b.bookId)).toEqual([
      "a",
      "b",
    ]);
    expect(
      computeClubRanking([...rows].reverse()).placed.map((b) => b.bookId)
    ).toEqual(["a", "b"]);
  });

  it("ranks a real club's year as members' head-to-head preferences suggest", () => {
    // Book Lub's 2026 rankings. Either/or was read by half the club and beat
    // every other book its readers read; the old points total placed it 6th.
    // East of Eden had a single reader.
    const result = computeClubRanking(
      ballots([
        [
          "Dune",
          "Earthsea",
          "Woman Destroyed",
          "Rejection",
          "Buffalo Hunter",
          "Middlesex",
          "Wilderness",
          "Sweet Bean Paste",
        ],
        [
          "Dune",
          "Rejection",
          "Middlesex",
          "Wilderness",
          "Always This Year",
          "Earthsea",
          "Buffalo Hunter",
          "The Sellout",
        ],
        [
          "Always This Year",
          "Either/or",
          "Wilderness",
          "Woman Destroyed",
          "Middlesex",
          "Dune",
          "Rejection",
          "Buffalo Hunter",
          "Sweet Bean Paste",
          "The Sellout",
        ],
        [
          "East of Eden",
          "Woman Destroyed",
          "Dune",
          "Earthsea",
          "Middlesex",
          "The Sellout",
          "Wilderness",
          "Always This Year",
          "Buffalo Hunter",
          "Sweet Bean Paste",
        ],
        [
          "Either/or",
          "Always This Year",
          "Rejection",
          "Middlesex",
          "Buffalo Hunter",
          "Wilderness",
          "The Sellout",
          "Earthsea",
          "Dune",
          "Woman Destroyed",
          "Sweet Bean Paste",
        ],
        [
          "Either/or",
          "Woman Destroyed",
          "Rejection",
          "Always This Year",
          "Middlesex",
          "Dune",
          "Wilderness",
          "Earthsea",
          "Buffalo Hunter",
          "The Sellout",
          "Sweet Bean Paste",
        ],
      ])
    );
    expect(result.placed.map((b) => b.bookId)).toEqual([
      "Either/or",
      "Dune",
      "Rejection",
      "Woman Destroyed",
      "Always This Year",
      "Middlesex",
      "Earthsea",
      "Wilderness",
      "Buffalo Hunter",
      "The Sellout",
      "Sweet Bean Paste",
    ]);
    expect(result.tooFewReaders.map((b) => b.bookId)).toEqual(["East of Eden"]);
  });
});
