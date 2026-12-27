import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { tallyMeeting } from "../voting";
import { sendDueReminders } from "./reminders";
import { sendNotification } from "./send";

vi.mock("./send", () => ({ sendNotification: vi.fn() }));
vi.mock("../voting", () => ({ tallyMeeting: vi.fn() }));

const NOMINATIONS_CLOSE = "2027-01-03T12:00:00+00:00";
const VOTING_CLOSES = "2027-01-06T12:00:00+00:00";
const club = {
  id: "c1",
  name: "Seed Club",
  is_demo: false,
  notify_nominations: true,
  notify_voting: true,
  notify_meetings: true,
  members: [
    { user_id: "alice", is_admin: true },
    { user_id: "bob", is_admin: false },
    { user_id: "carol", is_admin: false },
  ],
};
const meeting = {
  id: "m1",
  meeting_date: "2027-01-16T00:00:00+00:00",
  created_at: "2026-12-20T12:00:00+00:00",
  nomination_deadline: NOMINATIONS_CLOSE,
  voting_deadline: VOTING_CLOSES,
  is_finalized: false,
  books: null as { title: string } | null,
  book_options: [{ id: "o1" }],
  sent_reminders: [] as object[],
  book_clubs: club,
};
const phones = {
  data: [
    { user_id: "alice", time_zone: "America/New_York" },
    { user_id: "bob", time_zone: "Europe/Paris" },
    // Carol has no phone.
  ],
};
const claimed = (...ids: string[]) => ({
  data: ids.map((user_id) => ({ user_id })),
});

/** Run at a time; `claims` answers each attempt to claim a reminder. */
async function sweep(now: string, row: object, ...claims: object[]) {
  const { db, calls } = fakeDb([{ data: [row] }, phones, ...claims]);
  const result = await sendDueReminders(db, new Date(now));
  const sent = vi
    .mocked(sendNotification)
    .mock.calls.map(([, { kind, userIds, body }]) => ({
      kind,
      userIds,
      text: body("America/New_York"),
    }));
  return { result, sent, claims: calls.slice(2) };
}

function tally(voterIds: string[], bookTitle: string | null) {
  vi.mocked(tallyMeeting).mockResolvedValue({
    voterIds,
    results: { winner: bookTitle && { bookTitle } },
  } as never);
}

beforeEach(() => {
  vi.mocked(sendNotification).mockReset();
  vi.mocked(tallyMeeting).mockReset().mockResolvedValue(null);
  vi.spyOn(console, "error")
    .mockReset()
    .mockImplementation(() => {});
});

it("claims each person's reminder, then sends to those it got", async () => {
  // Another run got Alice's first.
  const { result, sent, claims } = await sweep(
    "2027-01-02T12:01:00Z",
    meeting,
    claimed("bob")
  );
  expect(claims[0][1]).toBe(
    `upsert(${JSON.stringify(
      ["alice", "bob"].map((user_id) => ({
        user_id,
        meeting_id: "m1",
        kind: "nominationsClosingDay",
        target: NOMINATIONS_CLOSE,
      }))
    )}, {"ignoreDuplicates":true})`
  );
  expect(sent).toEqual([
    {
      kind: "nominationsClosingDay",
      userIds: ["bob"],
      text: "Nominations close in about a day: Sunday, January 3 at 7:00 AM.",
    },
  ]);
  expect(result).toEqual({ sent: 1, failed: 0 });
});

it("doesn't try again for people it already reminded", async () => {
  const sent_reminders = ["alice", "bob"].map((user_id) => ({
    user_id,
    kind: "nominationsClosingDay",
    target: "2027-01-03T12:00:00Z",
  }));
  const run = (row: object, ...claims: object[]) =>
    sweep("2027-01-02T12:01:00Z", row, ...claims);
  expect((await run({ ...meeting, sent_reminders })).claims).toEqual([]);

  // Unless the deadline moved: then it's news again.
  const moved = { ...meeting, nomination_deadline: "2027-01-03T12:00:30Z" };
  const again = await run({ ...moved, sent_reminders }, claimed("alice"));
  expect(again.sent).toHaveLength(1);
});

describe("what it says", () => {
  it.each([
    ["2027-01-03T11:05:00Z", "Nominations close within the hour."],
    [
      "2027-01-03T12:05:00Z",
      "Voting is open until Wednesday, January 6 at 7:00 AM.",
    ],
  ])("at %s: %s", async (now, text) => {
    const { sent } = await sweep(now, meeting, claimed("alice", "bob"));
    expect(sent.map((each) => each.text)).toEqual([text]);
  });

  it("asks only those who haven't voted", async () => {
    tally(["alice"], "Dune");
    const day = await sweep("2027-01-05T12:05:00Z", meeting, claimed("bob"));
    expect(day.claims[0][1]).not.toContain("alice");
    expect(day.sent[0].text).toBe(
      "You haven't voted yet. Voting closes in about a day: Wednesday, January 6 at 7:00 AM."
    );
  });

  it.each([
    ["Dune", "Voting is closed. Dune won. Confirm the book to tell the club."],
    [null, "Voting is closed, but nobody voted. Pick a book to tell the club."],
  ])("tells only admins that voting closed (won: %s)", async (won, text) => {
    tally(won ? ["bob"] : [], won);
    const { sent, claims } = await sweep(
      "2027-01-06T12:05:00Z",
      meeting,
      claimed("alice")
    );
    expect(claims[0][1]).not.toContain("bob");
    expect(sent[0]).toEqual({ kind: "votingClosed", userIds: ["alice"], text });
  });

  it("names the book the day before, at 6 PM where each person is", async () => {
    const { sent, claims } = await sweep(
      "2027-01-14T23:05:00Z",
      { ...meeting, is_finalized: true, books: { title: "Dune" } },
      claimed("alice")
    );
    // In Paris it's midnight, and the meeting is the day after tomorrow.
    expect(claims[0][1]).not.toContain("bob");
    expect(sent[0].text).toBe(
      "Book club is tomorrow: Friday, January 15 at 7:00 PM. We're reading Dune."
    );
  });
});

describe("what it leaves out", () => {
  it("voting on nothing", async () => {
    const row = { ...meeting, book_options: [] };
    expect((await sweep("2027-01-03T12:05:00Z", row)).sent).toEqual([]);
    expect((await sweep("2027-01-05T12:05:00Z", row)).sent).toEqual([]);
  });

  it.each([
    ["notify_nominations", "2027-01-02T12:05:00Z"],
    ["notify_voting", "2027-01-03T12:05:00Z"],
    ["notify_meetings", "2027-01-14T23:05:00Z"],
  ])("what the club turned off with %s", async (column, now) => {
    const row = { ...meeting, book_clubs: { ...club, [column]: false } };
    expect((await sweep(now, row)).claims).toEqual([]);
  });

  it("nothing of the admins' notice, whatever the club turned off", async () => {
    tally(["bob"], "Dune");
    const quiet = {
      notify_nominations: false,
      notify_voting: false,
      notify_meetings: false,
    };
    const { sent } = await sweep(
      "2027-01-06T12:05:00Z",
      { ...meeting, book_clubs: { ...club, ...quiet } },
      claimed("alice")
    );
    expect(sent).toHaveLength(1);
  });
});

it("counts a failure and still sends the others", async () => {
  const other = { ...meeting, id: "m2" };
  const { db } = fakeDb([
    { data: [meeting, other] },
    phones,
    { error: new Error("down") },
    claimed("alice", "bob"),
  ]);
  const result = await sendDueReminders(db, new Date("2027-01-02T12:01:00Z"));
  expect(result).toEqual({ sent: 2, failed: 1 });
  expect(sendNotification).toHaveBeenCalledOnce();
});
