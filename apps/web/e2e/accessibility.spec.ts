import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { clubs, logIn, meetings, users } from "./seed";

// WCAG 2.0, 2.1 and 2.2, levels A and AA. axe catches what a program can
// (names, contrast, roles, labels), so the last test uses the keyboard.
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] as const;

// Animations off: text that's still fading in fails on contrast.
test.use({ contextOptions: { reducedMotion: "reduce" } });

/**
 * An exception to one rule, which is for speech control: a control's name
 * must hold the words on it. In the calendar "Friday, January 15th" does hold
 * "15", but axe compares whole words, and the "Fr" heading isn't a control.
 */
const isCalendarDate = (rule: string, html: string) =>
  rule === "label-content-name-mismatch" &&
  /^<th |aria-label="[^"]+ \d+(st|nd|rd|th), \d{4}/.test(html);

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags([...WCAG])
    .analyze();
  // One line per element, so a failure says what to fix and where.
  const problems = violations.flatMap(({ id, help, nodes }) =>
    nodes
      .filter(({ html }) => !isCalendarDate(id, html))
      .map(
        ({ target, any }) =>
          `${id}: ${help}\n  ${target.join(" ")}\n  ${any[0]?.message ?? ""}`
      )
  );
  expect(problems.join("\n")).toBe("");
}

interface Screen {
  name: string;
  path: string;
  /** Signed out if omitted. */
  user?: string;
  /** Opens what to check, such as a dialog, and waits for it. */
  open?: (page: Page) => Promise<void>;
}

/** Press a button and wait for the dialog it opens. */
const dialog = (button: string) => async (page: Page) => {
  await page.getByRole("button", { name: button }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
};

/** Search for a book the club already nominated, and one it hasn't. */
async function searchForBooks(page: Page) {
  const found = (title: string, author: string) => ({
    externalId: title,
    externalSource: "open_library",
    title,
    author,
    coverUrl: null,
    publishedYear: 1998,
    subtitle: null,
    authors: [author],
    editionTitles: [],
    editionCount: 9,
  });
  const books = [
    found("The Orchid Thief", "Susan Orlean"),
    found("Orchid Fever", "Eric Hansen"),
  ];
  // The real search asks Open Library.
  await page.route("**/api/v1/books.candidates", (route) =>
    route.fulfill({ json: { success: true, data: { books }, invalidate: [] } })
  );
  await page.getByRole("searchbox").fill("orchid");
  const results = page.getByRole("list", { name: "Search results" });
  await expect(results.getByText("Already nominated")).toBeVisible();
  await expect(page.getByText("Looking for more…")).toBeHidden();
}

/** Open a page of the demo club, which has a year of meetings. */
const inDemoClub = (path: string) => async (page: Page) => {
  await page.getByRole("button", { name: "Open the demo club" }).click();
  await expect(page.getByText("You're in a demo club.")).toBeVisible();
  await page.goto(new URL(page.url()).pathname + path);
  await expect(page.getByRole("heading").first()).toBeVisible();
};

const seedClub = `/book-clubs/${clubs.seed}`;
const { alice, bob, carol, dave } = users;

const screens: Screen[] = [
  { name: "home", path: "/" },
  {
    name: "email sign-in",
    path: "/login",
    open: async (page) => {
      await page.getByRole("button", { name: "Email & Password" }).click();
      await expect(page.getByLabel("Password")).toBeVisible();
    },
  },
  { name: "forgot password", path: "/forgot-password" },
  { name: "demo", path: "/demo" },
  { name: "invite", path: "/join/seedInviteCode00000000", user: dave },

  { name: "my clubs", path: "/dashboard", user: bob },
  { name: "browse", path: "/browse", user: alice },
  { name: "settings", path: "/settings", user: bob },
  {
    name: "delete account",
    path: "/settings",
    user: bob,
    open: dialog("Delete account"),
  },

  { name: "club", path: seedClub, user: bob },
  { name: "club setup", path: `/book-clubs/${clubs.other}`, user: dave },
  { name: "schedule", path: `${seedClub}/schedule`, user: bob },
  {
    name: "schedule a meeting, with its calendar open",
    path: `${seedClub}/schedule`,
    user: alice,
    open: async (page) => {
      await dialog("Schedule meeting")(page);
      await page.getByLabel("Meeting Date & Time").click();
      await expect(page.getByRole("grid")).toBeVisible();
    },
  },
  {
    name: "log a past meeting",
    path: `${seedClub}/schedule`,
    user: alice,
    open: dialog("Log past meeting"),
  },
  {
    name: "invite people",
    path: `${seedClub}/members`,
    user: alice,
    open: dialog("Invite members"),
  },
  { name: "members, as an admin", path: `${seedClub}/members`, user: alice },
  { name: "themes", path: `${seedClub}/themes`, user: carol },
  {
    name: "edit a theme",
    path: `${seedClub}/themes`,
    user: bob,
    open: dialog("Edit Islands"),
  },
  { name: "my ranking", path: `${seedClub}/rankings`, user: alice },
  { name: "club ranking", path: `${seedClub}/global-rankings`, user: bob },
  {
    name: "a book's history",
    path: `${seedClub}/books/33333333-0000-4000-8000-000000000002`,
    user: bob,
  },
  {
    name: "year in review, mostly empty",
    path: `${seedClub}/year-review`,
    user: alice,
  },
  { name: "year in review", path: "/demo", open: inDemoClub("/year-review") },
  {
    name: "year in review, presented",
    path: "/demo",
    open: inDemoClub("/year-review/present"),
  },

  {
    name: "nominate, with search results",
    path: `/meetings/${meetings.nominating}`,
    user: bob,
    open: searchForBooks,
  },
  {
    name: "edit a meeting",
    path: `/meetings/${meetings.nominating}`,
    user: alice,
    open: dialog("Edit"),
  },
  { name: "ballot", path: `/meetings/${meetings.votingOpen}`, user: carol },
  {
    name: "ranked ballot",
    path: `/meetings/${meetings.votingOpen}`,
    user: alice,
  },
  {
    name: "results waiting on an admin",
    path: `/meetings/${meetings.votingClosed}`,
    user: alice,
  },
  {
    name: "voting results",
    path: `/meetings/${meetings.finalized}`,
    user: carol,
    open: async (page) => {
      await page.getByRole("button", { name: "See voting results" }).click();
      await expect(page.getByText("Vote winner")).toBeVisible();
    },
  },
];

for (const { name, path, user, open } of screens) {
  test(`${name} has no accessibility violations`, async ({ page }) => {
    if (user) await logIn(page, user);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await open?.(page);
    await expectAccessible(page);
  });
}

/** Press Tab until something has focus, as a keyboard user would. */
async function tabTo(page: Page, target: Locator) {
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(target).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 10_000 });
}

test("a meeting can be scheduled with only the keyboard", async ({ page }) => {
  await logIn(page, users.dave);
  await page.goto(`/book-clubs/${clubs.other}/schedule`);
  const schedule = page.getByRole("button", { name: "Schedule meeting" });
  const form = page.getByRole("dialog");
  const date = form.getByLabel("Meeting Date & Time");

  await tabTo(page, schedule);
  await page.keyboard.press("Enter");
  await expect(form).toBeVisible();

  // Pick a day a week after the calendar's first stop.
  await tabTo(page, date);
  await page.keyboard.press("Enter");
  await tabTo(page, form.getByRole("button", { name: /^Today/ }));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(date).not.toHaveText("Pick a date");
  await expect(date).toBeFocused();

  await tabTo(page, form.getByRole("button", { name: "Create Meeting" }));
  // Focus stays in the dialog, then goes back to what opened it.
  await tabTo(page, form.getByRole("button", { name: "Close" }));
  await tabTo(page, date);
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(schedule).toBeFocused();
});
