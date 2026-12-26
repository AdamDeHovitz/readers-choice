import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { DEMO_READ_ONLY_MESSAGE } from "../demo/guard";
import { DEMO_VISITOR_ID } from "../demo/ids";
import { executeOperation } from "../operation";
import { deleteAccount } from "./account";

const CLUB = "22222222-0000-4000-8000-000000000001";
const myClub = {
  is_admin: true,
  joined_at: null,
  book_clubs: { id: CLUB, name: "Seed Club", description: null },
};

function viewerWith(results: Parameters<typeof fakeDb>[0], userId = "me") {
  const fake = fakeDb(results);
  return { viewer: { userId, name: "Me", db: fake.db }, ...fake };
}

describe("deleteAccount", () => {
  it("deletes the viewer, whoever the input names", async () => {
    const { viewer, calls } = viewerWith([{ data: [myClub] }, {}]);
    const { result, invalidated } = await executeOperation(
      deleteAccount,
      viewer,
      { userId: "someone-else" }
    );
    expect(result).toEqual({ success: true, data: undefined });
    expect(JSON.stringify(calls)).toContain("delete_account");
    expect(JSON.stringify(calls)).not.toContain("someone-else");
    expect(invalidated).toContainEqual(["club", CLUB]);
  });

  it("refuses the demo visitor, whom everyone shares", async () => {
    const { viewer, calls } = viewerWith([], DEMO_VISITOR_ID);
    const { result } = await executeOperation(deleteAccount, viewer, {});
    expect(result).toMatchObject({ error: DEMO_READ_ONLY_MESSAGE });
    expect(calls).toHaveLength(0);
  });

  it("does nothing when signed out", async () => {
    const { result } = await executeOperation(deleteAccount, null, {});
    expect(result).toMatchObject({ code: "unauthenticated" });
  });
});
