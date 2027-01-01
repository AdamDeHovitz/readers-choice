/**
 * Downloads the Open Library dumps that scripts/build-book-catalog.ts reads:
 *
 *   node scripts/download-book-dumps.ts <folder>
 *
 * They're 18 GB. archive.org gives some connections 0.5 MB/s and others 40, so
 * this opens several, and replaces slow ones. Run it again to resume: it keeps
 * the files that are complete.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, renameSync } from "node:fs";
import { open, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const DUMPS = ["reading-log", "authors", "works", "editions"];
const CONNECTIONS = 6;
const PIECE = 64 * 2 ** 20;
/** A connection slower than this, in bytes a second, is replaced. */
const SLOW = 2 * 2 ** 20;
const CHECK_SPEED_EVERY = 30_000;
/** Failures in a row, with no data in between, before giving up on a piece. */
const MAX_FAILURES = 8;

interface Dump {
  name: string;
  url: string;
  size: number;
  md5: string | undefined;
}

async function getOk(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

/** The newest dump, all four files from the same month. */
async function latestDumps(): Promise<Dump[]> {
  const latest = await fetch(
    "https://openlibrary.org/data/ol_dump_editions_latest.txt.gz",
    { method: "HEAD", redirect: "manual" }
  );
  const location = latest.headers.get("location") ?? "";
  const item = /\/(ol_dump_\d{4}-\d\d-\d\d)\//.exec(location)?.[1];
  if (!item) throw new Error(`No dump in the redirect to "${location}"`);

  const list = await getOk(`https://archive.org/metadata/${item}/files`);
  const { result } = (await list.json()) as {
    result: { name: string; size?: string; md5?: string }[];
  };
  const date = item.replace("ol_dump_", "");
  return DUMPS.map((dump) => {
    const name = `ol_dump_${dump}_${date}.txt.gz`;
    const file = result.find((each) => each.name === name);
    if (!file?.size) throw new Error(`${item} has no ${name} yet`);
    return {
      name,
      url: `https://archive.org/download/${item}/${name}`,
      size: Number(file.size),
      md5: file.md5,
    };
  });
}

/** Writes bytes `from` up to `end`, as far as one connection gets. */
async function readInto(
  file: FileHandle,
  url: string,
  from: number,
  end: number,
  onBytes: (count: number) => void
) {
  const connection = new AbortController();
  let recent = 0;
  const watch = setInterval(() => {
    if (recent < (SLOW * CHECK_SPEED_EVERY) / 1000) {
      connection.abort(new Error("slow"));
    }
    recent = 0;
  }, CHECK_SPEED_EVERY);
  try {
    const response = await getOk(url, {
      headers: { Range: `bytes=${from}-${end - 1}` },
      signal: connection.signal,
    });
    if (response.status !== 206 || !response.body) {
      throw new Error(`Asked for a part, got ${response.status}`);
    }
    let at = from;
    const body = response.body.getReader();
    for (;;) {
      const { done, value: chunk } = await body.read();
      if (done) break;
      await file.write(chunk, 0, chunk.length, at);
      at += chunk.length;
      recent += chunk.length;
      onBytes(chunk.length);
    }
  } finally {
    clearInterval(watch);
  }
}

async function downloadPiece(
  file: FileHandle,
  url: string,
  start: number,
  end: number,
  onBytes: (count: number) => void
) {
  let at = start;
  let failures = 0;
  while (at < end) {
    const before = at;
    let reason: unknown = "the connection closed early";
    try {
      await readInto(file, url, at, end, (count) => {
        at += count;
        onBytes(count);
      });
    } catch (error) {
      reason = error;
    }
    if (at > before) {
      failures = 0;
    } else if (++failures === MAX_FAILURES) {
      throw new Error(`No data from ${url}`, { cause: reason });
    } else {
      await sleep(2 ** failures * 1000);
    }
  }
}

async function md5Of(file: string) {
  const hash = createHash("md5");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

async function download({ name, url, size, md5 }: Dump, folder: string) {
  const done = path.join(folder, name);
  if (existsSync(done)) return console.log(`${name}: already here`);
  const partial = `${done}.partial`;
  const file = await open(partial, "w");
  const started = Date.now();
  let received = 0;
  const speed = () =>
    `${(received / 1e6 / ((Date.now() - started) / 1000)).toFixed(1)} MB/s`;
  const report = setInterval(() => {
    const percent = Math.floor((received / size) * 100);
    console.log(`${name}: ${percent}%, ${speed()}`);
  }, 60_000);
  try {
    let next = 0;
    const work = async () => {
      while (next < size) {
        const start = next;
        next += PIECE;
        const end = Math.min(start + PIECE, size);
        await downloadPiece(file, url, start, end, (n) => (received += n));
      }
    };
    await Promise.all(Array.from({ length: CONNECTIONS }, work));
  } finally {
    clearInterval(report);
    await file.close();
  }
  // archive.org doesn't always list a checksum.
  if (md5 && (await md5Of(partial)) !== md5) {
    throw new Error(`${name} doesn't match its checksum`);
  }
  renameSync(partial, done);
  const checked = md5 ? "checksum matches" : "no checksum to compare";
  console.log(`${name}: ${(size / 1e6).toFixed(0)} MB, ${speed()}, ${checked}`);
}

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error("Usage: node scripts/download-book-dumps.ts <folder>");
  process.exit(2);
}
mkdirSync(folder, { recursive: true });
for (const dump of await latestDumps()) await download(dump, folder);
// Leaves no connection waiting to be reused.
process.exit(0);
