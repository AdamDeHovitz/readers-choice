import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import type { MeetingContext } from "./meetings";
import { nominateBook } from "./nominations";

const meeting: MeetingContext = {
  id: "m1",
  bookClubId: "club",
  meetingDate: "2026-12-01T00:00:00Z",
  isFinalized: false,
  nominationDeadline: null,
  votingDeadline: null,
};
const book = { data: { description: null, page_count: null } };

describe("nominateBook", () => {
  it("says a book is already nominated, even when two people race", async () => {
    const earlier = fakeDb([{ data: { id: "o1" } }, book]);
    const race = fakeDb([
      { data: null },
      book,
      { error: { code: "23505", message: "duplicate key" } },
    ]);
    for (const { db, remaining } of [earlier, race]) {
      await expect(nominateBook(db, meeting, "b1", "me", null)).rejects.toThrow(
        "already been nominated"
      );
      expect(remaining()).toBe(0);
    }
  });
});
