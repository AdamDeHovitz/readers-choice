import { expect, test } from "@playwright/test";
import { logIn, meetings, users } from "./seed";

test("a member reports a note, and a super admin answers", async ({ page }) => {
  const note = "My obsession: houseplants.";
  await logIn(page, users.carol);
  await page.goto(`/meetings/${meetings.nominating}`);
  await page
    .getByRole("figure")
    .filter({ hasText: note })
    .getByRole("button", { name: "Report: this note" })
    .click();
  await page.getByRole("radio", { name: "Something else" }).check();
  await page.getByLabel(/Anything else/).fill("Too many plants");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thanks for telling us")).toBeVisible();

  // It doesn't exist for ordinary members.
  await page.goto("/moderation");
  await expect(page.getByRole("heading", { name: "Reports" })).toHaveCount(0);

  await page.context().clearCookies();
  await logIn(page, users.alice);
  await page.goto("/settings");
  await page.getByRole("link", { name: /reports? waiting/ }).click();
  await expect(page.getByText(note)).toBeVisible();
  await expect(page.getByText("Too many plants")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("No reports waiting")).toBeVisible();
});
