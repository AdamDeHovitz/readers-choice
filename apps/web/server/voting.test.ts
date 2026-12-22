import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { withoutAdminPowers } from "./authz";
import { calculateMeetingResults, setApprovalVote } from "./voting";

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

function meetingRow(votingDeadline: string) {
  return {
    id: "m1",
    book_club_id: "club",
    is_finalized: false,
    nomination_deadline: null,
    voting_deadline: votingDeadline,
  };
}

const members = [{ user_id: "admin" }, { user_id: "member" }];

const option = {
  id: "o1",
  books: { id: "b1", title: "Book", author: "A", cover_url: null },
};

/** Queued results for a meeting with one option and one approval vote. */
function results(
  votingDeadline: string,
  viewer: { is_admin: boolean } | null = { is_admin: false }
) {
  return [
    { data: meetingRow(votingDeadline) },
    { data: viewer },
    { data: members },
    { data: [option] },
    { data: { tally_rules: 1 } },
    { data: [{ user_id: "member", book_option_id: "o1" }] },
    { data: [] },
    { data: [] },
  ];
}

describe("calculateMeetingResults visibility", () => {
  it("hides the live tally from members while voting is open", async () => {
    const { db } = fakeDb(results(future));
    expect(await calculateMeetingResults(db, "m1", "member")).toBeNull();
  });

  it("shows admins the live tally while voting is open", async () => {
    const { db } = fakeDb(results(future, { is_admin: true }));
    const tally = await calculateMeetingResults(db, "m1", "admin");
    expect(tally?.winner?.bookOptionId).toBe("o1");
  });

  it("hides the live tally from an app without its admin's powers", async () => {
    const { db } = fakeDb(results(future, { is_admin: true }));
    const { result, withheld } = await withoutAdminPowers(() =>
      calculateMeetingResults(db, "m1", "admin")
    );
    expect(result).toBeNull();
    expect(withheld).toBe(true);
  });

  it("shows members the results once voting closes", async () => {
    const { db } = fakeDb(results(past));
    const tally = await calculateMeetingResults(db, "m1", "member");
    expect(tally?.winner?.bookOptionId).toBe("o1");
  });

  it("counts with the meeting's own tally rules", async () => {
    const { db } = fakeDb(results(past));
    const tally = await calculateMeetingResults(db, "m1", "member");
    expect(tally?.tallyRules).toBe(1);
  });

  it("hides results from non-members", async () => {
    const { db } = fakeDb(results(past, null));
    await expect(calculateMeetingResults(db, "m1", "outsider")).rejects.toThrow(
      "Meeting not found"
    );
  });
});

describe("setApprovalVote", () => {
  it("casts and takes back a vote", async () => {
    for (const [before, voted] of [
      [null, true],
      [{ user_id: "me" }, false],
    ] as const) {
      const { db, calls } = fakeDb([{ data: before }, { data: voted }]);
      await setApprovalVote(db, "o1", "me", voted);
      expect(calls[1]?.[0]).toContain("toggle_book_vote");
    }
  });

  it("does nothing the second time, so a retry can't undo a vote", async () => {
    for (const [before, voted] of [
      [{ user_id: "me" }, true],
      [null, false],
    ] as const) {
      const { db, calls } = fakeDb([{ data: before }]);
      await setApprovalVote(db, "o1", "me", voted);
      expect(calls).toHaveLength(1);
    }
  });

  it("toggles back when an overlapping retry got in first", async () => {
    // The other request cast the vote between the read and this toggle.
    const { db, remaining } = fakeDb([
      { data: null },
      { data: false },
      { data: true },
    ]);
    await setApprovalVote(db, "o1", "me", true);
    expect(remaining()).toBe(0);
  });
});
