import { expect, test, type Page } from "@playwright/test";
import { clubs, meetings } from "./seed";

// The demo's content rotates monthly, so these check its shape, never titles.

async function openDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "See a demo club" }).click();
  await page.getByRole("button", { name: "Open the demo club" }).click();
  await expect(page.getByText("You're in a demo club.")).toBeVisible();
}

test("visitors open the demo club from the home page", async ({ page }) => {
  await openDemo(page);

  await expect(page).toHaveURL(/\/book-clubs\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Voting open")).toBeVisible();
  await page.getByRole("link", { name: "Schedule" }).first().click();
  await expect(page.getByText("Nominations open")).toBeVisible();
  await expect(page.getByText("14 meetings")).toBeVisible();
});

test("the demo refuses changes", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("link", { name: "Vote for a book" }).click();

  const dialog = page.waitForEvent("dialog");
  await page.getByRole("button", { name: "Vote", exact: true }).first().click();
  const message = await dialog;
  expect(message.message()).toContain("This is a demo");
  await message.dismiss();
  await expect(
    page.getByRole("button", { name: "Vote", exact: true }).first()
  ).toHaveAttribute("aria-pressed", "false");
});

test("the demo account sees only the demo club", async ({ page }) => {
  await openDemo(page);

  await page.goto(`/meetings/${meetings.votingOpen}`);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/book-clubs/${clubs.seed}`);
  await expect(page.getByText("Invite required")).toBeVisible();
});

test("exiting the demo signs out", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: "Exit demo" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("link", { name: "See a demo club" })
  ).toBeVisible();
});
