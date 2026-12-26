import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import {
  blockPerson,
  listReports,
  report,
  resolveReport,
  restoreAccount,
  suspendAccount,
} from "./moderation";

const CLUB = "22222222-0000-4000-8000-000000000001";
const NOTE = "55555555-0000-4000-8000-000000000001";
const PERSON = "11111111-0000-4000-8000-000000000002";
const REPORT = "99999999-0000-4000-8000-000000000001";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  return { viewer: { userId: "me", name: "Me", db: fake.db }, ...fake };
}

const allowed = { data: true };
const member = { data: { is_admin: false } };
const admin = { data: { is_admin: true } };
const superAdmin = { data: { is_super_admin: true } };
const note = {
  data: {
    nomination_note: "A nasty note",
    added_by: PERSON,
    meetings: { book_club_id: CLUB },
  },
};
const onNote = { target: { kind: "nomination", bookOptionId: NOTE } } as const;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("report", () => {
  it("records the text and its author, without telling the reporter", async () => {
    const { viewer, calls } = viewerWith([allowed, note, member, {}]);
    const { result } = await executeOperation(report, viewer, {
      ...onNote,
      reason: "harassment",
    });
    expect(result).toEqual({ success: true, data: undefined });
    const insert = calls.at(-1)?.join(".");
    expect(insert).toContain("A nasty note");
    expect(insert).toContain(PERSON);
  });

  it("refuses to look inside someone else's club", async () => {
    const { viewer, calls } = viewerWith([allowed, note, { data: null }]);
    const { result } = await executeOperation(report, viewer, {
      ...onNote,
      reason: "spam",
    });
    expect(result).toMatchObject({ code: "refused" });
    expect(JSON.stringify(calls)).not.toContain("insert");
  });

  it("updates the report when someone sends it again", async () => {
    const { viewer, calls } = viewerWith([
      allowed,
      note,
      member,
      { error: { code: "23505" } },
      {},
    ]);
    const { result } = await executeOperation(report, viewer, {
      ...onNote,
      reason: "spam",
    });
    expect(result.success).toBe(true);
    expect(calls.at(-1)?.join(".")).toContain("update(");
  });

  it("keeps who's asking to join from ordinary members", async () => {
    const target = {
      target: { kind: "person", bookClubId: CLUB, userId: PERSON },
      reason: "spam",
    } as const;
    const asking = [
      { data: { name: "Dave" } },
      { data: null },
      { data: { message: "Let me in" } },
    ];
    const asMember = viewerWith([allowed, member, ...asking]);
    const refused = await executeOperation(report, asMember.viewer, target);
    expect(refused.result).toMatchObject({
      error: "That isn't there any more",
    });

    const asAdmin = viewerWith([allowed, admin, ...asking, {}]);
    const sent = await executeOperation(report, asAdmin.viewer, target);
    expect(sent.result.success).toBe(true);
    expect(asAdmin.calls.at(-1)?.join(".")).toContain("Let me in");
  });

  it("stops someone who sends too many", async () => {
    const { viewer } = viewerWith([{ data: false }]);
    const { result } = await executeOperation(report, viewer, {
      ...onNote,
      reason: "spam",
    });
    expect(result).toMatchObject({
      error: "Too many reports. Please try again later.",
    });
  });
});

describe("answering reports", () => {
  const found = {
    data: { id: REPORT, kind: "theme", target_id: NOTE, book_club_id: CLUB },
  };

  it("is for super admins only", async () => {
    const notSuper = [{ data: { is_super_admin: false } }];
    const refused = { error: "Only super admins can do this" };

    const listing = viewerWith(notSuper);
    const list = await executeOperation(listReports, listing.viewer, {});
    expect(list.result).toMatchObject(refused);
    expect(listing.calls).toHaveLength(1);

    const answering = viewerWith(notSuper);
    const answer = await executeOperation(resolveReport, answering.viewer, {
      reportId: REPORT,
      resolution: "removed",
    });
    expect(answer.result).toMatchObject(refused);
    expect(answering.calls).toHaveLength(1);
  });

  it("erases the text before closing the report", async () => {
    const { viewer, calls } = viewerWith([
      superAdmin,
      found,
      { count: 1 },
      {},
      {},
    ]);
    const { result, invalidated } = await executeOperation(
      resolveReport,
      viewer,
      { reportId: REPORT, resolution: "removed" }
    );
    expect(result.success).toBe(true);
    expect(calls[3]?.join(".")).toContain("Removed theme 000001");
    expect(calls[4]?.join(".")).toContain(`eq("id", "${REPORT}")`);
    expect(invalidated).toContainEqual(["club", CLUB]);
  });

  it("deletes a theme no meeting uses", async () => {
    const { viewer, calls } = viewerWith([
      superAdmin,
      found,
      { count: 0 },
      {},
      {},
    ]);
    await executeOperation(resolveReport, viewer, {
      reportId: REPORT,
      resolution: "removed",
    });
    expect(calls[3]?.join(".")).toContain("delete()");
  });

  it("changes nothing else when dismissing", async () => {
    const { viewer, calls } = viewerWith([superAdmin, found, {}]);
    await executeOperation(resolveReport, viewer, {
      reportId: REPORT,
      resolution: "dismissed",
    });
    expect(calls.map((chain) => chain[0])).toEqual([
      'from("users")',
      'from("reports")',
      'from("reports")',
    ]);
  });
});

describe("blocking", () => {
  it("refuses someone the reader can't see", async () => {
    const { viewer, calls } = viewerWith([
      allowed,
      { data: null },
      { data: null },
    ]);
    const { result } = await executeOperation(blockPerson, viewer, {
      bookClubId: CLUB,
      userId: PERSON,
    });
    expect(result).toMatchObject({ code: "refused" });
    expect(JSON.stringify(calls)).not.toContain("upsert");
  });
});

describe("suspending", () => {
  it("is for super admins only", async () => {
    const notSuper = { data: { is_super_admin: false } };
    const { viewer, calls } = viewerWith([notSuper, notSuper]);
    const person = { userId: PERSON };
    const suspend = await executeOperation(suspendAccount, viewer, person);
    const restore = await executeOperation(restoreAccount, viewer, person);
    expect(suspend.result).toMatchObject({ code: "refused" });
    expect(restore.result).toMatchObject({ code: "refused" });
    // Only the two permission checks.
    expect(calls).toHaveLength(2);
  });
});
