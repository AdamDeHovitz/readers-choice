import { describe, expect, it } from "vitest";
import {
  averageRankLabel,
  bookHistorySummary,
  bookOutcomeDetail,
  bookOutcomeLabel,
  nominationsLabel,
  nominatorLabel,
} from "./book-history";

const now = new Date("2026-12-05T12:00:00Z");

describe("bookOutcomeLabel", () => {
  it.each([
    ["picked", "2026-11-01T19:00:00Z", "Read"],
    ["picked", "2026-12-20T19:00:00Z", "Picked"],
    ["passed_over", "2026-11-01T19:00:00Z", "Not picked"],
    ["undecided", "2026-12-20T19:00:00Z", "Voting closed"],
  ] as const)("%s on %s: %s", (outcome, meetingDate, label) => {
    expect(bookOutcomeLabel({ outcome, meetingDate }, now)).toBe(label);
  });
});

describe("bookOutcomeDetail", () => {
  const vote = { won: false, support: 1, voters: 3, rounds: 2 };

  it("says what the club picked instead, and how the vote went", () => {
    expect(
      bookOutcomeDetail({ outcome: "passed_over", pickedTitle: "Dune", vote })
    ).toBe("The club picked Dune. Backed by 1 of 3 voters in the first round.");
  });

  it("says a book won even when the admin picked another", () => {
    expect(
      bookOutcomeDetail({
        outcome: "passed_over",
        pickedTitle: "Dune",
        vote: { won: true, support: 2, voters: 3, rounds: 1 },
      })
    ).toBe("Won the vote with 2 of 3 voters, but the club picked Dune.");
  });

  it("has nothing to say about a book picked without a vote", () => {
    expect(
      bookOutcomeDetail({ outcome: "picked", pickedTitle: null, vote: null })
    ).toBeNull();
  });
});

it("names the nominator only as far as the viewer may know", () => {
  const nomination = { isViewerNomination: false, nominatorName: null };
  expect(nominatorLabel(null)).toBeNull();
  expect(nominatorLabel(nomination)).toBeNull();
  expect(nominatorLabel({ ...nomination, nominatorName: "Bob" })).toBe("Bob");
  expect(nominatorLabel({ ...nomination, isViewerNomination: true })).toBe(
    "you"
  );
});

it("sums up nominations and picks", () => {
  expect(nominationsLabel(3, 0)).toBe("Nominated 3 times, never picked");
  expect(nominationsLabel(2, 1)).toBe("Nominated 2 times, picked once");
  expect(nominationsLabel(0, 2)).toBe("Picked 2 times");

  const nomination = { isViewerNomination: false, nominatorName: null };
  const lost = { outcome: "passed_over", nomination } as const;
  expect(bookHistorySummary([lost])).toBeNull();
  expect(
    bookHistorySummary([{ outcome: "picked", nomination: null }, lost])
  ).toBe("Nominated once, picked for another meeting");
  expect(
    bookHistorySummary([
      { outcome: "picked", nomination: null },
      { outcome: "picked", nomination: null },
      lost,
    ])
  ).toBe("Nominated once, picked for 2 other meetings");
  expect(bookHistorySummary([{ outcome: "picked", nomination }, lost])).toBe(
    "Nominated 2 times, picked once"
  );
});

it("averages ranks only when there are some to average", () => {
  expect(averageRankLabel([{ rank: 1 }])).toBeNull();
  expect(averageRankLabel([{ rank: 1 }, { rank: 2 }])).toBe("Average rank 1.5");
});
