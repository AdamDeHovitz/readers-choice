import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

// Runs the real script in a scratch clone, with stand-ins for npx, npm and gh.
let root: string;
let repo: string;

function git(...args: string[]) {
  const { status, stderr } = spawnSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.test", ...args],
    { cwd: repo, encoding: "utf8" }
  );
  if (status !== 0) throw new Error(stderr);
}

function run(command: string, extra: Record<string, string> = {}) {
  const { status, stdout, stderr } = spawnSync(
    path.join(repo, "scripts/mobile-build.sh"),
    [command],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${path.join(root, "bin")}:${process.env.PATH}`,
        LOG: path.join(root, "log"),
        OPEN_PRS: "",
        ...extra,
      },
    }
  );
  const log = readFileSync(path.join(root, "log"), "utf8");
  return { status, out: stdout + stderr, log };
}

function stub(name: string, body: string) {
  const file = path.join(root, "bin", name);
  writeFileSync(file, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(file, 0o755);
}

// A commit on next-build that main doesn't have.
function queueWork() {
  git("switch", "-qc", "next-build");
  git("commit", "-q", "--allow-empty", "-m", "Update Expo");
  git("push", "-q", "origin", "next-build");
  git("switch", "-q", "main");
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "mobile-build-"));
  repo = path.join(root, "repo");
  mkdirSync(path.join(root, "bin"));
  mkdirSync(path.join(repo, "scripts"), { recursive: true });
  mkdirSync(path.join(repo, "apps/mobile"), { recursive: true });
  writeFileSync(path.join(root, "log"), "");
  writeFileSync(path.join(repo, "apps/mobile/eas.json"), "{}");
  stub("npx", 'echo "npx $*" >>"$LOG"');
  stub("npm", 'echo "npm $*" >>"$LOG"');
  stub("gh", '[[ -z "$GH_FAILS" ]] || exit 1\nprintf "%s" "$OPEN_PRS"');
  copyFileSync(
    path.join(__dirname, "mobile-build.sh"),
    path.join(repo, "scripts/mobile-build.sh")
  );
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("commit", "-qm", "init");
  git("clone", "-q", "--bare", ".", path.join(root, "origin"));
  git("remote", "add", "origin", path.join(root, "origin"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it("builds and uploads main when nothing is queued", () => {
  const { status, log } = run("build");
  expect(status).toBe(0);
  expect(log.trim().split("\n")).toEqual([
    "npm ci --no-audit --no-fund",
    "npx --yes eas-cli build --platform ios --profile production",
    "npx --yes eas-cli submit --platform ios --profile production --latest",
  ]);
});

it("refuses to build while next-build holds work main lacks", () => {
  queueWork();
  const { status, out, log } = run("build");
  expect(status).toBe(1);
  expect(out).toContain("Update Expo");
  expect(log).toBe("");
});

it("refuses to build while a PR into next-build is open", () => {
  const { status, out, log } = run("build", { OPEN_PRS: "  #7 New icon" });
  expect(status).toBe(1);
  expect(out).toContain("#7 New icon");
  expect(log).toBe("");
});

it("refuses to build when it can't tell which PRs are open", () => {
  const { status, log } = run("build", { GH_FAILS: "1" });
  expect(status).toBe(1);
  expect(log).toBe("");
});

it("builds again once next-build is merged and deleted", () => {
  queueWork();
  expect(run("build").status).toBe(1);
  git("merge", "-q", "--squash", "next-build");
  git("commit", "-q", "--allow-empty", "-m", "Next build");
  git("push", "-q", "origin", "main", ":next-build");
  const { status, log } = run("build");
  expect(status).toBe(0);
  expect(log).toContain("eas-cli build");
});

it("refuses to build commits that aren't on main", () => {
  git("commit", "-q", "--allow-empty", "-m", "unmerged");
  const { status, out, log } = run("build");
  expect(status).toBe(1);
  expect(out).toContain("what's on main");
  expect(log).toBe("");
});

it("lists the queue", () => {
  expect(run("queue").out).toContain("Nothing is waiting");
  queueWork();
  const { status, out } = run("queue", { OPEN_PRS: "  #7 New icon" });
  expect(status).toBe(0);
  expect(out).toContain("Update Expo");
  expect(out).toContain("#7 New icon");
});
