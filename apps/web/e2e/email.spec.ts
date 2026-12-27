import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/** Where scripts/dev-local.sh has the app put email instead of sending it. */
const OUTBOX = path.join(__dirname, "../../../test-results/outbox.jsonl");

/** The link in the newest email to an address, once it's there. */
async function emailedLink(to: string, page: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const emails = (await readFile(OUTBOX, "utf8"))
      .trim()
      .split("\n")
      .map((line): { to: string; text: string } => JSON.parse(line));
    link = emails
      .filter((email) => email.to === to && email.text.includes(page))
      .at(-1)
      ?.text.match(/http\S+/)?.[0];
    expect(link).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  return link!;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Email & Password" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
}

// One account from start to finish. It adds only itself, a new one each run.
test("sign up, confirm the email, then reset the password", async ({
  page,
  context,
}) => {
  const email = `new-${Date.now()}@example.test`;
  const banner = page.getByRole("region", { name: "Confirm your email" });
  const joinInvite = async () => {
    await page.goto("/join/seedInviteCode00000000");
    await page.getByRole("button", { name: /^Join/ }).click();
  };

  await page.goto("/login");
  await page.getByRole("button", { name: "Email & Password" }).click();
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Nell New");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill("password123");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(banner).toContainText(email);

  await joinInvite();
  await expect(
    page.getByText("Confirm your email address first")
  ).toBeVisible();

  await page.goto(await emailedLink(email, "/verify-email"));
  await page.getByRole("button", { name: "Confirm email" }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "My clubs" })).toBeVisible();
  await expect(banner).toBeHidden();

  await context.clearCookies();
  await page.goto("/login");
  await page.getByRole("button", { name: "Email & Password" }).click();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  // The login page has an Email field too.
  await expect(
    page.getByRole("heading", { name: "Forgot password" })
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("status")).toContainText(email);

  const link = await emailedLink(email, "/reset-password");
  await page.goto(link);
  await page
    .getByRole("textbox", { name: "New password" })
    .fill("different456");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Link expired" })
  ).toBeVisible();

  await signIn(page, email, "password123");
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await signIn(page, email, "different456");
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });

  // Leave nothing behind for the specs that read Browse and member lists.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Delete/ })
    .click();
  await expect(page).not.toHaveURL(/settings/);
});
