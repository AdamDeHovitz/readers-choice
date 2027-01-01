/**
 * Compares a rebuilt book catalog with the one it replaces, in Markdown, and
 * fails if the difference looks like a broken dump rather than a few months of
 * new books:
 *
 *   node scripts/compare-book-catalogs.ts <old.tsv.gz> <new.tsv.gz>
 *
 * apps/web/server/book-catalog-titles.test.ts checks that searches still work.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  parseCatalogLine,
  type CatalogBook,
} from "@readers-choice/core/book-catalog-file";

/** Most the number of books may change, as a share. */
const MAX_CHANGE = 0.1;
/** Most of the best-read books that may disappear, as a share. */
const MAX_LOST = 0.02;
const BEST_READ = 10_000;
/** Most that the share of books with an author, cover or year may fall. */
const MAX_FALL = 0.02;
const EXAMPLES = 10;

const read = (file: string) =>
  gunzipSync(readFileSync(file))
    .toString("utf8")
    .split("\n")
    .filter(Boolean)
    .map(parseCatalogLine);

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
const count = (n: number) => n.toLocaleString("en-US");
const nameOf = ({ title, authors }: CatalogBook) =>
  `${title} / ${authors.join(", ") || "no author"}`;

const [oldFile, newFile] = process.argv.slice(2);
if (!oldFile || !newFile) {
  console.error("Usage: node scripts/compare-book-catalogs.ts <old> <new>");
  process.exit(2);
}
const before = read(oldFile);
const after = read(newFile);
const idsBefore = new Set(before.map(({ workId }) => workId));
const idsAfter = new Set(after.map(({ workId }) => workId));
const added = after.filter(({ workId }) => !idsBefore.has(workId));
const removed = before.filter(({ workId }) => !idsAfter.has(workId));

const problems: string[] = [];

const change = after.length / before.length - 1;
if (Math.abs(change) > MAX_CHANGE) {
  problems.push(`The number of books changed by ${percent(change)}.`);
}

const best = before.slice(0, BEST_READ);
const lost = best.filter(({ workId }) => !idsAfter.has(workId));
if (lost.length > best.length * MAX_LOST) {
  problems.push(
    `${count(lost.length)} of the ${count(best.length)} best-read books are gone.`
  );
}

const FIELDS: [string, (book: CatalogBook) => boolean][] = [
  ["an author", ({ authors }) => authors.length > 0],
  ["a cover", ({ coverId }) => coverId !== null],
  ["a year", ({ publishedYear }) => publishedYear !== null],
  ["another title", ({ otherTitles }) => otherTitles.length > 0],
];
const fields = FIELDS.map(([name, has]) => {
  const was = before.filter(has).length / before.length;
  const is = after.filter(has).length / after.length;
  if (!(was - is <= MAX_FALL)) {
    problems.push(
      `Books with ${name} fell from ${percent(was)} to ${percent(is)}.`
    );
  }
  return `| With ${name} | ${percent(was)} | ${percent(is)} |`;
});

const examples = (title: string, books: CatalogBook[]) =>
  books.length === 0
    ? []
    : [
        "",
        `${title}, best read first:`,
        "",
        "```",
        ...books.slice(0, EXAMPLES).map(nameOf),
        "```",
      ];

console.log(
  [
    "| | Before | After |",
    "| --- | --- | --- |",
    `| Books | ${count(before.length)} | ${count(after.length)} |`,
    ...fields,
    "",
    `${count(added.length)} books are new and ${count(removed.length)} are gone, ${count(lost.length)} of them from the ${count(best.length)} best read.`,
    ...examples("New", added),
    ...examples("Gone", removed),
  ].join("\n")
);
for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
