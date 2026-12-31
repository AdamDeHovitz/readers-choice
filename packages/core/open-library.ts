/**
 * Open Library API integration
 * Docs: https://openlibrary.org/dev/docs/api
 */

import {
  isTitledOtherwise,
  MAX_RESULTS,
  normalize,
  rankBooks,
  unfinishedWord,
  type BookSearch,
  type Rankable,
} from "./book-ranking";
import { cachedInit } from "./cached-fetch";
import { CONTACT_EMAIL } from "./contact";
import { normalizeApiText } from "./normalize-text";
import { UserError } from "./user-error";

interface OpenLibrarySearchDoc {
  key: string; // work ID like "/works/OL45804W"
  title: string;
  subtitle?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number; // cover image ID
  isbn?: string[];
  number_of_pages_median?: number;
  edition_count?: number;
  /** The edition that best matched the query (e.g. an English translation). */
  editions?: {
    docs: Array<{ title: string }>;
  };
}

interface OpenLibraryWork {
  key: string;
  title: string;
  description?: string | { type: string; value: string };
}

export interface BookSearchResult {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
  publishedYear?: number;
  pageCount?: number;
  isbn?: string;
  externalId: string;
  externalSource: "open_library";
}

/** A search result with what `rankBooks` needs to place it. */
export type BookCandidate = BookSearchResult & Rankable;

const OPEN_LIBRARY_API = "https://openlibrary.org";
const OPEN_LIBRARY_COVERS = "https://covers.openlibrary.org/b/id";
const SEARCH_FIELDS =
  "key,title,subtitle,author_name,first_publish_year,cover_i,edition_count";
/** Adds what we save with a book but don't show in search. */
const WORK_FIELDS = `${SEARCH_FIELDS},isbn,number_of_pages_median`;
/**
 * The edition that best matched. Open Library looks that up per result, which
 * makes a search several times slower, so ask only about works whose own
 * title isn't enough (see addEditions).
 */
const EDITION_FIELDS = "key,editions,editions.title";

/** How many of the top results addEditions may ask about. */
const MAX_EDITION_LOOKUPS = 3;

/** Open Library refuses general searches shorter than this (422). */
const MIN_GENERAL_LENGTH = 3;

/**
 * Who's calling. Open Library asks apps to say, with a way to reach them: it
 * allows 3 requests a second instead of 1, and may block those that don't.
 * https://openlibrary.org/developers/api
 */
const USER_AGENT = `ReadersChoice (${CONTACT_EMAIL})`;

const DAY_SECONDS = 24 * 60 * 60;

/** GET one JSON resource; null, and a line in the logs, on any failure. */
async function request<T>(
  path: string,
  { timeoutMs = 5000, cacheSeconds }: RequestOptions = {}
): Promise<T | null> {
  // Without the query string: what people search for stays out of the logs.
  const failed = (reason: unknown) => {
    console.warn(`Open Library ${path.split("?")[0]} failed:`, reason);
    return null;
  };
  try {
    const response = await fetch(
      `${OPEN_LIBRARY_API}${path}`,
      cachedInit({
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
        ...(cacheSeconds && { next: { revalidate: cacheSeconds } }),
      })
    );
    if (!response.ok) return failed(response.status);
    return (await response.json()) as T;
  } catch (error) {
    return failed(error instanceof Error ? error.name : error);
  }
}

interface RequestOptions {
  timeoutMs?: number;
  /** How long the web server may reuse the answer. Default: not at all. */
  cacheSeconds?: number;
}

/** One /search.json request; null on any failure. */
async function fetchSearch(
  q: string,
  limit: number,
  {
    fields = SEARCH_FIELDS,
    timeoutMs,
  }: { fields?: string; timeoutMs?: number } = {}
): Promise<OpenLibrarySearchDoc[] | null> {
  const params = new URLSearchParams({ q, limit: String(limit), fields });
  const data = await request<{ docs?: OpenLibrarySearchDoc[] }>(
    `/search.json?${params}`,
    { timeoutMs, cacheSeconds: DAY_SECONDS }
  );
  return data && (data.docs ?? []);
}

/**
 * The words to look for in what someone typed. Drops the characters that are
 * query syntax to Open Library, which can make it find nothing ("Trust /
 * Hernan Diaz"), and lowercases, so that "NOT" isn't an operator and the same
 * search typed differently is cached once. Keeps dots: "J.R.R. Tolkien" finds
 * more than "j r r tolkien".
 */
function searchWords(typed: string): string {
  return typed
    .replace(/[‘’]/g, "'") // Curly ones, which iPhones type, match nothing.
    .replace(/\*/g, "") // M*A*S*H
    .replace(/[+!(){}[\]^"“”~?:\\/&|]/g, " ")
    .replace(/(^|\s)-+/g, " ") // Excludes the next word; "catch-22" is fine.
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * An Open Library query for works with these words in their title.
 * The reader may still be typing the last one, so it matches any word it
 * begins: `new york trilo` becomes `title_suggest:("new york" trilo*)`.
 */
function titleSearch(words: string): string {
  const last = unfinishedWord(words);
  if (!last) return `title_suggest:"${words}"`;

  const before = words.slice(0, -last.length).trim();
  const phrase = normalize(before) ? `"${before}" ` : "";
  return `title_suggest:(${phrase}${last}*)`;
}

/**
 * The two ways to look for a book:
 * - `titles` matches title words exactly, except that the last may be
 *   unfinished (see titleSearch). Open Library stems `everything`
 *   ("disappearers" → "disappear"), which buries exact titles under popular
 *   near-matches, and matches only whole words; this finds what it misses.
 * - `everything` uses Open Library's relevance over titles, authors and
 *   edition titles, which finds title + author queries and translated works.
 */
export type OpenLibrarySearch = Exclude<BookSearch, "catalog">;

/**
 * What one of the two searches finds, unranked, for `rankBooks`. Throws a
 * UserError if Open Library doesn't answer: finding nothing would say the book
 * doesn't exist. (The app doesn't retry a UserError by itself, which would
 * only make someone wait through more timeouts.)
 */
export async function findCandidates(
  query: string,
  kind: OpenLibrarySearch
): Promise<BookCandidate[]> {
  const words = searchWords(query);
  if (!normalize(words)) return [];
  if (kind === "everything" && words.length < MIN_GENERAL_LENGTH) return [];
  const docs =
    kind === "titles"
      ? // Common words ("new york") can take Open Library over five seconds,
        // when the other search has usually failed and this is all there is.
        await fetchSearch(titleSearch(words), 20, { timeoutMs: 8000 })
      : await fetchSearch(words, 10);
  if (!docs) {
    throw new UserError("Open Library isn't answering. Try again in a moment.");
  }
  const candidates = docs.map((doc) => ({
    ...formatOpenLibraryWork(doc, doc.title),
    subtitle: doc.subtitle ?? null,
    authors: doc.author_name ?? [],
    editionTitles: [],
    editionCount: doc.edition_count ?? 0,
  }));
  return kind === "titles" ? candidates : addEditions(query, words, candidates);
}

/**
 * Finds the title a reader knows a book by when Open Library lists it under
 * another, usually the original ("L'amica geniale" for "My Brilliant
 * Friend"). Skipped when the first result's own title is what was typed, as
 * for most searches. If it fails, the works keep their own titles.
 *
 * The typed words are part of the request because they pick the edition:
 * by ID alone, "the outsider camus" comes back as "The Stranger".
 */
async function addEditions(
  query: string,
  words: string,
  candidates: BookCandidate[]
): Promise<BookCandidate[]> {
  if (!candidates[0] || !isTitledOtherwise(query, candidates[0])) {
    return candidates;
  }
  const keys = candidates
    .slice(0, MAX_EDITION_LOOKUPS)
    .filter((book) => isTitledOtherwise(query, book))
    .map((book) => `"/works/${book.externalId}"`);

  const docs = await fetchSearch(
    `(${words}) AND key:(${keys.join(" OR ")})`,
    keys.length,
    { fields: EDITION_FIELDS }
  );
  const titles = new Map(
    (docs ?? []).map(({ key, editions }) => [
      key,
      (editions?.docs ?? []).map(({ title }) => title),
    ])
  );
  return candidates.map((book) => ({
    ...book,
    editionTitles: titles.get(`/works/${book.externalId}`) ?? [],
  }));
}

/**
 * Search for books; returns up to five works (one per book, not per edition),
 * once both searches have answered. If one fails, the other's books are the
 * answer; if it has none, throws the UserError from findCandidates. `catalog`
 * is what our own catalog has for the query.
 */
export async function searchBooks(
  query: string,
  catalog: BookCandidate[] = []
): Promise<BookSearchResult[]> {
  const [titles, everything] = await Promise.allSettled([
    findCandidates(query, "titles"),
    findCandidates(query, "everything"),
  ]);
  const books = rankBooks(query, {
    catalog,
    titles: titles.status === "fulfilled" ? titles.value : [],
    everything: everything.status === "fulfilled" ? everything.value : [],
  });
  if (books.length === 0) {
    if (titles.status === "rejected") throw titles.reason;
    if (everything.status === "rejected") throw everything.reason;
  }
  return books
    .slice(0, MAX_RESULTS)
    .map(
      ({
        subtitle: _s,
        authors: _a,
        editionTitles: _t,
        editionCount: _c,
        ...book
      }) => book
    );
}

/** The titles of a work's editions, or null if they can't be fetched. */
async function fetchEditionTitles(workId: string): Promise<string[] | null> {
  const data = await request<{ entries?: { title?: string }[] }>(
    `/works/${workId}/editions.json?limit=1000`
  );
  return data && (data.entries ?? []).flatMap(({ title }) => title ?? []);
}

/**
 * Look up one work by its ID, for callers that can't trust the book details
 * they were given. `title` is the title the reader saw in search, which may
 * be an edition's ("One Hundred Years of Solitude" for "Cien años de
 * soledad"). It's used only to pick among the work's real titles, so a made-up
 * one falls back to the work's own. Null if there's no such work, or Open
 * Library can't be reached.
 */
export async function getWork(
  workId: string,
  title: string
): Promise<BookSearchResult | null> {
  const docs = await fetchSearch(`key:"/works/${workId}"`, 1, {
    fields: WORK_FIELDS,
  });
  const doc = docs?.[0];
  if (doc?.key !== `/works/${workId}`) return null;

  const wanted = normalize(title);
  if (normalize(doc.title) === wanted) {
    return formatOpenLibraryWork(doc, doc.title);
  }
  const editions = await fetchEditionTitles(workId);
  if (!editions) return null;
  const real =
    editions.find((edition) => edition === title) ??
    editions.find((edition) => normalize(edition) === wanted);
  return formatOpenLibraryWork(doc, real ?? doc.title);
}

/**
 * Work descriptions can be a string or an object with a value property
 */
function extractDescription(work: OpenLibraryWork): string | undefined {
  const raw =
    typeof work.description === "string"
      ? work.description
      : work.description?.value;
  return normalizeApiText(raw) || undefined;
}

/**
 * Fetch a work's description directly from Open Library
 */
export async function getWorkDescription(
  workId: string
): Promise<string | undefined> {
  const work = await request<OpenLibraryWork>(
    `/works/${encodeURIComponent(workId)}.json`
  );
  return work ? extractDescription(work) : undefined;
}

export const coverUrl = (coverId: number) =>
  `${OPEN_LIBRARY_COVERS}/${coverId}-M.jpg`;

/** Convert a search result into our internal format. */
function formatOpenLibraryWork(
  doc: OpenLibrarySearchDoc,
  title: string
): BookSearchResult {
  // "/works/OL45804W" -> "OL45804W"
  const workId = doc.key.replace("/works/", "");

  return {
    id: workId,
    // May be an English edition title for translated works.
    title,
    author: doc.author_name?.join(", ") || "Unknown Author",
    coverUrl: doc.cover_i ? coverUrl(doc.cover_i) : undefined,
    publishedYear: doc.first_publish_year,
    pageCount: doc.number_of_pages_median,
    isbn: doc.isbn?.[0],
    externalId: workId,
    externalSource: "open_library",
  };
}
