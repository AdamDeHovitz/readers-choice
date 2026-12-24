import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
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

function settings(checkout: string, env: Record<string, string> = {}) {
  const out = execFileSync(path.join(root, checkout, "scripts/stack-env.sh"), {
    encoding: "utf8",
    env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv,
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

it("gives each worktree its own stack, and reuses a removed one's slot", () => {
  git("worktree", "add", "-q", "../a");
  git("worktree", "add", "-q", "../b");
  expect(settings("a")).toEqual({
    PORT: "3001",
    SUPABASE_PROJECT_ID: "readers-choice-wt-a",
    SUPABASE_DB_SHADOW_PORT: "44010",
    SUPABASE_API_PORT: "44011",
    SUPABASE_DB_PORT: "44012",
    SUPABASE_STUDIO_PORT: "44013",
  });
  expect(settings("b").PORT).toBe("3002");
  expect(settings("a").PORT).toBe("3001");

  git("worktree", "remove", "../a");
  git("worktree", "add", "-q", "../c");
  expect(settings("c").PORT).toBe("3001");
});

it("lets PORT override the default", () => {
  expect(settings("repo", { PORT: "3100" }).PORT).toBe("3100");
});
