import { expect, test } from "@playwright/test";
import { clubs, logIn, users } from "./seed";

test("a member answers a theme with the arrow keys and takes it back", async ({
  page,
}) => {
  await logIn(page, users.carol);
  await page.goto(`/book-clubs/${clubs.seed}/themes`);

  // Carol has answered every suggestion in the seed but Islands.
  const deck = page.getByRole("group", { name: "Themes to answer" });
  const islands = deck.getByRole("heading", { name: "Islands" });
  await expect(islands).toBeVisible();
  await expect(deck.getByText("1 from your club")).toBeVisible();

  const saved = () =>
    page.waitForResponse((response) => response.request().method() === "POST");
  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Islands" }) });
  await expect(row.getByText("Answer to see the count")).toBeVisible();

  const answered = saved();
  await page.keyboard.press("ArrowRight");
  await answered;
  await expect(islands).toBeHidden();
  // Starters follow, the one Alice liked first.
  await expect(deck.getByRole("heading", { name: "Gothic" })).toBeVisible();
  await expect(row.getByText(/^\d of \d interested$/)).toBeVisible();

  const undone = saved();
  await deck.getByRole("button", { name: "Undo" }).click();
  await undone;
  await expect(islands).toBeVisible();
  await expect(row.getByText("Answer to see the count")).toBeVisible();
});
