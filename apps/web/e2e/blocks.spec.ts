import { expect, test } from "@playwright/test";
import { clubs, logIn, meetings, users } from "./seed";

test("blocking a member hides their notes until they're unblocked", async ({
  page,
}) => {
  const note = page.getByText("My obsession: houseplants.");
  page.on("dialog", (dialog) => dialog.accept());
  await logIn(page, users.alice);
  await page.goto(`/meetings/${meetings.nominating}`);
  await expect(note).toBeVisible();

  await page.goto(`/book-clubs/${clubs.seed}/members`);
  await page.getByRole("button", { name: "Block Bob Member" }).click();
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();

  await page.goto(`/meetings/${meetings.nominating}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(note).toHaveCount(0);

  await page.goto("/settings");
  await page.getByRole("button", { name: "Unblock Bob Member" }).click();
  await expect(
    page.getByRole("heading", { name: "Blocked people" })
  ).toHaveCount(0);
  await page.goto(`/meetings/${meetings.nominating}`);
  await expect(note).toBeVisible();
});
