import { expect, test } from "@playwright/test";
import { clubs, logIn, users } from "./seed";

const OPEN_VOTE_BOOK = "33333333-0000-4000-8000-000000000006"; // The Overstory
const PAST_BOOK = "33333333-0000-4000-8000-000000000002"; // The Remains of the Day
const pageOf = (bookId: string) => `/book-clubs/${clubs.seed}/books/${bookId}`;

test("a book on the schedule opens its history in the club", async ({
  page,
}) => {
  await logIn(page, users.carol);
  await page.goto(`/book-clubs/${clubs.seed}/schedule`);
  await page
    .getByRole("link", { name: "About The Remains of the Day" })
    .click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The Remains of the Day"
  );
  await expect(
    page.getByText("Won the vote with 2 of 3 voters.")
  ).toBeVisible();
  await expect(page.getByText(/^Stevens is the most unreliable/)).toBeVisible();
  // Nominations are anonymous to members.
  await expect(page.getByText(/Nominated by/)).toHaveCount(0);
});

test("admins see who nominated it", async ({ page }) => {
  await logIn(page, users.alice);
  await page.goto(pageOf(PAST_BOOK));
  await expect(page.getByText("Nominated by Bob Member")).toBeVisible();
});

test("a book in an open vote has no page yet", async ({ page }) => {
  await logIn(page, users.alice);
  await page.goto(pageOf(OPEN_VOTE_BOOK));
  await expect(page).toHaveURL(`/book-clubs/${clubs.seed}`);
});

test("non-members land on the club page", async ({ page }) => {
  await logIn(page, users.dave);
  await page.goto(pageOf(PAST_BOOK));
  await expect(page).toHaveURL(`/book-clubs/${clubs.seed}`);
});
