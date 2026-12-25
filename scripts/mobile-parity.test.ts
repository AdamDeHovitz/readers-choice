import { describe, expect, it } from "vitest";
import {
  contractImports,
  fieldsSet,
  operationsInApp,
  parityProblems,
  plainActions,
  readLedger,
  screenExists,
  webOnlyActions,
  webPages,
  webRoutes,
  type Ledger,
} from "./mobile-parity";

it("has every website feature in the mobile app or in apps/mobile/parity.json", () => {
  const web = {
    operations: operationsInApp(),
    actions: webOnlyActions(),
    routes: webRoutes(),
    pages: webPages(),
  };
  expect(parityProblems(readLedger(), web, screenExists)).toEqual([]);
});

describe("what it compares", () => {
  it("finds operations, un-migrated actions and pages", () => {
    // One known example of each, so a broken scan can't pass by finding nothing.
    expect(operationsInApp().get("themes.suggest")).toBe(true);
    expect(operationsInApp().get("clubs.delete")).toBe(false);
    expect(operationsInApp().get("meetings.create book")).toBe(true);
    expect(operationsInApp().has("clubs.delete bookClubId")).toBe(false);
    expect(webOnlyActions()).toContain("action demo.enterDemo");
    expect(webRoutes()).toContain("route /api/auth/register");
    expect(webRoutes()).toContain(
      "route /.well-known/oauth-authorization-server"
    );
    expect(webPages()).toContain("page /");
    expect(webPages()).toContain("page /book-clubs/[id]/schedule");
  });

  it("counts value imports, not types", () => {
    const source = `
      import type { ClubTheme } from "@readers-choice/contract/themes";
      import {
        deleteTheme,
        listThemes as list,
        type ClubTheme,
      } from "@readers-choice/contract/themes";
      import { keys } from "somewhere-else";`;
    expect(contractImports(source)).toEqual([
      "themes.deleteTheme",
      "themes.listThemes",
    ]);
    expect(
      contractImports(
        'import { getYearReview } from "@readers-choice/contract/year-review";'
      )
    ).toEqual(["yearReview.getYearReview"]);
  });

  it("tells setting a field from mentioning it", () => {
    const source = `
      import { book } from "books";
      function Row({ author }) { return show(title, meeting.cover); }
      save({ url: "https://x", id, "note": 1 }); // { year: 1 }`;
    expect([...fieldsSet(source)]).toEqual(["url", "id", "note"]);
  });

  it("finds every export that isn't an operation or a type", () => {
    const source = [
      "export async function one() {}",
      "export const two = async () => {};",
      "export const three = serverAction(themes.three);",
      "export const four = serverAction(",
      "  themes.four",
      ");",
      "function helper() {}",
      "export type Five = string;",
      "export { helper };",
    ].join("\n");
    expect(plainActions(source)).toEqual(["one", "two", "export { helper };"]);
  });
});

describe("parityProblems", () => {
  const empty: Ledger = { missing: {}, webOnly: {}, screens: {} };
  const check = (
    ledger: Partial<Ledger>,
    web: {
      operations?: [string, boolean][];
      actions?: string[];
      routes?: string[];
      pages?: string[];
    }
  ) =>
    parityProblems(
      { ...empty, ...ledger },
      {
        operations: new Map(web.operations),
        actions: web.actions ?? [],
        routes: web.routes ?? [],
        pages: web.pages ?? [],
      },
      (file) => file === "real.tsx"
    );

  it("reports each kind of feature the app lacks and nobody listed", () => {
    const problems = check(
      {},
      {
        operations: [["meetings.create", false]],
        actions: ["action a.b"],
        routes: ["route /api/r"],
        pages: ["page /x"],
      }
    );
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('"meetings.create" is on the website');
  });

  it("accepts a feature that's in the app or listed", () => {
    expect(
      check(
        {
          missing: { "action a.b": "Later" },
          webOnly: { "page /y": "Never" },
          screens: { "page /x": "real.tsx" },
        },
        {
          operations: [["meetings.create", true]],
          actions: ["action a.b"],
          pages: ["page /x", "page /y"],
        }
      )
    ).toEqual([]);
  });

  it("reports lines that are out of date", () => {
    const operations: [string, boolean][] = [["meetings.create", true]];
    expect(
      check({ missing: { "meetings.create": "Later" } }, { operations })[0]
    ).toContain("in the mobile app now");
    expect(check({ missing: { gone: "Later" } }, {})[0]).toContain(
      "not on the website"
    );
    expect(
      check({ screens: { "page /x": "fake.tsx" } }, { pages: ["page /x"] })[0]
    ).toContain("fake.tsx");
  });
});
