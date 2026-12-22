import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { createBookClub, getBookClubDetails } from "./clubs";

describe("getBookClubDetails", () => {
  const club = {
    id: "club-1",
    name: "Readers",
    description: null,
    join_policy: "invite_only",
  };
  const members = [
    {
      user_id: "alice",
      is_admin: true,
      joined_at: "2026-01-01T00:00:00Z",
      users: {
        id: "alice",
        name: "Alice",
        email: "alice@example.test",
        avatar_url: null,
      },
    },
  ];
  const detailsFor = (userId: string) => {
    const { db } = fakeDb([{ data: club }, { data: members }]);
    return getBookClubDetails({ userId, name: "Viewer", db }, club.id);
  };

  it("tells visitors how many members there are, but not who", async () => {
    const details = await detailsFor("dave");
    expect(details).toMatchObject({
      memberCount: 1,
      members: [],
      currentUserIsMember: false,
      currentUserIsAdmin: false,
    });
    expect(JSON.stringify(details)).not.toContain("Alice");
  });

  it("shows members who else is in the club", async () => {
    expect(await detailsFor("alice")).toMatchObject({
      memberCount: 1,
      members: [{ name: "Alice", email: "alice@example.test", isAdmin: true }],
      currentUserIsMember: true,
    });
  });
});

describe("createBookClub", () => {
  it("creates the club and its admin membership in one database call", async () => {
    const { db, calls } = fakeDb([{ data: "club-1" }]);
    expect(
      await createBookClub(db, { name: "Readers", description: "Hi" }, "user-1")
    ).toBe("club-1");
    expect(calls).toEqual([
      [
        'rpc("create_book_club", {"p_name":"Readers","p_creator_id":"user-1","p_description":"Hi"})',
      ],
    ]);
  });

  it("omits a missing description so the database default applies", async () => {
    const { db, calls } = fakeDb([{ data: "club-1" }]);
    await createBookClub(db, { name: "Readers", description: null }, "user-1");
    expect(calls[0][0]).not.toContain("p_description");
  });

  it("rethrows database errors", async () => {
    const error = { message: "boom" };
    const { db } = fakeDb([{ error }]);
    await expect(
      createBookClub(db, { name: "Readers", description: null }, "user-1")
    ).rejects.toBe(error);
  });
});
