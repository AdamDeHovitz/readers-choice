import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import {
  readCatalog,
  searchCatalog,
  toRankable,
  type BookCatalog,
} from "@readers-choice/core/book-catalog";
import type { CatalogBook } from "@readers-choice/core/book-catalog-file";
import {
  coverUrl,
  type BookCandidate,
} from "@readers-choice/core/open-library";

/** Deployed with the site by outputFileTracingIncludes in next.config.ts. */
const FILE = path.join(process.cwd(), "server/book-catalog.tsv.gz");

async function load(): Promise<BookCatalog> {
  const file = await promisify(gunzip)(await readFile(FILE));
  return readCatalog(file.toString("utf8"));
}

/** Read by the first search a server gets, then kept in memory. */
let catalog: Promise<BookCatalog> | null = null;

/**
 * Popular books matching a search, in milliseconds. None if the catalog can't
 * be read: Open Library still has every book.
 */
export async function findInCatalog(query: string): Promise<BookCandidate[]> {
  if (!query) return [];
  try {
    catalog ??= load();
    return searchCatalog(await catalog, query).map(toCandidate);
  } catch (error) {
    console.error("Couldn't search the book catalog:", error);
    return [];
  }
}

const toCandidate = (book: CatalogBook): BookCandidate => ({
  ...toRankable(book),
  id: book.workId,
  author: book.authors.join(", ") || "Unknown Author",
  coverUrl: book.coverId ? coverUrl(book.coverId) : undefined,
  publishedYear: book.publishedYear ?? undefined,
  externalSource: "open_library",
});
