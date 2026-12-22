import { describe, expect, it } from "vitest";
import {
  inFirstSeenOrder,
  leadingThemeId,
  matchingThemeNames,
  themeBallot,
  themeDeletionBlocker,
  themeShelf,
  withUpvoteToggled,
} from "./themes";

const me = { userId: "me", isAdmin: false };
const admin = { userId: "me", isAdmin: true };
const unused = (submittedBy: string | null) => ({ submittedBy, timesUsed: 0 });

describe("themeDeletionBlocker", () => {
  it("lets the submitter or an admin delete an unused theme", () => {
    expect(themeDeletionBlocker(unused("me"), me)).toBeNull();
    expect(themeDeletionBlocker(unused("someone-else"), admin)).toBeNull();
    expect(themeDeletionBlocker(unused(null), admin)).toBeNull();
  });

  it("blocks other members", () => {
    expect(themeDeletionBlocker(unused("someone-else"), me)).toBe(
      "You can only delete themes you submitted or be an admin"
    );
    expect(themeDeletionBlocker(unused(null), me)).not.toBeNull();
  });

  it("blocks everyone once a meeting uses the theme", () => {
    const used = { submittedBy: "me", timesUsed: 1 };
    expect(themeDeletionBlocker(used, admin)).toBe(
      "Cannot delete theme that has been used in meetings"
    );
  });
});

describe("themeBallot", () => {
  const theme = (
    id: string,
    upvoteCount: number,
    timesUsed: number,
    createdAt: string | null
  ) => ({
    id,
    upvoteCount,
    timesUsed,
    createdAt,
  });
  const themes = [
    theme("old-popular", 3, 0, "2026-01-01"),
    theme("new-popular", 3, 0, "2026-03-01"),
    theme("unpopular", 0, 0, "2026-04-01"),
    theme("used", 5, 2, "2025-01-01"),
    theme("undated", 3, 0, null),
  ];
  const ids = (list: { id: string }[]) => list.map((t) => t.id);

  it("shows unused themes by upvotes, then newest first", () => {
    expect(ids(themeBallot(themes))).toEqual([
      "new-popular",
      "old-popular",
      "undated",
      "unpopular",
    ]);
  });

  it("doesn't reorder the input", () => {
    const before = ids(themes);
    themeBallot(themes);
    expect(ids(themes)).toEqual(before);
  });
});

describe("withUpvoteToggled", () => {
  const themes = [
    { id: "a", upvoteCount: 2, userHasUpvoted: true },
    { id: "b", upvoteCount: 0, userHasUpvoted: false },
  ];

  it("adds or removes the viewer's upvote on that theme only", () => {
    expect(withUpvoteToggled(themes, "a")).toEqual([
      { id: "a", upvoteCount: 1, userHasUpvoted: false },
      themes[1],
    ]);
    expect(withUpvoteToggled(themes, "b")).toEqual([
      themes[0],
      { id: "b", upvoteCount: 1, userHasUpvoted: true },
    ]);
  });
});

describe("inFirstSeenOrder", () => {
  it("keeps rows in place and puts new themes on top", () => {
    const now = [{ id: "b" }, { id: "new" }, { id: "a" }];
    expect(inFirstSeenOrder(now, ["a", "b", "deleted"])).toEqual([
      { id: "new" },
      { id: "a" },
      { id: "b" },
    ]);
  });
});

describe("themeShelf", () => {
  it("lists every use of every theme, newest meeting first", () => {
    const shelf = themeShelf([
      {
        id: "t1",
        name: "Novellas",
        meetings: [
          { id: "m1", meetingDate: "2025-02-01T00:00:00Z" },
          { id: "m3", meetingDate: "2026-06-01T00:00:00Z" },
        ],
      },
      { id: "t2", name: "Unused", meetings: [] },
      {
        id: "t3",
        name: "Translated",
        meetings: [{ id: "m2", meetingDate: "2025-09-01T00:00:00Z" }],
      },
    ]);
    expect(shelf.map((entry) => [entry.theme.name, entry.meeting.id])).toEqual([
      ["Novellas", "m3"],
      ["Translated", "m2"],
      ["Novellas", "m1"],
    ]);
  });
});

describe("leadingThemeId", () => {
  const theme = (id: string, upvoteCount: number) => ({ id, upvoteCount });

  it("picks the theme with the most upvotes", () => {
    expect(leadingThemeId([theme("a", 1), theme("b", 3), theme("c", 2)])).toBe(
      "b"
    );
  });

  it("has no leader without votes, or with a tie at the top", () => {
    expect(leadingThemeId([])).toBeNull();
    expect(leadingThemeId([theme("a", 0)])).toBeNull();
    expect(leadingThemeId([theme("a", 2), theme("b", 2)])).toBeNull();
  });
});

describe("matchingThemeNames", () => {
  const names = ["Winter", "Midwinter tales", "Heists"];

  it("offers everything, in order, until something is typed", () => {
    expect(matchingThemeNames(names, "  ")).toEqual(names);
  });

  it("matches anywhere in the name, ignoring case and outer spaces", () => {
    expect(matchingThemeNames(names, " WINTER ")).toEqual([
      "Winter",
      "Midwinter tales",
    ]);
    expect(matchingThemeNames(names, "space")).toEqual([]);
  });

  it("offers at most ten", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Theme ${i}`);
    expect(matchingThemeNames(many, "theme")).toEqual(many.slice(0, 10));
  });
});
