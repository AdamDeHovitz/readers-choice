/**
 * Builds the book catalog (packages/core/book-catalog.ts) from Open Library's
 * monthly data dumps: https://openlibrary.org/developers/dumps
 *
 *   node scripts/build-book-catalog.ts <folder> [least reading lists, 10]
 *
 * The folder holds the reading-log, works, authors and editions dumps, as
 * downloaded. Together they're 18 GB, and archive.org is slow. Use the dumps:
 * Open Library asks apps not to copy data in bulk through its API.
 */
import { createReadStream, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { constants, createGunzip, gzipSync } from "node:zlib";
import {
  formatCatalogLine,
  type CatalogBook,
} from "@readers-choice/core/book-catalog-file";
import { normalize } from "@readers-choice/core/book-ranking";

const OUTPUT = path.join(
  import.meta.dirname,
  "../apps/web/server/book-catalog.tsv.gz"
);
const MAX_AUTHORS = 3;
const MAX_OTHER_TITLES = 3;

interface Work extends CatalogBook {
  readers: number;
  authorKeys: string[];
  /** Titles of its English editions, by normalized title. */
  titles: Map<string, { title: string; count: number }>;
}

interface Ref {
  key?: string;
}
interface WorkRecord {
  title?: string;
  subtitle?: string;
  covers?: number[];
  authors?: { author?: Ref | string }[];
}
interface EditionRecord {
  title?: string;
  publish_date?: string;
  languages?: Ref[];
}

/** Calls `visit` with every line of a dump. */
async function eachLine(
  folder: string,
  dump: string,
  visit: (line: string) => void
) {
  const file = readdirSync(folder).find(
    (name) => name.startsWith(`ol_dump_${dump}_`) && name.endsWith(".gz")
  );
  if (!file) throw new Error(`No ${dump} dump in ${folder}`);
  console.log(`Reading ${file}`);
  const text = createReadStream(path.join(folder, file), {
    highWaterMark: 2 ** 20,
  })
    .pipe(createGunzip({ chunkSize: 2 ** 20 }))
    .setEncoding("utf8");
  let rest = "";
  for await (const chunk of text as AsyncIterable<string>) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop() ?? "";
    lines.forEach(visit);
  }
  if (rest) visit(rest);
}

/** A dump's line: type, key, revision, time, then the record as JSON. */
const keyOf = (line: string) => line.split("\t", 2)[1];
const recordOf = (line: string): unknown =>
  JSON.parse(line.slice(line.indexOf("{")));

/**
 * A copy of part of a line, to keep. V8 makes parts of strings point into the
 * whole, so each one kept would keep the megabyte it was read in.
 */
const copy = (text: string) => Buffer.from(text).toString();

async function readersByWork(folder: string, least: number) {
  const readers = new Map<string, number>();
  await eachLine(folder, "reading-log", (line) => {
    const key = line.slice(0, line.indexOf("\t"));
    const count = readers.get(key);
    readers.set(count ? key : copy(key), (count ?? 0) + 1);
  });
  return new Map([...readers].filter(([, count]) => count >= least));
}

async function readWorks(folder: string, readers: Map<string, number>) {
  const works = new Map<string, Work>();
  await eachLine(folder, "works", (line) => {
    const count = readers.get(keyOf(line));
    if (!count) return;
    const key = copy(keyOf(line));
    const { title, subtitle, covers, authors } = recordOf(line) as WorkRecord;
    if (!title) return;
    works.set(key, {
      workId: key.replace("/works/", ""),
      title,
      subtitle: subtitle ?? null,
      authors: [],
      coverId: covers?.find((id) => id > 0) ?? null,
      publishedYear: null,
      editionCount: 0,
      otherTitles: [],
      readers: count,
      authorKeys: (authors ?? [])
        .flatMap(({ author }) =>
          typeof author === "string" ? author : (author?.key ?? [])
        )
        .slice(0, MAX_AUTHORS),
      titles: new Map(),
    });
  });
  return works;
}

async function addAuthors(folder: string, works: Map<string, Work>) {
  const wanted = new Set([...works.values()].flatMap((w) => w.authorKeys));
  const names = new Map<string, string>();
  await eachLine(folder, "authors", (line) => {
    const key = keyOf(line);
    if (!wanted.has(key)) return;
    const { name } = recordOf(line) as { name?: string };
    if (name) names.set(copy(key), name);
  });
  for (const work of works.values()) {
    // Some works list an author twice.
    const authors = work.authorKeys.flatMap((key) => names.get(key) ?? []);
    work.authors = [...new Set(authors)];
  }
}

const EDITION_OF = /"works": ?\[\{"key": ?"(\/works\/OL\d+W)"/;
const YEAR = /\b(1[4-9]|20)\d\d\b/;

async function addEditions(folder: string, works: Map<string, Work>) {
  const thisYear = new Date().getFullYear();
  await eachLine(folder, "editions", (line) => {
    const work = works.get(EDITION_OF.exec(line)?.[1] ?? "");
    if (!work) return;
    const edition = recordOf(line) as EditionRecord;
    work.editionCount++;
    const year = Number(YEAR.exec(edition.publish_date ?? "")?.[0]);
    if (year && year <= thisYear + 1) {
      work.publishedYear = Math.min(year, work.publishedYear ?? year);
    }
    const { title, languages } = edition;
    if (!title || !languages?.some(({ key }) => key === "/languages/eng")) {
      return;
    }
    const normalized = normalize(title);
    const same = work.titles.get(normalized);
    if (same) same.count++;
    else work.titles.set(normalized, { title, count: 1 });
  });
}

/**
 * English titles readers may know a work by, commonest first. One used once is
 * often a mistake or a boxed set, unless it's all there is.
 */
function otherTitles({ title, titles }: Work): string[] {
  const own = normalize(title);
  return [...titles]
    .sort(([, a], [, b]) => b.count - a.count)
    .filter(([key, { count }], i) => key && key !== own && (count > 1 || !i))
    .slice(0, MAX_OTHER_TITLES)
    .map(([, other]) => other.title);
}

const [folder, least = "10"] = process.argv.slice(2);
if (!folder) {
  console.error("Usage: node scripts/build-book-catalog.ts <folder> [least]");
  process.exit(2);
}
const readers = await readersByWork(folder, Number(least));
console.log(`${readers.size} works on ${least} or more reading lists`);
const works = await readWorks(folder, readers);
await addAuthors(folder, works);
await addEditions(folder, works);

const lines = [...works.values()]
  .sort((a, b) => b.readers - a.readers)
  .map((work) =>
    formatCatalogLine({ ...work, otherTitles: otherTitles(work) })
  );
const file = gzipSync(lines.join("\n") + "\n", {
  level: constants.Z_BEST_COMPRESSION,
});
writeFileSync(OUTPUT, file);
console.log(`${lines.length} books, ${(file.length / 1e6).toFixed(1)} MB`);
