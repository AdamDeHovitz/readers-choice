import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Runs the real scripts with stand-ins for `npm` and `gh` first on the PATH.
let bin: string;

beforeEach(() => {
  bin = mkdtempSync(path.join(tmpdir(), "checks-"));
});

afterEach(() => {
  rmSync(bin, { recursive: true, force: true });
});

function stub(name: string, body: string) {
  const file = path.join(bin, name);
  writeFileSync(file, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(file, 0o755);
}

function run(script: string, args: string[], env: Record<string, string> = {}) {
  const result = spawnSync(path.join(__dirname, script), args, {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TMPDIR: bin,
      ...env,
    },
  });
  return { status: result.status, out: result.stdout, err: result.stderr };
}

describe("check.sh", () => {
  it("prints one line per passing check and none of their output", () => {
    stub("npm", 'echo "noise from $*"');
    expect(run("check.sh", [])).toEqual({
      status: 0,
      out: "ok    lint\nok    format:check\nok    typecheck\nok    knip\nok    test:run\n",
      err: "",
    });
  });

  it("shows the end of a failing check's log, and still runs the rest", () => {
    stub(
      "npm",
      '[[ "$*" == *typecheck ]] && { echo early; echo "bad type"; exit 1; }; true'
    );
    const { status, out } = run("check.sh", [], { CHECK_LINES: "1" });
    expect(status).toBe(1);
    expect(out).toContain("FAIL  typecheck");
    expect(out).toContain("      bad type\n");
    expect(out).not.toContain("early");
    expect(out).toContain("ok    test:run");
  });

  it("stops what the checks started when it is stopped", async () => {
    // Each fake check starts a child that would leave a file behind. `&&`, as
    // the signal can end `sleep` a moment before the shell that runs `touch`.
    stub("npm", `(sleep 1 && touch "${bin}/orphan") & touch "${bin}/up"; wait`);
    const child = spawn(path.join(__dirname, "check.sh"), ["lint"], {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: bin },
    });
    const exited = new Promise((resolve) => child.on("exit", resolve));
    await vi.waitUntil(() => existsSync(path.join(bin, "up")));
    child.kill("SIGTERM");
    expect(await exited).toBe(130);
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(existsSync(path.join(bin, "orphan"))).toBe(false);
  });

  it("refuses a check it doesn't know", () => {
    expect(run("check.sh", ["lnt"]).status).toBe(2);
  });
});

describe("pr-checks.sh", () => {
  /** `gh pr checks` answers with each list in turn, then repeats the last. */
  function stubGh(lists: string[], mergeable = "MERGEABLE") {
    lists.forEach((list, i) =>
      writeFileSync(path.join(bin, `checks-${i}`), list)
    );
    stub(
      "gh",
      `case "$1 $2" in
        "pr checks")
          n=$(cat "${bin}/n" 2>/dev/null || echo 0)
          echo $((n + 1 < ${lists.length} ? n + 1 : n)) > "${bin}/n"
          cat "${bin}/checks-$n" ;;
        "pr view") [[ "$*" == *isDraft* ]] && echo "draft=false" || echo ${mergeable} ;;
        "run view")
          printf 'Test\\tRun\\t2026-12-23T17:16:23.10Z ^[[31mAssertion\\033[31mError^[[39m\\n'
          printf 'Test\\tRun\\t-   "removed",\\n' ;;
      esac`
    );
  }
  const fast = { PR_CHECKS_INTERVAL: "0", PR_CHECKS_SETTLE: "0" };
  const job = "https://github.com/o/r/actions/runs/1/job/2";

  const verified = `pass\tVerification file\t${job}\n`;

  it("waits for both workflows to be listed and finished", () => {
    stubGh([
      "pass\tVercel\thttps://vercel.com\n",
      `${verified}pending\tTest\t${job}\n`,
      `pass\tVercel\thttps://vercel.com\npass\tTest\t${job}\n`,
      `${verified}pass\tTest\t${job}\n`,
    ]);
    expect(run("pr-checks.sh", ["7"], fast)).toEqual({
      status: 0,
      out: "PR 7: all 2 checks passed or were skipped\ndraft=false\n",
      err: "",
    });
  });

  it("prints a failed check with its log, without colors or timestamps", () => {
    stubGh([`${verified}pass\tLint\t${job}\nfail\tTest\t${job}\n`]);
    const { status, out } = run("pr-checks.sh", ["7"], fast);
    expect(status).toBe(1);
    expect(out).toBe(
      `fail  Test  ${job}\n      AssertionError\n      -   "removed",\ndraft=false\n`
    );
  });

  it("stops at once for a PR with conflicts or one it can't read", () => {
    stubGh([""], "CONFLICTING");
    const conflicts = run("pr-checks.sh", ["7"], fast);
    expect(conflicts.status).toBe(1);
    expect(conflicts.err).toContain("merge conflicts");

    stub("gh", "echo 'no such PR' >&2; exit 1");
    expect(run("pr-checks.sh", ["7"], fast)).toEqual({
      status: 2,
      out: "",
      err: "no such PR\n",
    });
  });

  it("gives up at the timeout", () => {
    stubGh([`pending\tTest\t${job}\n`]);
    const { status, err } = run("pr-checks.sh", ["7"], {
      ...fast,
      PR_CHECKS_TIMEOUT: "0",
    });
    expect(status).toBe(2);
    expect(err).toContain("pending\tTest");
  });
});
