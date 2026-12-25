import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test as setup } from "@playwright/test";
import { logInWithForm, sessionFile, users } from "./seed";

// Every run signs in four times, and the app allows 20 per address in 15
// minutes, so running one spec again and again would soon be refused.
setup.beforeAll(() => {
  execFileSync(
    path.join(__dirname, "../../../scripts/db-sql.sh"),
    ["-c", "delete from rate_limits"],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
});

// Specs reuse these sessions (logIn in seed.ts). This is also the test that
// the login form works.
for (const email of Object.values(users)) {
  setup(`sign in as ${email}`, async ({ page }) => {
    await logInWithForm(page, email);
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
    await page.context().storageState({ path: sessionFile(email) });
  });
}
