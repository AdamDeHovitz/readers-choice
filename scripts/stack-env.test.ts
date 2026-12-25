import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

// Runs the real script in a scratch repo with real worktrees.
let root: string;

const git = (...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.test", ...args],
    { cwd: path.join(root, "repo"), stdio: "pipe" }
  );

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "stack-env-"));
  mkdirSync(path.join(root, "repo/scripts"), { recursive: true });
  copyFileSync(
    path.join(__dirname, "stack-env.sh"),
    path.join(root, "repo/scripts/stack-env.sh")
  );
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "init");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Without this checkout's own PORT or SUPABASE_* settings. */
const cleanEnv = (env: Record<string, string> = {}) =>
  ({ PATH: process.env.PATH, ...env }) as unknown as NodeJS.ProcessEnv;

function settings(checkout: string, env: Record<string, string> = {}) {
  const out = execFileSync(path.join(root, checkout, "scripts/stack-env.sh"), {
    encoding: "utf8",
    env: cleanEnv(env),
  });
  return Object.fromEntries(
    out
      .trim()
      .split("\n")
      .map((line) => line.split("="))
  );
}

it("leaves the main checkout on the standard stack and port", () => {
  expect(settings("repo")).toEqual({
    PORT: "3000",
    SUPABASE_PROJECT_ID: "readers-choice",
    SUPABASE_DB_PORT: "54322",
  });
});

it("gives each worktree its own stack, and keeps it", () => {
  // Project ids over 40 characters are cut, so a long name must not matter.
  const long = "a-worktree-with-quite-a-long-name";
  git("worktree", "add", "-q", `../${long}-1`);
  git("worktree", "add", "-q", `../${long}-2`);
  const [one, two] = [settings(`${long}-1`), settings(`${long}-2`)];

  for (const key of Object.keys(one)) expect(one[key]).not.toBe(two[key]);
  expect(one.SUPABASE_PROJECT_ID).toMatch(/^readers-choice-wt-\d+-\d+-\d+$/);
  expect(one.SUPABASE_PROJECT_ID.length).toBeLessThanOrEqual(40);
  expect(settings(`${long}-1`)).toEqual(one);
});

it("skips a slot whose port something still uses", async () => {
  git("worktree", "add", "-q", "../a");
  const { PORT } = settings("a");
  git("worktree", "remove", "--force", "../a");
  const server = createServer().listen(Number(PORT), "127.0.0.1");
  await once(server, "listening");
  try {
    git("worktree", "add", "-q", "../b");
    expect(settings("b").PORT).not.toBe(PORT);
  } finally {
    server.close();
  }
});

it("works sourced from a strict script in the first worktree to use it", () => {
  git("worktree", "add", "-q", "../a");
  const out = execFileSync(
    "bash",
    ["-c", 'set -euo pipefail; source scripts/stack-env.sh; echo "ok $PORT"'],
    { cwd: path.join(root, "a"), encoding: "utf8", env: cleanEnv() }
  );
  expect(out).toMatch(/^ok \d+$/m);
});

it("lets PORT override the default", () => {
  expect(settings("repo", { PORT: "3100" }).PORT).toBe("3100");
});
