import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as themes from "./themes";

const CLUB = "22222222-0000-4000-8000-000000000001";
const THEME = "55555555-0000-4000-8000-000000000001";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  const viewer: Viewer = { userId: "me", name: "Me", db: fake.db };
  return { viewer, ...fake };
}

const theme = (submittedBy: string, meetings: unknown[] = []) => ({
  data: {
    id: THEME,
    book_club_id: CLUB,
    submitted_by: submittedBy,
    starter_key: null,
    meetings,
  },
});
const member = { data: { is_admin: false } };
const admin = { data: { is_admin: true } };
const notMember = { data: null };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("suggestTheme", () => {
  it("rejects a blank name before touching the database", async () => {
    const { viewer, calls } = viewerWith([]);
    const { result } = await executeOperation(themes.suggestTheme, viewer, {
      bookClubId: CLUB,
      name: "   ",
    });
    expect(result).toEqual({
      success: false,
      error: "Theme name is required",
      code: "invalid_input",
    });
    expect(calls).toHaveLength(0);
  });

  it("rejects non-members", async () => {
    const { viewer, remaining } = viewerWith([notMember]);
    const { result } = await executeOperation(themes.suggestTheme, viewer, {
      bookClubId: CLUB,
      name: "Mysteries",
    });
    expect(result).toEqual({
      success: false,
      error: "You must be a member to suggest themes",
      code: "refused",
    });
    expect(remaining()).toBe(0);
  });

  it("creates the theme for members and invalidates the club's themes", async () => {
    const { viewer } = viewerWith([
      member,
      { data: [] },
      { data: { id: THEME } },
      {},
    ]);
    expect(
      await executeOperation(themes.suggestTheme, viewer, {
        bookClubId: CLUB,
        name: " Mysteries ",
      })
    ).toEqual({
      result: { success: true, data: { themeId: THEME } },
      invalidated: [["club", CLUB, "themes"]],
    });
  });
});

describe("toggleThemeUpvote", () => {
  it("rejects non-members of the theme's club", async () => {
    const { viewer, calls } = viewerWith([theme("someone"), notMember]);
    const { result } = await executeOperation(
      themes.toggleThemeUpvote,
      viewer,
      {
        themeId: THEME,
      }
    );
    expect(result).toEqual({
      success: false,
      error: "You must be a member to vote on themes",
      code: "refused",
    });
    expect(calls.some((c) => c[0].startsWith('from("theme_votes")'))).toBe(
      false
    );
  });
});

describe("setThemeVote", () => {
  const answer = (viewer: Viewer, input: object) =>
    executeOperation(themes.setThemeVote, viewer, {
      bookClubId: CLUB,
      theme: { themeId: THEME },
      vote: "not_interested",
      ...input,
    });

  it("rejects non-members before reading or creating a theme", async () => {
    const { viewer, calls } = viewerWith([notMember]);
    const { result } = await answer(viewer, {
      theme: { starterKey: "gothic" },
    });
    expect(result).toEqual({
      success: false,
      error: "You must be a member to vote on themes",
      code: "refused",
    });
    expect(calls).toHaveLength(1);
  });

  it("rejects a theme from a club other than the one named", async () => {
    const other = theme("x");
    other.data.book_club_id = "22222222-0000-4000-8000-000000000002";
    const { viewer, calls } = viewerWith([member, other]);
    expect((await answer(viewer, {})).result).toMatchObject({
      success: false,
      error: "Theme not found",
    });
    expect(calls).toHaveLength(2);
  });

  it("records a no and invalidates the club's themes", async () => {
    const { viewer, calls } = viewerWith([member, theme("x"), {}]);
    expect(await answer(viewer, {})).toEqual({
      result: { success: true, data: { vote: "not_interested" } },
      invalidated: [["club", CLUB, "themes"]],
    });
    expect(calls[2].join(" ")).toMatch(
      /upsert\(.*"user_id":"me","interested":false/
    );
  });

  it("rejects an answer it doesn't know", async () => {
    const { viewer, calls } = viewerWith([]);
    expect((await answer(viewer, { vote: "maybe" })).result).toMatchObject({
      success: false,
      code: "invalid_input",
    });
    expect(calls).toHaveLength(0);
  });
});

describe("getThemeDeck", () => {
  it("rejects non-members", async () => {
    const { viewer } = viewerWith([notMember, { data: [] }]);
    const { result } = await executeOperation(themes.getThemeDeck, viewer, {
      bookClubId: CLUB,
    });
    expect(result).toMatchObject({ success: false, code: "refused" });
  });

  it("offers the starters to a club with no themes", async () => {
    const { viewer } = viewerWith([member, { data: [] }]);
    const { result } = await executeOperation(themes.getThemeDeck, viewer, {
      bookClubId: CLUB,
    });
    if (!result.success) throw new Error(result.error);
    expect(result.data.cards.length).toBeGreaterThan(30);
    expect(result.data.cards[0]).toEqual({
      theme: { starterKey: "page-to-screen" },
      name: "Page to screen",
      pitch: expect.any(String),
      submittedBy: null,
    });
  });
});

describe("deleteTheme", () => {
  const remove = (viewer: Viewer) =>
    executeOperation(themes.deleteTheme, viewer, { themeId: THEME });

  it("rejects members who neither submitted it nor admin the club", async () => {
    const { viewer, calls } = viewerWith([theme("someone-else"), member]);
    expect((await remove(viewer)).result).toEqual({
      success: false,
      error: "You can only delete themes you submitted or be an admin",
      code: "refused",
    });
    expect(calls).toHaveLength(2);
  });

  it("rejects non-members, even the original submitter", async () => {
    const { viewer } = viewerWith([theme("me"), notMember]);
    expect((await remove(viewer)).result).toEqual({
      success: false,
      error: "You must be a member to delete themes",
      code: "refused",
    });
  });

  it("lets the submitter delete it", async () => {
    const { viewer, calls } = viewerWith([theme("me"), member, {}]);
    expect(await remove(viewer)).toEqual({
      result: { success: true, data: undefined },
      invalidated: [["club", CLUB, "themes"]],
    });
    expect(calls[2][0]).toBe('from("themes")');
    expect(calls[2]).toContain("delete()");
  });

  it("lets an admin delete someone else's theme", async () => {
    const { viewer } = viewerWith([theme("someone-else"), admin, {}]);
    expect((await remove(viewer)).result.success).toBe(true);
  });

  it("refuses to delete a theme a meeting uses", async () => {
    const { viewer } = viewerWith([theme("me", [{ id: "m1" }]), admin]);
    expect((await remove(viewer)).result).toEqual({
      success: false,
      error: "Cannot delete theme that has been used in meetings",
      code: "refused",
    });
  });
});

describe("getThemeSuggestions", () => {
  it("rejects non-members", async () => {
    const { viewer } = viewerWith([notMember, { data: [] }]);
    expect(
      (
        await executeOperation(themes.getThemeSuggestions, viewer, {
          bookClubId: CLUB,
        })
      ).result
    ).toEqual({
      success: false,
      error: "You must be a member of this book club",
      code: "refused",
    });
  });
});

describe("listThemes", () => {
  const row = (
    id: string,
    submitter: string | null,
    meetings: {
      id: string;
      meeting_date: string;
      is_finalized: boolean;
      selected_book: {
        id: string;
        title: string;
        author: string;
        cover_url: string | null;
      } | null;
    }[] = []
  ) => ({
    id,
    name: `Theme ${id}`,
    description: id === "a" ? "Read it!" : null,
    created_at: "2026-01-01T00:00:00Z",
    users: submitter
      ? { id: submitter, name: submitter, avatar_url: null }
      : null,
    starter_key: null as string | null,
    submitted_by: submitter,
    theme_votes: [
      { user_id: "me", interested: true },
      { user_id: "x", interested: true },
      { user_id: "y", interested: false },
    ],
    meetings,
  });
  const used = [
    {
      id: "m1",
      meeting_date: "2026-02-01",
      is_finalized: true,
      selected_book: {
        id: "b1",
        title: "Rebecca",
        author: "Daphne du Maurier",
        cover_url: null,
      },
    },
  ];
  const list = (viewer: Viewer) =>
    executeOperation(themes.listThemes, viewer, { bookClubId: CLUB });

  it("refuses non-members", async () => {
    const { viewer } = viewerWith([notMember, { data: [row("a", "me")] }]);
    expect((await list(viewer)).result).toEqual({
      success: false,
      error: "You must be a member of this book club",
      code: "refused",
    });
  });

  it("lets members delete only their own unused themes", async () => {
    const { viewer } = viewerWith([
      member,
      {
        data: [
          row("a", "me"),
          row("b", "someone-else"),
          row("c", "me", used),
          row("d", null),
        ],
      },
    ]);
    const { result } = await list(viewer);
    if (!result.success) throw new Error(result.error);
    expect(
      result.data.themes.map(({ id, canDelete }) => [id, canDelete])
    ).toEqual([
      ["a", true],
      ["b", false],
      ["c", false],
      ["d", false],
    ]);
    expect(result.data.themes[0]).toEqual({
      id: "a",
      name: "Theme a",
      pitch: "Read it!",
      createdAt: "2026-01-01T00:00:00Z",
      submittedBy: { id: "me", name: "me", image: null },
      isStarter: false,
      upvoteCount: 2,
      voteCount: 3,
      userVote: "interested",
      userHasUpvoted: true,
      timesUsed: 0,
      meetings: [],
      canDelete: true,
    });
    expect(result.data.themes[2].meetings).toEqual([
      {
        id: "m1",
        meetingDate: "2026-02-01",
        isFinalized: true,
        book: {
          id: "b1",
          title: "Rebecca",
          author: "Daphne du Maurier",
          coverUrl: null,
        },
      },
    ]);
  });

  it("leaves out starters nobody is interested in", async () => {
    const { viewer } = viewerWith([
      member,
      {
        data: [
          { ...row("liked", null), starter_key: "gothic" },
          {
            ...row("unwanted", null),
            starter_key: "cults",
            theme_votes: [{ user_id: "me", interested: false }],
          },
        ],
      },
    ]);
    const { result } = await list(viewer);
    if (!result.success) throw new Error(result.error);
    expect(result.data.themes.map((t) => [t.id, t.isStarter])).toEqual([
      ["liked", true],
    ]);
  });

  it("hides what someone the viewer blocked suggested, unless a meeting used it", async () => {
    const { db } = fakeDb(
      [
        member,
        { data: [row("a", "bob"), row("b", "bob", used), row("c", "x")] },
      ],
      ["bob"]
    );
    const { result } = await list({ userId: "me", name: "Me", db });
    if (!result.success) throw new Error(result.error);
    expect(
      result.data.themes.map((t) => [t.id, t.submittedBy?.id ?? null]).sort()
    ).toEqual([
      ["b", null],
      ["c", "x"],
    ]);
  });

  it("lets admins delete any unused theme", async () => {
    const { viewer } = viewerWith([
      admin,
      { data: [row("b", "someone-else"), row("c", "me", used)] },
    ]);
    const { result } = await list(viewer);
    if (!result.success) throw new Error(result.error);
    expect(result.data.themes.map((t) => t.canDelete)).toEqual([true, false]);
  });
});
