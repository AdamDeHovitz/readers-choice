import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { notifyAfterResponse } from "../notifications";
import { executeOperation, type Operation } from "../operation";
import type { Viewer } from "../viewer";
import * as clubs from "./clubs";
import * as meetings from "./meetings";

vi.mock("../notifications", () => ({ notifyAfterResponse: vi.fn() }));

const CLUB = "22222222-0000-4000-8000-000000000001";
const MEETING = "44444444-0000-4000-8000-000000000001";
const BOOK = "33333333-0000-4000-8000-000000000001";
const OTHER = "11111111-0000-4000-8000-000000000004";
const DATE = "2027-01-05T19:00:00Z";
const EARLIER = "2027-01-04T19:00:00Z";

const admin = { data: { is_admin: true } };
const allowed = { data: true };
const book = {
  externalId: "OL1W",
  externalSource: "open_library",
  title: "Dune",
};
const meeting = (isFinalized: boolean, meetingDate = DATE) => ({
  data: {
    id: MEETING,
    book_club_id: CLUB,
    meeting_date: meetingDate,
    is_finalized: isFinalized,
    nomination_deadline: null,
    voting_deadline: null,
  },
});
const update = {
  meetingId: MEETING,
  meetingDate: DATE,
  nominationDeadline: null,
  votingDeadline: null,
  themeName: null,
  details: null,
};

/** What an operation, given these database answers, tells people about. */
async function eventsFrom(
  operation: Operation<never>,
  input: object,
  answers: Parameters<typeof fakeDb>[0]
) {
  const viewer: Viewer = { userId: "me", name: "Me", db: fakeDb(answers).db };
  const { result } = await executeOperation(
    operation as unknown as Operation,
    viewer,
    input
  );
  const events = vi
    .mocked(notifyAfterResponse)
    .mock.calls.flatMap(([, each]) => each);
  return { success: result.success, events };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
  vi.mocked(notifyAfterResponse).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("what people are told about", () => {
  it.each<[string, Operation<never>, object, { data?: unknown }[], object[]]>([
    [
      "a new meeting, once even with its book",
      meetings.createMeeting as never,
      { bookClubId: CLUB, meetingDate: DATE, book },
      [admin, { data: { id: BOOK } }, { data: { id: MEETING } }],
      [{ kind: "meetingScheduled", meetingId: MEETING }],
    ],
    [
      "nothing for a past meeting",
      meetings.logPastMeeting as never,
      { bookClubId: CLUB, meetingDate: DATE, book },
      [admin, { data: { id: BOOK } }, { data: { id: MEETING } }],
      [],
    ],
    [
      "the winning book",
      meetings.finalizeMeeting as never,
      { meetingId: MEETING, selectedBookId: BOOK },
      [
        meeting(false),
        admin,
        { data: { id: "option" } },
        { data: [{ id: MEETING }] },
      ],
      [{ kind: "bookPicked", meetingId: MEETING }],
    ],
    [
      "a book set while editing the meeting",
      meetings.updateMeeting as never,
      { ...update, newBook: book },
      [
        meeting(false),
        admin,
        { data: { id: BOOK } },
        { data: [{ id: MEETING }] },
      ],
      [{ kind: "bookPicked", meetingId: MEETING }],
    ],
    [
      "nothing for a book the admin keeps quiet",
      meetings.finalizeMeeting as never,
      { meetingId: MEETING, selectedBookId: BOOK, notifyClub: false },
      [
        meeting(false),
        admin,
        { data: { id: "option" } },
        { data: [{ id: MEETING }] },
      ],
      [],
    ],
    [
      "nothing for a book set quietly while editing",
      meetings.updateMeeting as never,
      { ...update, newBook: book, notifyClub: false },
      [
        meeting(false),
        admin,
        { data: { id: BOOK } },
        { data: [{ id: MEETING }] },
      ],
      [],
    ],
    [
      "nothing for a changed book",
      meetings.updateMeeting as never,
      { ...update, newBook: book },
      [meeting(true), admin, { data: { id: BOOK } }, {}],
      [],
    ],
    [
      "nothing for other edits",
      meetings.updateMeeting as never,
      update,
      [meeting(false), admin, {}],
      [],
    ],
    [
      "a moved meeting, from an app without the switch",
      meetings.updateMeeting as never,
      update,
      [meeting(false, EARLIER), admin, {}],
      [{ kind: "meetingMoved", meetingId: MEETING }],
    ],
    [
      "nothing for a meeting moved quietly",
      meetings.updateMeeting as never,
      { ...update, notifyClub: false },
      [meeting(false, EARLIER), admin, {}],
      [],
    ],
    [
      "nothing for a correction to a meeting already over",
      meetings.updateMeeting as never,
      update,
      [meeting(true, "2026-12-01T19:00:00Z"), admin, {}],
      [],
    ],
    [
      "both a first book and a new date, which people mute separately",
      meetings.updateMeeting as never,
      { ...update, newBook: book },
      [
        meeting(false, EARLIER),
        admin,
        { data: { id: BOOK } },
        { data: [{ id: MEETING }] },
      ],
      [
        { kind: "bookPicked", meetingId: MEETING },
        { kind: "meetingMoved", meetingId: MEETING },
      ],
    ],
    [
      "a request to join",
      clubs.joinClub as never,
      { bookClubId: CLUB },
      [allowed, { data: "requested" }],
      [{ kind: "joinRequested", bookClubId: CLUB }],
    ],
    [
      "nothing for joining an open club",
      clubs.joinClub as never,
      { bookClubId: CLUB },
      [allowed, { data: "joined" }],
      [],
    ],
    [
      "an approval",
      clubs.approveJoinRequest as never,
      { bookClubId: CLUB, userId: OTHER },
      [admin, { data: true }],
      [{ kind: "joinApproved", bookClubId: CLUB, userIds: [OTHER] }],
    ],
    [
      "everyone let in by opening the club",
      clubs.setJoinPolicy as never,
      { bookClubId: CLUB, policy: "open" },
      [admin, { data: [{ user_id: OTHER }] }, {}],
      [{ kind: "joinApproved", bookClubId: CLUB, userIds: [OTHER] }],
    ],
    [
      "nothing for opening a club nobody is waiting for",
      clubs.setJoinPolicy as never,
      { bookClubId: CLUB, policy: "open" },
      [admin, { data: [] }, {}],
      [],
    ],
  ])("%s", async (_, operation, input, answers, events) => {
    expect(await eventsFrom(operation, input, answers)).toEqual({
      success: true,
      events,
    });
  });

  it("nothing when the operation fails", async () => {
    expect(
      await eventsFrom(
        meetings.finalizeMeeting as never,
        { meetingId: MEETING, selectedBookId: BOOK },
        // Another admin picked first.
        [meeting(false), admin, { data: { id: "option" } }, { data: [] }]
      )
    ).toEqual({ success: false, events: [] });
  });
});
