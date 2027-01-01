import { expect, test } from "@playwright/test";
import { clubs, logIn, users } from "./seed";

test("only admins of a club that hasn't met are led through setup", async ({
  page,
}) => {
  const setup = page.getByRole("heading", { name: "Set up your club" });
  const upNext = page.getByText("Up next");

  // Dave is alone in Other Club, with its first meeting to come.
  await logIn(page, users.dave);
  await page.goto(`/book-clubs/${clubs.other}`);
  await expect(setup).toBeVisible();
  await page.getByRole("button", { name: /^Invite people/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Invite Members");

  for (const user of [users.alice, users.bob]) {
    await logIn(page, user);
    await page.goto(`/book-clubs/${clubs.seed}`);
    await expect(upNext).toBeVisible();
    await expect(setup).toBeHidden();
  }
});
