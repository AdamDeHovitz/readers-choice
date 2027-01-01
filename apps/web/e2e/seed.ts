import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

/** Mirrors supabase/seed.sql. Every seeded user's password is "password123". */
const SEED_PASSWORD = "password123";

/** CRON_SECRET in scripts/dev-local.sh, for the demo club refresh. */
export const LOCAL_CRON_SECRET = "local-dev-cron-secret";

export const clubs = {
  seed: "22222222-0000-4000-8000-000000000001",
  other: "22222222-0000-4000-8000-000000000002",
} as const;

export const users = {
  alice: "alice@example.test", // Global super admin and Seed Club admin
  bob: "bob@example.test", // Seed Club member
  carol: "carol@example.test", // Seed Club member
  dave: "dave@example.test", // Other Club admin, not in Seed Club
} as const;

export const meetings = {
  finalized: "44444444-0000-4000-8000-000000000001",
  votingClosed: "44444444-0000-4000-8000-000000000002",
  votingOpen: "44444444-0000-4000-8000-000000000003",
  nominating: "44444444-0000-4000-8000-000000000004",
  otherClub: "44444444-0000-4000-8000-000000000005",
} as const;

/** Where sign-in.setup.ts saves a user's session for the specs. */
export const sessionFile = (email: string) =>
  path.join(__dirname, "../../../test-results/sessions", `${email}.json`);

/**
 * Sign in as a seed user with the session the setup project saved. Signing in
 * through the form each time is slow, and the app limits it to 20 per 15
 * minutes. Doesn't open a page.
 */
export async function logIn(page: Page, email: string) {
  const { cookies } = JSON.parse(await readFile(sessionFile(email), "utf8"));
  await page.context().addCookies(cookies);
}

/** Sign in through the login page. */
export async function logInWithForm(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Email & password" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}
