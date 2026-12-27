import { expect, test } from "@playwright/test";
import { clubs, logIn, users } from "./seed";

test("a voting deadline needs a nomination deadline", async ({ page }) => {
  await logIn(page, users.dave);
  // Other Club has too few meetings to suggest dates, so they start blank.
  await page.goto(`/book-clubs/${clubs.other}/schedule`);
  await page.getByRole("button", { name: "Schedule meeting" }).click();

  const form = page.getByRole("dialog");
  const pickToday = async (label: string) => {
    await form.getByLabel(label).click();
    await form.getByRole("button", { name: /^Today/ }).click();
  };
  const pickNextMonth = async (label: string) => {
    await form.getByLabel(label).click();
    await form.getByRole("button", { name: /next month/i }).click();
    await form.getByRole("button", { name: / 15th,/ }).click();
  };
  const create = form.getByRole("button", { name: "Create Meeting" });
  const message = form.getByText("Add a nomination deadline.");

  await pickNextMonth("Meeting Date & Time");
  await expect(create).toBeEnabled();
  await pickNextMonth("Voting Deadline (Optional)");
  await expect(message).toBeVisible();
  await expect(create).toBeDisabled();
  await pickToday("Nomination Deadline");
  await expect(message).toBeHidden();
  await expect(create).toBeEnabled();
});
