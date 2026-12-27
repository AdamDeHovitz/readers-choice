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

// Runs the real script in a scratch clone, with a stand-in for `npx eas-cli`
// that logs each call and the API address it would bake into an update.
let root: string;
let repo: string;

const env = (extra: Record<string, string> = {}) => ({
  ...process.env,
  PATH: `${path.join(root, "bin")}:${process.env.PATH}`,
  LOG: path.join(root, "log"),
  BUILDS: "[]",
  ...extra,
});

function git(...args: string[]) {
  const { status, stderr } = spawnSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.test", ...args],
    { cwd: repo, encoding: "utf8" }
  );
  if (status !== 0) throw new Error(stderr);
}

function run(args: string[], extra?: Record<string, string>) {
  const { status, stdout, stderr } = spawnSync(
    path.join(repo, "scripts/mobile-update.sh"),
    args,
    { encoding: "utf8", env: env(extra) }
  );
  const published = readFileSync(path.join(root, "log"), "utf8")
    .split("\n")
    .filter((line) => line.includes("eas-cli update"));
  return { status, out: stdout + stderr, published };
}

const matching = {
  BUILDS: '[{"appVersion":"1.0.1","appBuildVersion":"3"}]',
};

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "mobile-update-"));
  repo = path.join(root, "repo");
  mkdirSync(path.join(root, "bin"));
  mkdirSync(path.join(repo, "scripts"), { recursive: true });
  mkdirSync(path.join(repo, "apps/mobile"), { recursive: true });
  writeFileSync(path.join(root, "log"), "");
  const npx = path.join(root, "bin/npx");
  writeFileSync(
    npx,
    `#!/usr/bin/env bash
echo "$EXPO_PUBLIC_API_URL $*" >>"$LOG"
case "$*" in
  *env:exec*) echo '{"runtimeVersion":"abc123"}' ;;
  *build:list*"--runtime-version abc123"*) echo "$BUILDS" ;;
esac
`
  );
  chmodSync(npx, 0o755);
  const npm = path.join(root, "bin/npm");
  writeFileSync(npm, '#!/usr/bin/env bash\necho "npm $*" >>"$LOG"\n');
  chmodSync(npm, 0o755);
  copyFileSync(
    path.join(__dirname, "mobile-update.sh"),
    path.join(repo, "scripts/mobile-update.sh")
  );
  copyFileSync(
    path.join(__dirname, "../apps/mobile/eas.json"),
    path.join(repo, "apps/mobile/eas.json")
  );
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("commit", "-qm", "init");
  git("clone", "-q", "--bare", ".", path.join(root, "origin"));
  git("remote", "add", "origin", path.join(root, "origin"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it("says which builds an update would reach", () => {
  const { status, out, published } = run(["check"], matching);
  expect(out).toContain("Can go out as an update");
  expect(out).toContain("1.0.1 (3)");
  expect(status).toBe(0);
  expect(published).toEqual([]);
});

it("refuses to publish when no build has the same native code", () => {
  const { status, out, published } = run(["publish", "Fix"]);
  expect(status).toBe(1);
  expect(out).toContain("Needs a build");
  expect(published).toEqual([]);
});

it("publishes with the production API address, whatever the shell has", () => {
  const { status, published } = run(["publish", "Fix the date"], {
    ...matching,
    EXPO_PUBLIC_API_URL: "http://localhost:3000",
  });
  expect(status).toBe(0);
  expect(published).toEqual([
    "https://readers-choice.dehovitz.com --yes eas-cli update --channel production --environment production --platform ios --input-dir dist/update --message Fix the date --non-interactive",
  ]);
});

it("installs main's packages before comparing native code", () => {
  run(["publish", "Fix"], matching);
  const log = readFileSync(path.join(root, "log"), "utf8");
  expect(log.indexOf("npm ci")).toBeGreaterThanOrEqual(0);
  expect(log.indexOf("npm ci")).toBeLessThan(log.indexOf("env:exec"));
});

it("refuses to publish uncommitted changes", () => {
  writeFileSync(path.join(repo, "new.ts"), "");
  const { status, out, published } = run(["publish", "Fix"], matching);
  expect(status).toBe(1);
  expect(out).toContain("local changes");
  expect(published).toEqual([]);
});

it("refuses to publish commits that aren't on main", () => {
  git("commit", "-q", "--allow-empty", "-m", "unmerged");
  const { status, out, published } = run(["publish", "Fix"], matching);
  expect(status).toBe(1);
  expect(out).toContain("what's on main");
  expect(published).toEqual([]);
});

it("needs a message to publish", () => {
  const { status, out } = run(["publish"], matching);
  expect(status).toBe(1);
  expect(out).toContain("Usage");
});
