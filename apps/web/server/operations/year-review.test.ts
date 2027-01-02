import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { withoutAdminPowers } from "../authz";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as yearReview from "./year-review";

const CLUB = "22222222-0000-4000-8000-000000000001";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  const viewer: Viewer = { userId: "me", name: "Me", db: fake.db };
  return { viewer, ...fake };
}

const member = { data: { is_admin: false } };
const admin = { data: { is_admin: true } };
const notMember = { data: null };
const draft = { data: null };
const published = {
  data: {
    published_at: "2026-12-01T00:00:00Z",
    award_settings: { "hit-maker": { hidden: true, title: null, note: null } },
  },
};
const noPicks = { data: [] };
/** loadYearReviewInput for one finalized meeting where "me" picked the winner. */
const oneMeetingYear = [
  { data: [{ user_id: "me", joined_at: null, users: { name: "Me" } }] },
  {
    data: [
      {
        id: "meeting",
        meeting_date: "2026-03-01T12:00:00Z",
        voting_deadline: "2026-02-20T12:00:00Z",
        is_finalized: true,
        tally_rules: 2,
        selected_book_id: "book",
        themes: null,
        picked: {
          id: "book",
          title: "Piranesi",
          cover_url: null,
          page_count: 272,
        },
        book_options: [
          {
            id: "option",
            added_by: "me",
            created_at: "2026-02-01T12:00:00Z",
            page_count_override: null,
            votes: [{ user_id: "me", created_at: "2026-02-10T12:00:00Z" }],
            books: {
              id: "book",
              title: "Piranesi",
              author: "Susanna Clarke",
              cover_url: null,
              page_count: 272,
            },
          },
        ],
        meeting_ranked_votes: [],
        meeting_voting_preferences: [],
      },
    ],
  },
  { data: [] },
];
/** loadYearReviewInput for a club with no meetings this year. */
const emptyYear = [{ data: [] }, { data: [] }, { data: [] }];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // In season: the review is only open in November and December.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getYearReview", () => {
  it("refuses non-members", async () => {
    const { viewer, remaining } = viewerWith([notMember, published, noPicks]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2026,
      }
    );
    expect(result).toMatchObject({ success: false, code: "refused" });
    expect(remaining()).toBe(0);
  });

  it("keeps the current year closed until November", async () => {
    vi.setSystemTime(new Date("2027-01-10T12:00:00Z"));
    const { viewer, remaining } = viewerWith([]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2027,
      }
    );
    expect(result).toEqual({
      success: false,
      error: "The 2027 year in review opens in November.",
      code: "refused",
    });
    expect(remaining()).toBe(0);
  });

  it("lets admins open and publish a past year at any time", async () => {
    vi.setSystemTime(new Date("2027-03-10T12:00:00Z"));
    const read = viewerWith([admin, draft, noPicks, ...emptyYear]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      read.viewer,
      { bookClubId: CLUB, year: 2024 }
    );
    if (!result.success) throw new Error(result.error);
    // 2026 is the default in March 2027, 2024 was asked for, 2027 isn't open.
    expect(result.data.years).toEqual([2026, 2024]);

    const publish = viewerWith([admin, { data: null }]);
    const outcome = await executeOperation(
      yearReview.setYearReviewPublished,
      publish.viewer,
      { bookClubId: CLUB, year: 2024, published: true }
    );
    expect(outcome.result).toEqual({ success: true, data: undefined });
  });

  it("shows members nothing, and computes nothing, before it's published", async () => {
    const { viewer, remaining } = viewerWith([member, draft, noPicks]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2026,
      }
    );
    expect(result).toEqual({
      success: true,
      data: {
        year: 2026,
        years: [2026],
        canEdit: false,
        publishedAt: null,
        canPublish: false,
        awards: [],
      },
    });
    expect(remaining()).toBe(0);
  });

  it("shows admins the whole draft, including awards without enough data", async () => {
    const { viewer } = viewerWith([admin, draft, noPicks, ...emptyYear]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2026,
      }
    );
    if (!result.success) throw new Error(result.error);
    expect(result.data.canEdit).toBe(true);
    expect(result.data.awards.length).toBeGreaterThan(10);
    expect(result.data.awards[0]).toMatchObject({
      key: "year-in-numbers",
      display: "winner",
      hidden: false,
      outcome: { status: "not_enough_data" },
    });
  });

  it("gives members no edit rights and no unready awards once published", async () => {
    const { viewer } = viewerWith([member, published, noPicks, ...emptyYear]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2026,
      }
    );
    if (!result.success) throw new Error(result.error);
    expect(result.data).toMatchObject({
      canEdit: false,
      publishedAt: "2026-12-01T00:00:00Z",
    });
    // With no meetings nothing is ready, so members see no awards at all.
    expect(result.data.awards).toEqual([]);
  });

  it.each([
    ["an admin, once there's a book", admin, oneMeetingYear, true],
    ["an admin without one", admin, emptyYear, false],
    ["a member", member, oneMeetingYear, false],
  ])("offers publishing to %s", async (_, viewerRow, rows, canPublish) => {
    for (const row of viewerRow === member ? [published] : [draft, published]) {
      const { viewer } = viewerWith([viewerRow, row, noPicks, ...rows]);
      const { result } = await executeOperation(
        yearReview.getYearReview,
        viewer,
        { bookClubId: CLUB, year: 2026 }
      );
      if (!result.success) throw new Error(result.error);
      expect(result.data.canPublish).toBe(canPublish);
    }
  });

  it("leaves hidden awards out for members, even when they're ready", async () => {
    const { viewer } = viewerWith([
      member,
      {
        data: {
          published_at: "2026-12-01T00:00:00Z",
          award_settings: { "year-in-numbers": { hidden: true } },
        },
      },
      noPicks,
      ...oneMeetingYear,
    ]);
    const { result } = await executeOperation(
      yearReview.getYearReview,
      viewer,
      {
        bookClubId: CLUB,
        year: 2026,
      }
    );
    if (!result.success) throw new Error(result.error);
    const keys = result.data.awards.map((a) => a.key);
    expect(keys).toContain("hit-maker");
    expect(keys).not.toContain("year-in-numbers");
    expect(result.data.awards.every((a) => a.outcome.status === "ready")).toBe(
      true
    );
  });
});

describe("updateYearReviewAward", () => {
  const input = {
    bookClubId: CLUB,
    year: 2026,
    awardKey: "hit-maker",
    hidden: true,
    title: "  ",
    note: "Well played",
  };

  it("refuses members who aren't admins", async () => {
    const { viewer, remaining } = viewerWith([member]);
    const { result } = await executeOperation(
      yearReview.updateYearReviewAward,
      viewer,
      input
    );
    expect(result).toEqual({
      success: false,
      error: "Only admins can edit the year in review",
      code: "refused",
    });
    expect(remaining()).toBe(0);
  });

  it("refuses an admin acting through an app without the admin scope", async () => {
    const { viewer, remaining } = viewerWith([admin]);
    const { result } = await withoutAdminPowers(() =>
      executeOperation(yearReview.updateYearReviewAward, viewer, input)
    );
    expect(result.result).toMatchObject({ success: false, code: "refused" });
    expect(remaining()).toBe(0);
  });

  it("sends only the fields given, so other edits are kept", async () => {
    const { viewer, calls } = viewerWith([admin, { data: null }]);
    await executeOperation(yearReview.updateYearReviewAward, viewer, {
      bookClubId: CLUB,
      year: 2026,
      awardKey: "hit-maker",
      hidden: false,
    });
    expect(calls[1][0]).toContain('"p_settings":{"hidden":false}');
  });

  it("refuses an award that doesn't exist", async () => {
    const { viewer, calls } = viewerWith([admin]);
    const { result } = await executeOperation(
      yearReview.updateYearReviewAward,
      viewer,
      { ...input, awardKey: "least-likely-to-win" }
    );
    expect(result).toEqual({
      success: false,
      error: "Unknown award",
      code: "refused",
    });
    expect(calls).toHaveLength(1);
  });

  it("saves the award's settings, an empty title meaning the default", async () => {
    const { viewer, calls } = viewerWith([admin, { data: null }]);
    expect(
      await executeOperation(yearReview.updateYearReviewAward, viewer, input)
    ).toEqual({
      result: { success: true, data: undefined },
      invalidated: [["club", CLUB, "yearReview", "2026"]],
    });
    expect(calls[1][0]).toBe(
      `rpc("set_year_review_award", ${JSON.stringify({
        p_book_club_id: CLUB,
        p_year: 2026,
        p_award_key: "hit-maker",
        p_settings: { hidden: true, title: null, note: "Well played" },
      })})`
    );
  });
});

describe("setYearReviewPublished", () => {
  it("refuses members who aren't admins", async () => {
    const { viewer, remaining } = viewerWith([member]);
    const { result } = await executeOperation(
      yearReview.setYearReviewPublished,
      viewer,
      { bookClubId: CLUB, year: 2026, published: true }
    );
    expect(result).toMatchObject({ success: false, code: "refused" });
    expect(remaining()).toBe(0);
  });

  it("records who unpublished it as nobody", async () => {
    const { viewer, calls } = viewerWith([admin, { data: null }]);
    const { result } = await executeOperation(
      yearReview.setYearReviewPublished,
      viewer,
      { bookClubId: CLUB, year: 2026, published: false }
    );
    expect(result).toEqual({ success: true, data: undefined });
    expect(calls[1].join(".")).toContain('"published_at":null');
    expect(calls[1].join(".")).toContain('"published_by":null');
  });
});
