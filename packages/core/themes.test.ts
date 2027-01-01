import { describe, expect, it } from "vitest";
import {
  answersLostByRenaming,
  renamingWarning,
  themeEditBlocker,
  inFirstSeenOrder,
  isClubTheme,
  leadingThemeId,
  matchingThemeNames,
  themeBallot,
  themeDeletionBlocker,
  themeShelf,
  themeVoteSummary,
  withVote,
} from "./themes";

const me = { userId: "me", isAdmin: false };
const admin = { userId: "me", isAdmin: true };
const unused = (submittedBy: string | null) => ({
  submittedBy,
  isStarter: false,
  timesUsed: 0,
});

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
    const used = { ...unused("me"), timesUsed: 1 };
    expect(themeDeletionBlocker(used, admin)).toBe(
      "Cannot delete theme that has been used in meetings"
    );
  });
});

describe("themeEditBlocker", () => {
  it("lets only the submitter edit, and only an unused theme", () => {
    expect(themeEditBlocker(unused("me"), "me")).toBeNull();
    expect(themeEditBlocker(unused("someone-else"), "me")).toMatch(
      /you suggested/
    );
    expect(themeEditBlocker({ ...unused("me"), timesUsed: 1 }, "me")).toBe(
      "A meeting uses this theme, so you can't edit it"
    );
    expect(
      themeEditBlocker({ ...unused(null), isStarter: true }, "me")
    ).not.toBeNull();
  });
});

describe("answersLostByRenaming", () => {
  const theme = {
    name: "Unreliable Narators",
    voteCount: 3,
    userVote: "interested" as const,
  };

  it("counts other members' answers, for a different name only", () => {
    expect(answersLostByRenaming(theme, "Unreliable Narrators")).toBe(0);
    expect(answersLostByRenaming(theme, "Heists")).toBe(2);
    expect(answersLostByRenaming({ ...theme, userVote: null }, "Heists")).toBe(
      3
    );
    expect(answersLostByRenaming(theme, "  ")).toBe(0);
  });

  it("says so", () => {
    expect(renamingWarning(1)).toMatch(/the 1 answer from/);
    expect(renamingWarning(2)).toMatch(/the 2 answers from/);
  });
});

describe("starters", () => {
  const starter = { isStarter: true, upvoteCount: 0, timesUsed: 0 };

  it("join the club's themes once someone is interested or a meeting uses them", () => {
    expect(isClubTheme(starter)).toBe(false);
    expect(isClubTheme({ ...starter, upvoteCount: 1 })).toBe(true);
    expect(isClubTheme({ ...starter, timesUsed: 1 })).toBe(true);
    expect(isClubTheme({ ...starter, isStarter: false })).toBe(true);
  });

  it("can't be deleted, even by an admin", () => {
    expect(
      themeDeletionBlocker({ ...unused(null), isStarter: true }, admin)
    ).toMatch(/came with Readers' Choice/);
  });
});

describe("themeBallot", () => {
  const theme = (
    id: string,
    upvoteCount: number,
    timesUsed: number,
    createdAt: string | null,
    voteCount = upvoteCount
  ) => ({
    id,
    upvoteCount,
    voteCount,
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

  it("ranks by yes minus no, and prefers more interest when tied", () => {
    const list = [
      theme("4 of 8", 4, 0, "2026-01-01", 8),
      theme("0 of 0", 0, 0, "2026-02-01", 0),
      theme("3 of 4", 3, 0, "2026-01-01", 4),
      theme("0 of 1", 0, 0, "2026-03-01", 1),
    ];
    expect(ids(themeBallot(list))).toEqual([
      "3 of 4",
      "4 of 8",
      "0 of 0",
      "0 of 1",
    ]);
  });

  it("doesn't reorder the input", () => {
    const before = ids(themes);
    themeBallot(themes);
    expect(ids(themes)).toEqual(before);
  });
});

describe("withVote", () => {
  const theme = {
    id: "a",
    upvoteCount: 2,
    voteCount: 3,
    userVote: null,
    userHasUpvoted: false,
  };
  const other = { ...theme, id: "b" };

  it("moves the counts from the viewer's old answer to the new one", () => {
    const [yes, untouched] = withVote([theme, other], "a", "interested");
    expect(yes).toEqual({
      ...theme,
      upvoteCount: 3,
      voteCount: 4,
      userVote: "interested",
      userHasUpvoted: true,
    });
    expect(untouched).toBe(other);

    const [no] = withVote([yes], "a", "not_interested");
    expect(no).toMatchObject({ upvoteCount: 2, voteCount: 4 });
    expect(withVote([no], "a", null)).toEqual([theme]);
  });
});

describe("themeVoteSummary", () => {
  it("says how many of those who answered are interested", () => {
    expect(themeVoteSummary({ upvoteCount: 6, voteCount: 8 })).toBe(
      "6 of 8 interested"
    );
    expect(themeVoteSummary({ upvoteCount: 0, voteCount: 0 })).toBe(
      "No answers yet"
    );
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
  const theme = (id: string, upvoteCount: number, voteCount = upvoteCount) => ({
    id,
    upvoteCount,
    voteCount,
  });

  it("picks the best score, not the most upvotes", () => {
    expect(leadingThemeId([theme("a", 5, 9), theme("b", 3)])).toBe("b");
    expect(leadingThemeId([theme("a", 1), theme("b", 3), theme("c", 2)])).toBe(
      "b"
    );
  });

  it("has no leader without votes, or with a tie at the top", () => {
    expect(leadingThemeId([])).toBeNull();
    expect(leadingThemeId([theme("a", 0)])).toBeNull();
    expect(leadingThemeId([theme("a", 1, 2)])).toBeNull();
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
