import { describe, expect, it } from "vitest";
import { UserError } from "@readers-choice/core/user-error";
import { fakeDb } from "@/test/fake-db";
import {
  deleteUnusedTheme,
  findOrCreateTheme,
  resolveTheme,
  suggestTheme,
  toggleThemeUpvote,
} from "./themes";

describe("findOrCreateTheme", () => {
  it("treats a blank name as no theme without querying", async () => {
    const { db, calls } = fakeDb([]);
    expect(await findOrCreateTheme(db, "club", "   ", "user")).toBeNull();
    expect(await findOrCreateTheme(db, "club", null, "user")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("reuses an existing theme by trimmed name", async () => {
    const { db, calls } = fakeDb([{ data: { id: "t1" } }]);
    expect(await findOrCreateTheme(db, "club", "  Mysteries ", "user")).toBe(
      "t1"
    );
    expect(calls[0]).toContain('eq("name", "Mysteries")');
  });

  it("creates a missing theme", async () => {
    const { db } = fakeDb([{ data: null }, { data: { id: "new" } }]);
    expect(await findOrCreateTheme(db, "club", "Mysteries", "user")).toBe(
      "new"
    );
  });

  it("uses the concurrently created row on a unique violation", async () => {
    const { db } = fakeDb([
      { data: null },
      { error: { code: "23505", message: "duplicate key" } },
      { data: { id: "raced" } },
    ]);
    expect(await findOrCreateTheme(db, "club", "Mysteries", "user")).toBe(
      "raced"
    );
  });

  it("rethrows other insert errors", async () => {
    const error = { code: "42501", message: "denied" };
    const { db } = fakeDb([{ data: null }, { error }]);
    await expect(
      findOrCreateTheme(db, "club", "Mysteries", "user")
    ).rejects.toBe(error);
  });
});

describe("suggestTheme", () => {
  it("rejects a name similar to an existing theme", async () => {
    const { db } = fakeDb([
      {
        data: [
          {
            id: "t1",
            name: "Science Fiction",
            starter_key: null,
            submitted_by: "x",
            theme_votes: [],
            meetings: [],
          },
        ],
      },
    ]);
    await expect(
      suggestTheme(db, "club", { name: "science fiction" }, "user")
    ).rejects.toThrow(UserError);
  });

  it("stores a trimmed pitch, and a blank one as none", async () => {
    const pitched = fakeDb([{ data: [] }, { data: { id: "t1" } }, {}]);
    await suggestTheme(
      pitched.db,
      "club",
      { name: "Unreliable narrators", pitch: "  Who can you trust? " },
      "user"
    );
    expect(pitched.calls[1].join(" ")).toMatch(
      /"description":"Who can you trust\?"/
    );

    const blank = fakeDb([{ data: [] }, { data: { id: "t2" } }, {}]);
    await suggestTheme(
      blank.db,
      "club",
      { name: "Novellas", pitch: "  " },
      "user"
    );
    expect(blank.calls[1].join(" ")).toMatch(/"description":null/);
  });
});

describe("suggestTheme and starters", () => {
  const starterRow = (interested: boolean) => ({
    data: [
      {
        id: "s1",
        name: "Gothic",
        starter_key: "gothic",
        submitted_by: null,
        theme_votes: [{ interested }],
        meetings: [],
      },
    ],
  });

  it("takes over a starter that only got noes, and clears them", async () => {
    const { db, calls } = fakeDb([
      starterRow(false),
      { data: { id: "s1" } },
      {},
      {},
    ]);
    expect(await suggestTheme(db, "club", { name: "Gothic" }, "user")).toBe(
      "s1"
    );
    expect(calls[1].join(" ")).toMatch(/update\(.*"submitted_by":"user"/);
    expect(calls[2].join(" ")).toMatch(/delete\(\).*eq\("interested", false\)/);
    expect(calls[3].join(" ")).toMatch(/upsert\(.*"interested":true/);
  });

  it("refuses one that's on the club's list", async () => {
    const { db } = fakeDb([starterRow(true)]);
    await expect(
      suggestTheme(db, "club", { name: "Gothic" }, "user")
    ).rejects.toThrow('Theme "Gothic" already exists');
  });
});

describe("toggleThemeUpvote", () => {
  it("turns a no into a yes, and takes back a yes", async () => {
    const no = fakeDb([{ data: { interested: false } }, {}]);
    expect(await toggleThemeUpvote(no.db, "t1", "me")).toBe(true);
    expect(no.calls[1].join(" ")).toMatch(/upsert\(.*"interested":true/);

    const yes = fakeDb([{ data: { interested: true } }, {}]);
    expect(await toggleThemeUpvote(yes.db, "t1", "me")).toBe(false);
    expect(yes.calls[1]).toContain("delete()");
  });
});

describe("resolveTheme", () => {
  const starter = { starterKey: "gothic" };

  it("creates a starter's row once, for the first answer", async () => {
    const first = fakeDb([{ data: null }, { data: { id: "s1" } }]);
    expect(
      await resolveTheme(first.db, "club", starter, { create: true })
    ).toBe("s1");
    expect(first.calls[1].join(" ")).toMatch(
      /insert\(.*"name":"Gothic".*"starter_key":"gothic"/
    );

    const later = fakeDb([{ data: { id: "s1" } }]);
    expect(
      await resolveTheme(later.db, "club", starter, { create: true })
    ).toBe("s1");
  });

  it("creates nothing to take back an answer that isn't there", async () => {
    const { db, calls } = fakeDb([{ data: null }]);
    expect(
      await resolveTheme(db, "club", starter, { create: false })
    ).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("uses the row another member created at the same moment", async () => {
    const { db } = fakeDb([
      { data: null },
      { error: { code: "23505", message: "duplicate key" } },
      { data: { id: "raced" } },
    ]);
    expect(await resolveTheme(db, "club", starter, { create: true })).toBe(
      "raced"
    );
  });

  it("links a member's theme that has the starter's name", async () => {
    const { db, calls } = fakeDb([
      { data: null },
      { error: { code: "23505", message: "duplicate key" } },
      { data: null },
      { data: { id: "named" } },
      {},
    ]);
    expect(await resolveTheme(db, "club", starter, { create: true })).toBe(
      "named"
    );
    expect(calls[4].join(" ")).toMatch(/update\(.*"starter_key":"gothic"/);
  });

  it("refuses an unknown starter and another club's theme", async () => {
    await expect(
      resolveTheme(
        fakeDb([]).db,
        "club",
        { starterKey: "nope" },
        { create: true }
      )
    ).rejects.toThrow("Theme not found");
    const { db } = fakeDb([
      {
        data: {
          id: "t1",
          book_club_id: "other",
          submitted_by: null,
          starter_key: null,
          meetings: [],
        },
      },
    ]);
    await expect(
      resolveTheme(db, "club", { themeId: "t1" }, { create: true })
    ).rejects.toThrow("Theme not found");
  });
});

describe("deleteUnusedTheme", () => {
  it("refuses to delete a theme a meeting uses", async () => {
    const { db, calls } = fakeDb([]);
    await expect(
      deleteUnusedTheme(db, {
        id: "t1",
        bookClubId: "club",
        name: "Islands",
        pitch: null,
        submittedBy: "user",
        isStarter: false,
        timesUsed: 1,
      })
    ).rejects.toThrow("Cannot delete theme that has been used in meetings");
    expect(calls).toHaveLength(0);
  });
});
