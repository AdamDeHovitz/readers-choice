import { globSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { operations } from "@/server/operations";
import { executeOperation, type Operation } from "@/server/operation";
import type { Viewer } from "@/server/viewer";
import { countingDb, type QueryStats } from "./counting-db";
import {
  BOOK,
  CLUB,
  ME,
  MEETING,
  sampleTables,
  type SamplePhase,
} from "./sample-rows";

/**
 * How long each page and query operation makes a reader wait on the
 * database. `rounds` is what they feel: queries sent together take one
 * round, and a query that waits for another's answer adds one.
 *
 * A number went up? Send the queries together (`loadForMember` in
 * server/authz.ts checks membership alongside the reads), join in the
 * `select()`, or share a lookup with React's `cache()`. Raise a budget only
 * when the extra wait buys something, and say what in the PR. A number went
 * down? Lower it here, so it stays down.
 */
interface Budget {
  rounds: number;
  queries: number;
}

interface PageBudget {
  /** Opening the page from a tab: its layout is already on screen. */
  tab: Budget;
  /** Loading the URL: the layout first, then the page. */
  load: Budget;
  /** Which stage the sample meetings are in; finalized by default. */
  phase?: SamplePhase;
  /** View it as someone outside the club; as its admin by default. */
  visitor?: boolean;
}

const PAGES: Record<string, PageBudget | PageBudget[]> = {
  "(main)/browse/page.tsx": {
    tab: { rounds: 1, queries: 4 },
    load: { rounds: 1, queries: 4 },
  },
  "(main)/dashboard/page.tsx": {
    tab: { rounds: 1, queries: 1 },
    load: { rounds: 1, queries: 1 },
  },
  "(main)/settings/page.tsx": {
    tab: { rounds: 1, queries: 2 },
    load: { rounds: 1, queries: 2 },
  },
  "book-clubs/[id]/(club)/global-rankings/page.tsx": {
    tab: { rounds: 1, queries: 3 },
    load: { rounds: 2, queries: 6 },
  },
  "book-clubs/[id]/(club)/members/page.tsx": {
    tab: { rounds: 2, queries: 5 },
    load: { rounds: 3, queries: 6 },
  },
  "book-clubs/[id]/(club)/page.tsx": {
    tab: { rounds: 2, queries: 5 },
    load: { rounds: 2, queries: 6 },
  },
  "book-clubs/[id]/(club)/rankings/page.tsx": {
    tab: { rounds: 1, queries: 3 },
    load: { rounds: 2, queries: 6 },
  },
  "book-clubs/[id]/(club)/schedule/page.tsx": {
    tab: { rounds: 1, queries: 4 },
    load: { rounds: 2, queries: 5 },
  },
  "book-clubs/[id]/(club)/themes/page.tsx": {
    tab: { rounds: 1, queries: 2 },
    load: { rounds: 2, queries: 5 },
  },
  "book-clubs/[id]/(club)/year-review/page.tsx": {
    tab: { rounds: 2, queries: 6 },
    load: { rounds: 3, queries: 9 },
  },
  "book-clubs/[id]/(fullscreen)/year-review/present/page.tsx": {
    tab: { rounds: 2, queries: 6 },
    load: { rounds: 2, queries: 6 },
  },
  "join/[code]/page.tsx": {
    visitor: true,
    tab: { rounds: 3, queries: 3 },
    load: { rounds: 3, queries: 3 },
  },
  "meetings/[id]/page.tsx": [
    {
      phase: "nominating",
      tab: { rounds: 2, queries: 6 },
      load: { rounds: 3, queries: 7 },
    },
    {
      phase: "voting",
      tab: { rounds: 2, queries: 6 },
      load: { rounds: 3, queries: 7 },
    },
    {
      phase: "closed",
      tab: { rounds: 4, queries: 12 },
      load: { rounds: 5, queries: 13 },
    },
    {
      phase: "finalized",
      tab: { rounds: 2, queries: 6 },
      load: { rounds: 3, queries: 7 },
    },
  ],
};

/** Pages with nothing to measure, and why. */
const PAGES_WITHOUT_QUERIES: Record<string, string> = {
  "page.tsx": "reads only the session cookie",
  "demo/page.tsx": "reads only the session cookie",
  "login/page.tsx": "reads only the session cookie",
  "privacy/page.tsx": "static",
  "oauth/authorize/page.tsx":
    "opened once per connected app, and fetches the app's own metadata",
};

const OPERATIONS: Record<string, Budget & { input: object }> = {
  "books.search": { input: { query: "" }, rounds: 0, queries: 0 },
  "clubs.browse": { input: {}, rounds: 1, queries: 3 },
  "clubs.members": { input: { bookClubId: CLUB }, rounds: 2, queries: 5 },
  "clubs.mine": { input: {}, rounds: 1, queries: 1 },
  "connectedApps.list": { input: {}, rounds: 1, queries: 1 },
  "invites.get": {
    input: { code: "seedInviteCode00000000" },
    rounds: 3,
    queries: 3,
  },
  "meetings.get": { input: { meetingId: MEETING }, rounds: 2, queries: 5 },
  "meetings.list": { input: { bookClubId: CLUB }, rounds: 1, queries: 4 },
  "meetings.results": { input: { meetingId: MEETING }, rounds: 2, queries: 7 },
  "rankings.book": {
    input: { bookClubId: CLUB, bookId: BOOK, year: 2026 },
    rounds: 1,
    queries: 2,
  },
  "rankings.club": { input: { bookClubId: CLUB }, rounds: 1, queries: 3 },
  "rankings.mine": { input: { bookClubId: CLUB }, rounds: 1, queries: 3 },
  "themes.deck": { input: { bookClubId: CLUB }, rounds: 1, queries: 2 },
  "themes.list": { input: { bookClubId: CLUB }, rounds: 1, queries: 2 },
  "themes.suggestions": { input: { bookClubId: CLUB }, rounds: 1, queries: 2 },
  "yearReview.get": {
    input: { bookClubId: CLUB, year: 2026 },
    rounds: 2,
    queries: 6,
  },
};

const mocks = vi.hoisted(() => ({
  viewer: null as unknown,
  forget: [] as (() => void)[],
}));

vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/viewer", () => ({ getViewer: async () => mocks.viewer }));

// Outside a server render React's cache() does nothing. Give it the memory
// it has on a page, so a lookup the layout and page share counts once.
vi.mock("react", async (importOriginal) => {
  const cache = <A extends unknown[], R>(fn: (...args: A) => R) => {
    let calls: { args: A; result: R }[] = [];
    mocks.forget.push(() => (calls = []));
    return (...args: A): R => {
      const seen = calls.find(
        (call) =>
          call.args.length === args.length &&
          call.args.every((arg, i) => Object.is(arg, args[i]))
      );
      if (seen) return seen.result;
      const result = fn(...args);
      calls.push({ args, result });
      return result;
    };
  };
  return { ...(await importOriginal<typeof import("react")>()), cache };
});

beforeEach(() => {
  // In season for the year in review.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

type Scenario = Pick<PageBudget, "phase" | "visitor">;

/** Run something while signed in, with `size` rows in every table. */
async function measure(
  size: number,
  { phase = "finalized", visitor = false }: Scenario,
  run: (viewer: Viewer) => Promise<unknown>
): Promise<QueryStats> {
  const tables = sampleTables(size, phase);
  const { db, stats } = countingDb(
    visitor ? { ...tables, members: [] } : tables
  );
  const viewer: Viewer = { userId: ME, name: "Me", db };
  mocks.viewer = viewer;
  for (const forget of mocks.forget) forget();
  await run(viewer);
  return stats;
}

async function expectBudget(
  { rounds, queries }: Budget,
  run: (viewer: Viewer) => Promise<unknown>,
  scenario: Scenario = {}
) {
  const small = await measure(2, scenario, run);
  expect(
    { rounds: small.rounds, queries: small.queries.length },
    `sent: ${small.queries.join(", ")}`
  ).toEqual({ rounds, queries });

  const large = await measure(7, scenario, run);
  expect(
    large.queries.length,
    "more rows meant more queries: query for all the rows at once, not per row"
  ).toBe(queries);
}

const APP = path.resolve(__dirname, "../app");

type Component = (props: object) => Promise<unknown>;
const load = async (file: string): Promise<Component> =>
  (await import(path.join(APP, file))).default;

const props = () => ({
  params: Promise.resolve({
    // Club pages and meeting pages both call theirs `id`.
    id: CLUB,
    code: "seedInviteCode00000000",
  }),
  searchParams: Promise.resolve({}),
  children: null,
});

describe("pages", () => {
  const files = globSync("**/page.tsx", { cwd: APP }).sort();

  it("has a budget for every page", () => {
    expect(
      [...Object.keys(PAGES), ...Object.keys(PAGES_WITHOUT_QUERIES)].sort()
    ).toEqual(files);
  });

  const cases = Object.entries(PAGES).flatMap(([file, budgets]) =>
    [budgets].flat().map((budget) => ({
      file,
      name: [file, budget.phase].filter(Boolean).join(", "),
      ...budget,
    }))
  );

  it.each(cases)("$name", async ({ file, tab, load: full, phase, visitor }) => {
    const page = await load(file);
    await expectBudget(tab, () => page(props()), { phase, visitor });

    const layouts = await Promise.all(layoutsAbove(file).map(load));
    await expectBudget(
      full,
      async () => {
        // React renders a page only once its layouts have finished.
        for (const layout of layouts) await layout(props());
        await page(props());
      },
      { phase, visitor }
    );
  });
});

/** The layouts around a page, outermost first, without the static root. */
function layoutsAbove(page: string): string[] {
  const folders = path.dirname(page).split(path.sep);
  return folders
    .map((_, i) => path.join(...folders.slice(0, i + 1), "layout.tsx"))
    .filter((file) => globSync("**/layout.tsx", { cwd: APP }).includes(file));
}

describe("query operations", () => {
  const queries = Object.values(operations)
    .flatMap((domain) => Object.values(domain) as Operation[])
    .filter((op) => op.contract.kind === "query");

  it("has a budget for every query operation", () => {
    expect(Object.keys(OPERATIONS).sort()).toEqual(
      queries.map((op) => op.contract.name).sort()
    );
  });

  it.each(Object.entries(OPERATIONS))("%s", async (name, budget) => {
    const op = queries.find((q) => q.contract.name === name)!;
    await expectBudget(budget, async (viewer) => {
      const { result } = await executeOperation(op, viewer, budget.input);
      expect(result).toMatchObject({ success: true });
    });
  });
});
