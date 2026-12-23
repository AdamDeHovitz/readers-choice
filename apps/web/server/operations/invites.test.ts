import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as invites from "./invites";

const CLUB = "22222222-0000-4000-8000-000000000001";
const ME = "11111111-0000-4000-8000-000000000004";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  const viewer: Viewer = { userId: ME, name: "Me", db: fake.db };
  return { viewer, ...fake };
}

const allowed = { data: true };
const activeInvite = {
  data: {
    is_active: true,
    expires_at: null,
    book_clubs: { id: CLUB, name: "Seed Club", description: null },
  },
};

describe("joinViaInvite", () => {
  it("adds the member, clears any request they made, and refreshes", async () => {
    const { viewer, calls } = viewerWith([
      allowed,
      activeInvite,
      { data: null },
      {},
      {},
    ]);
    expect(
      await executeOperation(invites.joinViaInvite, viewer, {
        code: "abcdefgh",
      })
    ).toEqual({
      result: {
        success: true,
        data: { bookClubId: CLUB, bookClubName: "Seed Club" },
      },
      invalidated: [["me", "clubs"], ["club", CLUB], ["clubs"]],
    });
    expect(calls[3]![0]).toBe('from("members")');
    expect(calls[4]).toEqual([
      'from("join_requests")',
      "delete()",
      `eq("book_club_id", "${CLUB}")`,
      `eq("user_id", "${ME}")`,
    ]);
  });

  it("refuses an unknown code", async () => {
    const { viewer } = viewerWith([allowed, { data: null }]);
    const { result } = await executeOperation(invites.joinViaInvite, viewer, {
      code: "abcdefgh",
    });
    expect(result).toEqual({
      success: false,
      error: "Invalid or expired invite link",
      code: "refused",
    });
  });

  it("refuses existing members", async () => {
    const { viewer, remaining } = viewerWith([
      allowed,
      activeInvite,
      { data: { is_admin: false } },
    ]);
    const { result } = await executeOperation(invites.joinViaInvite, viewer, {
      code: "abcdefgh",
    });
    expect(result).toMatchObject({ success: false, code: "refused" });
    expect(remaining()).toBe(0);
  });

  it("refuses after too many attempts, before looking up the code", async () => {
    const { viewer, calls } = viewerWith([{ data: false }]);
    const { result } = await executeOperation(invites.joinViaInvite, viewer, {
      code: "abcdefgh",
    });
    expect(result).toMatchObject({
      error: "Too many attempts. Try again later.",
    });
    expect(calls).toHaveLength(1);
  });
});

describe("createInviteLink", () => {
  it("refuses non-admins", async () => {
    const { viewer, calls } = viewerWith([{ data: { is_admin: false } }]);
    const { result } = await executeOperation(
      invites.createInviteLink,
      viewer,
      {
        bookClubId: CLUB,
      }
    );
    expect(result).toEqual({
      success: false,
      error: "Only admins can create invite links",
      code: "refused",
    });
    expect(calls).toHaveLength(1);
  });
});

describe("getInvite", () => {
  const load = (viewer: Viewer) =>
    executeOperation(invites.getInvite, viewer, { code: "abcdefgh" });

  it("names the club, and says whether the viewer is in it", async () => {
    const { viewer } = viewerWith([allowed, activeInvite, { data: null }]);
    expect((await load(viewer)).result).toEqual({
      success: true,
      data: {
        bookClubId: CLUB,
        bookClubName: "Seed Club",
        bookClubDescription: null,
        isMember: false,
      },
    });
  });

  it("answers the same for unknown and turned-off codes", async () => {
    const off = { data: { ...activeInvite.data, is_active: false } };
    const [unknown, inactive] = await Promise.all(
      [{ data: null }, off].map(
        async (invite) =>
          (await load(viewerWith([allowed, invite]).viewer)).result
      )
    );
    expect(unknown).toMatchObject({ success: false, code: "refused" });
    expect(inactive).toEqual(unknown);
  });

  it("refuses after too many lookups, before trying the code", async () => {
    const { viewer, calls } = viewerWith([{ data: false }]);
    expect((await load(viewer)).result).toMatchObject({
      error: "Too many attempts. Try again later.",
    });
    expect(calls).toHaveLength(1);
  });
});
