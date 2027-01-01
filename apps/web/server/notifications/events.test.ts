import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { describeEvent } from "./events";

const members = [
  { user_id: "alice", is_admin: true },
  { user_id: "bob", is_admin: false },
];
const club = {
  id: "c1",
  name: "Seed Club",
  is_demo: false,
  notify_nominations: true,
  notify_meetings: true,
  members,
};
const meeting = {
  // 7 PM on the 5th in New York, already the 6th in UTC.
  meeting_date: "2027-01-06T00:00:00Z",
  nomination_deadline: null,
  voting_deadline: null,
  is_finalized: true,
  books: { title: "Dune" },
  book_clubs: club,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("meetings", () => {
  const describeMeeting = (
    kind: "meetingScheduled" | "bookPicked" | "meetingMoved",
    row: object | null
  ) =>
    describeEvent(fakeDb([{ data: row }]).db, "alice", {
      kind,
      meetingId: "m1",
    });

  it("gives each phone the date in its own time zone", async () => {
    const news = await describeMeeting("meetingScheduled", {
      ...meeting,
      is_finalized: false,
      books: null,
    });
    expect(news).toMatchObject({
      kind: "meetingScheduled",
      userIds: ["alice", "bob"],
      title: "Seed Club",
      data: { kind: "meetingScheduled", bookClubId: "c1", meetingId: "m1" },
    });
    expect(news!.body("America/New_York")).toBe(
      "Nominations are open for a new meeting: Tuesday, January 5 at 7:00 PM."
    );
    expect(news!.body("Europe/Paris")).toBe(
      "Nominations are open for a new meeting: Wednesday, January 6 at 1:00 AM."
    );
  });

  it("leaves the date out for a phone whose time zone isn't known", async () => {
    const scheduled = await describeMeeting("meetingScheduled", meeting);
    expect(scheduled!.body(null)).toBe("New meeting. We're reading Dune.");
    const picked = await describeMeeting("bookPicked", meeting);
    expect(picked!.body(null)).toBe("We're reading Dune next.");
  });

  it("doesn't invite nominations that have already closed", async () => {
    const news = await describeMeeting("meetingScheduled", {
      ...meeting,
      is_finalized: false,
      books: null,
      nomination_deadline: "2026-12-20T00:00:00Z",
    });
    expect(news!.body(null)).toBe("New meeting.");
  });

  it("keeps quiet about nominations if the club does, but not about a book", async () => {
    const quiet = {
      ...meeting,
      book_clubs: { ...club, notify_nominations: false },
    };
    const open = { ...quiet, is_finalized: false, books: null };
    expect(await describeMeeting("meetingScheduled", open)).toBeNull();
    expect(await describeMeeting("meetingScheduled", quiet)).not.toBeNull();
  });

  it("names the book", async () => {
    const scheduled = await describeMeeting("meetingScheduled", meeting);
    expect(scheduled!.body("America/New_York")).toBe(
      "New meeting: Tuesday, January 5 at 7:00 PM. We're reading Dune."
    );
    const picked = await describeMeeting("bookPicked", meeting);
    expect(picked!.body("America/New_York")).toBe(
      "We're reading Dune for Tuesday, January 5 at 7:00 PM."
    );
  });

  it("gives a moved meeting's new date", async () => {
    const moved = await describeMeeting("meetingMoved", meeting);
    expect(moved).toMatchObject({
      kind: "meetingMoved",
      userIds: ["alice", "bob"],
      data: { kind: "meetingMoved", bookClubId: "c1", meetingId: "m1" },
    });
    expect(moved!.body("America/New_York")).toBe(
      "Meeting moved to Tuesday, January 5 at 7:00 PM. We're reading Dune."
    );
    expect(moved!.body("Europe/Paris")).toBe(
      "Meeting moved to Wednesday, January 6 at 1:00 AM. We're reading Dune."
    );
    expect(moved!.body(null)).toBe("A meeting has moved. We're reading Dune.");
  });

  it("keeps quiet about a move if the club turned meeting reminders off", async () => {
    const quiet = {
      ...meeting,
      book_clubs: { ...club, notify_meetings: false },
    };
    expect(await describeMeeting("meetingMoved", quiet)).toBeNull();
    expect(await describeMeeting("bookPicked", quiet)).not.toBeNull();
  });

  it.each([
    ["in the past", { ...meeting, meeting_date: "2026-12-01T00:00:00Z" }],
    ["deleted since", null],
    ["the demo club's", { ...meeting, book_clubs: { ...club, is_demo: true } }],
  ])("says nothing about one that's %s", async (_, row) => {
    expect(await describeMeeting("bookPicked", row)).toBeNull();
    expect(await describeMeeting("meetingMoved", row)).toBeNull();
  });
});

describe("joining", () => {
  const request = (isFirst: boolean) =>
    describeEvent(
      fakeDb([{ data: club }, { data: { name: "Dave" } }, { data: isFirst }])
        .db,
      "dave",
      { kind: "joinRequested", bookClubId: "c1" }
    );

  it("tells only the admins who asked", async () => {
    const news = await request(true);
    expect(news).toMatchObject({ userIds: ["alice"], title: "Seed Club" });
    expect(news!.body("UTC")).toBe("Dave asked to join.");
  });

  it("doesn't repeat it when they ask again the same day", async () => {
    expect(await request(false)).toBeNull();
  });

  it("tells the people let in, if they still are", async () => {
    const news = await describeEvent(fakeDb([{ data: club }]).db, "alice", {
      kind: "joinApproved",
      bookClubId: "c1",
      userIds: ["bob", "withdrew"],
    });
    expect(news).toMatchObject({ userIds: ["bob"] });
  });
});
