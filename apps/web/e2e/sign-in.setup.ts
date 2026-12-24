import { expect, test as setup } from "@playwright/test";
import { logInWithForm, sessionFile, users } from "./seed";

// Specs reuse these sessions (logIn in seed.ts). This is also the test that
// the login form works.
for (const email of Object.values(users)) {
  setup(`sign in as ${email}`, async ({ page }) => {
    await logInWithForm(page, email);
    await expect(
      page,
      "Sign-in failed. More than 10 sign-ins for one user in 15 minutes are refused; if that's why: npm run db:sql -- -c 'delete from rate_limits'"
    ).toHaveURL(/\/dashboard$/, { timeout: 20_000 });
    await page.context().storageState({ path: sessionFile(email) });
  });
}
