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

  const saved = () =>
    page.waitForResponse((response) => response.request().method() === "POST");
  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Islands" }) });
  // The count waits for her answer.
  const count = row.getByText(/^\d of \d interested$/);
  await expect(count).toBeHidden();

  const answered = saved();
  // The server sends the card before the page listens for keys, so a press
  // right away can be lost.
  await expect(async () => {
    await page.keyboard.press("ArrowRight");
    await expect(islands).toBeHidden({ timeout: 2_000 });
  }).toPass();
  await answered;
  // Starters follow, the one Alice liked first.
  await expect(deck.getByRole("heading", { name: "Gothic" })).toBeVisible();
  await expect(count).toBeVisible();

  const undone = saved();
  await deck.getByRole("button", { name: "Undo" }).click();
  await undone;
  await expect(islands).toBeVisible();
  await expect(count).toBeHidden();
});
