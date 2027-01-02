import { expect, test } from "@playwright/test";
import { clubs, logIn, meetings, users } from "./seed";

test("a new meeting suggests deadlines, which can be cleared", async ({
  page,
}) => {
  await logIn(page, users.dave);
  // Other Club has too few meetings to suggest dates, so they start blank.
  await page.goto(`/book-clubs/${clubs.other}/schedule`);
  await page.getByRole("button", { name: "Schedule meeting" }).click();

  const form = page.getByRole("dialog");
  const nominations = form.getByLabel(/^Nomination deadline/);
  const voting = form.getByLabel(/^Voting deadline/);
  const create = form.getByRole("button", { name: "Create meeting" });
  const message = form.getByText("Add a nomination deadline.");
  const clear = form.getByRole("button", { name: "Clear" });
  await expect(voting).toHaveText("Pick a date");

  // Picking a date suggests both deadlines.
  await form.getByLabel("Meeting date & time").click();
  await form.getByRole("button", { name: /next month/i }).click();
  await form.getByRole("button", { name: / 15th,/ }).click();
  await expect(nominations).not.toHaveText("Pick a date");
  await expect(voting).not.toHaveText("Pick a date");
  await expect(create).toBeEnabled();

  await clear.first().click();
  await expect(message).toBeVisible();
  await expect(create).toBeDisabled();

  // Neither is fine too.
  await clear.click();
  await expect(message).toBeHidden();
  await expect(create).toBeEnabled();
});

test("moving a meeting moves its deadlines, until one is edited", async ({
  page,
}) => {
  await logIn(page, users.dave);
  await page.goto(`/meetings/${meetings.otherClub}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();

  const form = page.getByRole("dialog");
  const date = form.getByLabel("Meeting date & time");
  const voting = form.getByLabel(/^Voting deadline/);
  const stored = await voting.innerText();
  const pick = async (day: RegExp) => {
    await date.click();
    await form.getByRole("button", { name: /next month/i }).click();
    await form.getByRole("button", { name: day }).click();
  };

  await pick(/ 15th,/);
  await expect(voting).not.toHaveText(stored);

  await form.getByRole("button", { name: "Clear" }).last().click();
  await pick(/ 15th,/);
  await expect(voting).toHaveText("Pick a date");
});
