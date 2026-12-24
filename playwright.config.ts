import { execFileSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

// Browser tests against the local stack (npm run dev:local), never production.
// Specs only read seed data (apart from rows no spec reads back, like a
// calendar feed token), so they can run against an already-used database;
// run `npm run db:reset` for a clean slate. The setup project first builds
// the demo club, as production's daily cron does, and signs in each seed user.
// The port is this checkout's own, as for scripts/dev-local.sh.
const port = /^PORT=(\d+)$/m.exec(
  execFileSync("scripts/stack-env.sh", { cwd: __dirname, encoding: "utf8" })
)?.[1];
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./apps/web/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // CI adds HTML and JSON reporters on the command line (see ci.yml).
  reporter: "list",
  use: {
    baseURL,
    // A final screenshot of every test is cheap evidence; full traces only
    // when something fails.
    screenshot: "on",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "setup",
      testMatch: /\.setup\.ts$/,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    // CI serves a production build it made while Supabase started: faster
    // than next dev compiling each page on first visit.
    command: process.env.E2E_PREBUILT
      ? "scripts/dev-local.sh --prebuilt"
      : "npm run dev:local",
    url: `${baseURL}/login`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
