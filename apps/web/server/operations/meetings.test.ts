import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as meetings from "./meetings";

// Who hears about what is in notify.test.ts.
vi.mock("../notifications", () => ({ notifyAfterResponse: vi.fn() }));

const CLUB = "22222222-0000-4000-8000-000000000001";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  const viewer: Viewer = { userId: "me", name: "Me", db: fake.db };
  return { viewer, ...fake };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("listClubMeetings", () => {
  const list = (viewer: Viewer) =>
    executeOperation(meetings.listClubMeetings, viewer, { bookClubId: CLUB });
  const club = {
    data: {
      id: CLUB,
      name: "Page Turners",
      description: null,
      join_policy: "open",
    },
  };
  const members = {
    data: [
      {
        user_id: "me",
        is_admin: false,
        joined_at: null,
        users: { id: "me", name: "Me", email: "me@x.test", avatar_url: null },
      },
    ],
  };
  const meetingRow = {
    id: "m1",
    meeting_date: "2026-12-03T00:00:00Z",
    nomination_deadline: "2026-11-20T00:00:00Z",
    voting_deadline: null,
    is_finalized: true,
    details: "Bring snacks",
    themes: { id: "t1", name: "Winter" },
    selected_book: {
      id: "b1",
      title: "Piranesi",
      author: "Susanna Clarke",
      cover_url: null,
      description: "<p>A house.</p>",
      page_count: 272,
      published_year: 2020,
    },
    book_options: [{ count: 4 }],
  };

  it("refuses non-members", async () => {
    const { viewer } = viewerWith([
      { data: null },
      club,
      members,
      { data: [meetingRow] },
    ]);
    expect((await list(viewer)).result).toEqual({
      success: false,
      error: "You must be a member of this book club",
      code: "refused",
    });
  });

  it("returns the club, its meetings, and whether the viewer may schedule", async () => {
    const { viewer } = viewerWith([
      { data: { is_admin: false } },
      club,
      members,
      { data: [meetingRow] },
    ]);
    const { result } = await list(viewer);
    expect(result).toEqual({
      success: true,
      data: {
        club: { id: CLUB, name: "Page Turners", memberCount: 1 },
        canSchedule: false,
        meetings: [
          {
            id: "m1",
            meetingDate: "2026-12-03T00:00:00Z",
            nominationDeadline: "2026-11-20T00:00:00Z",
            votingDeadline: null,
            isFinalized: true,
            details: "Bring snacks",
            theme: { id: "t1", name: "Winter" },
            selectedBook: {
              id: "b1",
              title: "Piranesi",
              author: "Susanna Clarke",
              coverUrl: null,
              description: "<p>A house.</p>",
              pageCount: 272,
              publishedYear: 2020,
            },
            nominationCount: 4,
          },
        ],
      },
    });
  });

  it("lets admins schedule", async () => {
    const { viewer } = viewerWith([
      { data: { is_admin: true } },
      club,
      members,
      { data: [] },
    ]);
    const { result } = await list(viewer);
    if (!result.success) throw new Error(result.error);
    expect(result.data.canSchedule).toBe(true);
    expect(result.data.meetings).toEqual([]);
  });
});

const MEETING = "44444444-0000-4000-8000-000000000004";
const OPTION = "55555555-0000-4000-8000-000000000001";
const BOOK = "66666666-0000-4000-8000-000000000001";
const DATE = "2027-01-05T19:00:00-05:00";
const picked = {
  title: "Piranesi",
  externalId: "OL1W",
  externalSource: "open_library" as const,
};
const meetingContext = {
  id: MEETING,
  book_club_id: CLUB,
  is_finalized: false,
  nomination_deadline: null,
  voting_deadline: null,
};
const staleKeys = [
  ["club", CLUB, "meetings"],
  ["club", CLUB, "themes"],
  ["club", CLUB, "books"],
  ["club", CLUB, "rankings"],
  ["club", CLUB, "yearReview"],
];

describe("meeting writes are for admins", () => {
  const update = {
    meetingId: MEETING,
    meetingDate: DATE,
    nominationDeadline: null,
    votingDeadline: null,
    themeName: null,
    details: null,
  };
  const run = {
    create: (viewer: Viewer) =>
      executeOperation(meetings.createMeeting, viewer, {
        bookClubId: CLUB,
        meetingDate: DATE,
      }),
    logPast: (viewer: Viewer) =>
      executeOperation(meetings.logPastMeeting, viewer, {
        bookClubId: CLUB,
        meetingDate: DATE,
        book: picked,
      }),
    update: (viewer: Viewer) =>
      executeOperation(meetings.updateMeeting, viewer, update),
    delete: (viewer: Viewer) =>
      executeOperation(meetings.deleteMeeting, viewer, { meetingId: MEETING }),
    updateBookOption: (viewer: Viewer) =>
      executeOperation(meetings.updateBookOption, viewer, {
        bookOptionId: OPTION,
        description: null,
        pageCount: 10,
      }),
    finalize: (viewer: Viewer) =>
      executeOperation(meetings.finalizeMeeting, viewer, {
        meetingId: MEETING,
        selectedBookId: BOOK,
      }),
  };
  const context = { data: meetingContext };
  const option = {
    data: { id: OPTION, added_by: null, meetings: meetingContext },
  };
  const cases = [
    ["create", [], "Only admins can create meetings"],
    ["logPast", [], "Only admins can log past meetings"],
    ["update", [context], "Only admins can update meetings"],
    ["delete", [context], "You must be an admin to delete meetings"],
    ["updateBookOption", [option], "Only admins can edit book details"],
    ["finalize", [context], "Only admins can finalize meetings"],
  ] as const;

  it.each(cases)(
    "%s refuses members and non-members without writing",
    async (name, before, error) => {
      for (const membership of [{ is_admin: false }, null]) {
        const { viewer, calls } = viewerWith([...before, { data: membership }]);
        const outcome = await run[name](viewer);
        expect(outcome).toEqual({
          result: { success: false, error, code: "refused" },
          invalidated: [],
        });
        // The lookup (if any) and the membership check, then nothing.
        expect(calls).toHaveLength(before.length + 1);
      }
    }
  );
});

describe("createMeeting", () => {
  const create = (viewer: Viewer, input: object) =>
    executeOperation(meetings.createMeeting, viewer, {
      bookClubId: CLUB,
      meetingDate: DATE,
      ...input,
    });

  it("creates the meeting and its new theme, and marks both lists stale", async () => {
    const { viewer, calls } = viewerWith([
      { data: { is_admin: true } },
      { data: null },
      { data: { id: "t9" } },
      { data: { id: MEETING } },
    ]);
    expect(
      await create(viewer, { themeName: " Heists ", details: "  " })
    ).toEqual({
      result: { success: true, data: { meetingId: MEETING } },
      invalidated: staleKeys,
    });
    expect(calls[2].join(" ")).toContain('"name":"Heists"');
    expect(calls[3][1]).toBe(
      `insert(${JSON.stringify({
        book_club_id: CLUB,
        meeting_date: DATE,
        nomination_deadline: null,
        voting_deadline: null,
        theme_id: "t9",
        details: null,
      })})`
    );
  });

  it("finalizes a meeting whose book is already decided", async () => {
    const { viewer, calls } = viewerWith([
      { data: { is_admin: true } },
      { data: { id: BOOK } },
      { data: { id: MEETING } },
    ]);
    const { result } = await create(viewer, { book: picked });
    expect(result).toEqual({ success: true, data: { meetingId: MEETING } });
    const insert = calls.at(-1)!.join(" ");
    expect(insert).toContain(`"selected_book_id":"${BOOK}"`);
    expect(insert).toContain('"is_finalized":true');
    expect(insert).toContain('"finalized_by":"me"');
  });

  it.each([
    [{ meetingDate: "" }, "Meeting date is required"],
    // No time zone: the server would guess one.
    [
      { meetingDate: "2027-01-05T19:00:00" },
      "Meeting date must be a full timestamp with a time zone, like 2027-01-05T19:00:00-05:00",
    ],
    [
      { nominationDeadline: "soon" },
      "Nomination deadline must be a full timestamp with a time zone, like 2027-01-05T19:00:00-05:00",
    ],
    [
      { votingDeadline: "soon" },
      "Voting deadline must be a full timestamp with a time zone, like 2027-01-05T19:00:00-05:00",
    ],
  ])("rejects %j before touching the database", async (input, error) => {
    const { viewer, calls } = viewerWith([]);
    expect((await create(viewer, input)).result).toEqual({
      success: false,
      error,
      code: "invalid_input",
    });
    expect(calls).toHaveLength(0);
  });
});

describe("updateMeeting", () => {
  it("won't clear a field the caller left out", async () => {
    const { viewer, calls } = viewerWith([]);
    const { result } = await executeOperation(meetings.updateMeeting, viewer, {
      meetingId: MEETING,
      meetingDate: DATE,
    });
    expect(result).toMatchObject({ success: false, code: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it.each([
    ["finalizes a meeting still taking nominations", false],
    ["keeps who finalized a meeting that had a book", true],
  ])("setting a book %s", async (_, isFinalized) => {
    const { viewer, calls } = viewerWith([
      { data: { ...meetingContext, is_finalized: isFinalized } },
      { data: { is_admin: true } },
      { data: { id: BOOK } },
      { data: [{ id: MEETING }] },
    ]);
    const { result } = await executeOperation(meetings.updateMeeting, viewer, {
      meetingId: MEETING,
      meetingDate: DATE,
      nominationDeadline: null,
      votingDeadline: null,
      themeName: null,
      details: null,
      newBook: picked,
    });
    expect(result.success).toBe(true);
    const update = calls.at(-1)!.join(" ");
    expect(update).toContain(`"selected_book_id":"${BOOK}"`);
    expect(update.includes('"finalized_by":"me"')).toBe(!isFinalized);
  });
});

it("won't overwrite a book another admin picked at the same moment", async () => {
  const { viewer } = viewerWith([
    { data: meetingContext },
    { data: { is_admin: true } },
    { data: { id: BOOK } },
    { data: [] }, // finalized since it was read
  ]);
  const { result } = await executeOperation(meetings.updateMeeting, viewer, {
    meetingId: MEETING,
    meetingDate: DATE,
    nominationDeadline: null,
    votingDeadline: null,
    themeName: null,
    details: null,
    newBook: picked,
  });
  expect(result).toMatchObject({ error: "Meeting already finalized" });
});

// Installed apps and MCP clients can still send this; the forms can't.
describe("a voting deadline without a nomination deadline", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-05T12:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const soon = "2026-12-16T02:00:00.000Z";
  const halfway = "2026-12-11T02:00:00.000Z";
  const past = "2020-01-01T00:00:00.000Z";
  const admin = { data: { is_admin: true } };
  const saved = { data: { id: MEETING } };
  const deadlines = (nomination: string | null, voting: string) =>
    `"nomination_deadline":${JSON.stringify(nomination)},"voting_deadline":"${voting}"`;

  const create = (viewer: Viewer, input: object) =>
    executeOperation(meetings.createMeeting, viewer, {
      bookClubId: CLUB,
      meetingDate: DATE,
      ...input,
    });
  const update = (viewer: Viewer, votingDeadline: string) =>
    executeOperation(meetings.updateMeeting, viewer, {
      meetingId: MEETING,
      meetingDate: DATE,
      nominationDeadline: null,
      votingDeadline,
      themeName: null,
      details: null,
    });

  it.each([
    ["halfway to voting's", soon, halfway],
    ["voting's, once that has passed", past, past],
  ])("gets one when created: %s", async (_, voting, nomination) => {
    const { viewer, calls } = viewerWith([admin, saved]);
    const { result } = await create(viewer, { votingDeadline: voting });
    expect(result.success).toBe(true);
    expect(calls.at(-1)!.join(" ")).toContain(deadlines(nomination, voting));
  });

  it("gets one when edited", async () => {
    const { viewer, calls } = viewerWith([
      { data: meetingContext },
      admin,
      saved,
    ]);
    expect((await update(viewer, soon)).result.success).toBe(true);
    expect(calls.at(-1)!.join(" ")).toContain(deadlines(halfway, soon));
  });

  it("doesn't move or reopen nominations when saved again", async () => {
    for (const stored of [halfway, "2026-12-04T02:00:00+00:00"]) {
      for (const now of ["2026-12-05T12:00Z", "2026-12-08T09:30Z"]) {
        vi.setSystemTime(new Date(now));
        const { viewer, calls } = viewerWith([
          { data: { ...meetingContext, nomination_deadline: stored } },
          admin,
          saved,
        ]);
        await update(viewer, soon);
        expect(calls.at(-1)!.join(" ")).toContain(deadlines(stored, soon));
      }
    }
  });

  it("gets a new one when voting now closes before the old one", async () => {
    const { viewer, calls } = viewerWith([
      { data: { ...meetingContext, nomination_deadline: "2026-12-20T02:00Z" } },
      admin,
      saved,
    ]);
    await update(viewer, soon);
    expect(calls.at(-1)!.join(" ")).toContain(deadlines(halfway, soon));
  });

  it("is kept as sent when the meeting has its book", async () => {
    const created = viewerWith([admin, { data: { id: BOOK } }, saved]);
    await create(created.viewer, { votingDeadline: soon, book: picked });
    expect(created.calls.at(-1)!.join(" ")).toContain(deadlines(null, soon));

    const edited = viewerWith([
      { data: { ...meetingContext, is_finalized: true } },
      admin,
      saved,
    ]);
    await update(edited.viewer, soon);
    expect(edited.calls.at(-1)!.join(" ")).toContain(deadlines(null, soon));
  });
});

describe("updateBookOption", () => {
  it.each([0, -3, 1.5, NaN])(
    "rejects a page count of %s",
    async (pageCount) => {
      const { viewer } = viewerWith([]);
      const { result } = await executeOperation(
        meetings.updateBookOption,
        viewer,
        { bookOptionId: OPTION, description: null, pageCount }
      );
      expect(result).toEqual({
        success: false,
        error: "Page count must be a positive whole number",
        code: "invalid_input",
      });
    }
  );
});

describe("nominating and voting", () => {
  const contextRow = {
    id: MEETING,
    book_club_id: CLUB,
    is_finalized: false,
    nomination_deadline: null,
    voting_deadline: null,
  };
  const past = "2020-01-01T00:00:00Z";
  const option = (addedBy: string, meeting: object = contextRow) => ({
    data: { id: OPTION, added_by: addedBy, meetings: meeting },
  });
  const vote = (viewer: Viewer) =>
    executeOperation(meetings.setVote, viewer, {
      bookOptionId: OPTION,
      voted: true,
    });
  const rank = (viewer: Viewer) =>
    executeOperation(meetings.saveRanking, viewer, {
      meetingId: MEETING,
      ranking: [OPTION],
    });
  const switchMethod = (viewer: Viewer) =>
    executeOperation(meetings.setVotingMethod, viewer, {
      meetingId: MEETING,
      method: "ranked",
    });
  const nominate = (viewer: Viewer) =>
    executeOperation(meetings.nominateBook, viewer, {
      meetingId: MEETING,
      book: {
        externalId: "OL1W",
        externalSource: "open_library",
        title: "Emma",
      },
      note: " ",
    });
  const editNote = (viewer: Viewer) =>
    executeOperation(meetings.updateNominationNote, viewer, {
      bookOptionId: OPTION,
      note: "Why not",
    });

  it("refuses people outside the club, before writing", async () => {
    const outsider = { data: null };
    for (const [operation, target] of [
      [vote, option("x")],
      [rank, { data: contextRow }],
      [switchMethod, { data: contextRow }],
      [nominate, { data: contextRow }],
      [editNote, option("me")],
    ] as const) {
      const { viewer, calls } = viewerWith([target, outsider]);
      const { result } = await operation(viewer);
      expect(result).toMatchObject({
        success: false,
        code: "refused",
        // As if it didn't exist, so ids can't be probed.
        error: expect.stringMatching(/not found$/),
      });
      expect(calls).toHaveLength(2);
    }
  });

  it("refuses votes and nominations once their time is up", async () => {
    const closed = { ...contextRow, voting_deadline: past };
    const noMore = { ...contextRow, nomination_deadline: past };
    for (const [operation, target] of [
      [vote, option("x", closed)],
      [rank, { data: closed }],
      [switchMethod, { data: closed }],
      [nominate, { data: noMore }],
    ] as const) {
      const member = { data: { is_admin: false } };
      const { result } = await operation(viewerWith([target, member]).viewer);
      expect(result).toMatchObject({
        success: false,
        error: expect.stringMatching(/closed|ended/),
      });
    }
  });

  it("lets only the nominator change a note", async () => {
    const { viewer, calls } = viewerWith([
      option("someone else"),
      { data: { is_admin: false } },
    ]);
    const { result } = await editNote(viewer);
    expect(result).toMatchObject({
      success: false,
      error: "You can only edit notes on your own nominations",
    });
    expect(calls).toHaveLength(2);
  });

  it("refreshes the meeting after a vote", async () => {
    const { viewer } = viewerWith([
      option("x"),
      { data: { is_admin: false } },
      { data: { voting_method: "approval" } },
      { data: null },
      { data: true },
    ]);
    const { result, invalidated } = await vote(viewer);
    expect(result.success).toBe(true);
    expect(invalidated).toContainEqual(["meeting", MEETING]);
  });

  it("refuses a vote that wouldn't count, from someone ranking", async () => {
    const { viewer, calls } = viewerWith([
      option("x"),
      { data: { is_admin: false } },
      { data: { voting_method: "ranked" } },
    ]);
    const { result } = await vote(viewer);
    expect(result).toMatchObject({
      success: false,
      error: expect.stringMatching(/^You're ranking books/),
    });
    expect(calls).toHaveLength(3);
  });
});
