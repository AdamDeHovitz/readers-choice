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
  type Rankable,
} from "./book-ranking";
import { cachedInit } from "./cached-fetch";
import { normalizeApiText } from "./normalize-text";

interface OpenLibrarySearchDoc {
  key: string; // work ID like "/works/OL45804W"
  title: string;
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
  "key,title,author_name,first_publish_year,cover_i,edition_count";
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

/** One /search.json request; returns [] on any failure so search fails soft. */
async function fetchSearch(
  q: string,
  limit: number,
  { fields = SEARCH_FIELDS, timeoutMs = 5000 } = {}
): Promise<OpenLibrarySearchDoc[]> {
  const params = new URLSearchParams({
    q,
    limit: String(limit),
    fields,
  });
  try {
    const response = await fetch(
      `${OPEN_LIBRARY_API}/search.json?${params}`,
      cachedInit({
        signal: AbortSignal.timeout(timeoutMs),
        next: { revalidate: 3600 },
      })
    );
    if (!response.ok) return [];
    const data: { docs?: OpenLibrarySearchDoc[] } = await response.json();
    return data.docs ?? [];
  } catch {
    return [];
  }
}

/**
 * An Open Library query for works with these words in their title.
 * The reader may still be typing the last one, so it matches any word it
 * begins: `new york trilo` becomes `title_suggest:("new york" trilo*)`.
 */
function titleSearch(typed: string): string {
  // Curly apostrophes, which iPhones type, match nothing.
  const text = typed.replace(/[‘’]/g, "'").replace(/["\\]/g, " ");
  const last = unfinishedWord(text);
  if (!last) return `title_suggest:"${text}"`;

  const before = text.slice(0, -last.length).trim();
  const phrase = normalize(before) ? `"${before}" ` : "";
  // Lowercase, or a last word of "NOT" would be an operator.
  return `title_suggest:(${phrase}${last.toLowerCase()}*)`;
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
export type BookSearchKind = "titles" | "everything";

/** What one of the two searches finds, unranked, for `rankBooks`. */
export async function findCandidates(
  query: string,
  kind: BookSearchKind
): Promise<BookCandidate[]> {
  const trimmed = query.trim();
  if (!normalize(trimmed)) return [];
  const docs =
    kind === "titles"
      ? // Common words ("new york") can take Open Library over five seconds,
        // when the other search has usually failed and this is all there is.
        await fetchSearch(titleSearch(trimmed), 20, { timeoutMs: 8000 })
      : await fetchSearch(trimmed, 10);
  const candidates = docs.map((doc) => ({
    ...formatOpenLibraryWork(doc, doc.title),
    authors: doc.author_name ?? [],
    editionTitles: [],
    editionCount: doc.edition_count ?? 0,
  }));
  return kind === "titles" ? candidates : addEditions(trimmed, candidates);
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
  typed: string,
  candidates: BookCandidate[]
): Promise<BookCandidate[]> {
  if (!candidates[0] || !isTitledOtherwise(typed, candidates[0])) {
    return candidates;
  }
  const keys = candidates
    .slice(0, MAX_EDITION_LOOKUPS)
    .filter((book) => isTitledOtherwise(typed, book))
    .map((book) => `"/works/${book.externalId}"`);

  const docs = await fetchSearch(
    `(${typed}) AND key:(${keys.join(" OR ")})`,
    keys.length,
    { fields: EDITION_FIELDS }
  );
  const titles = new Map(
    docs.map(({ key, editions }) => [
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
 * once both searches have answered.
 */
export async function searchBooks(query: string): Promise<BookSearchResult[]> {
  const [titles, everything] = await Promise.all([
    findCandidates(query, "titles"),
    findCandidates(query, "everything"),
  ]);
  return rankBooks(query, { titles, everything })
    .slice(0, MAX_RESULTS)
    .map(
      ({ authors: _a, editionTitles: _t, editionCount: _c, ...book }) => book
    );
}

/** The titles of a work's editions, or null if they can't be fetched. */
async function fetchEditionTitles(workId: string): Promise<string[] | null> {
  try {
    const response = await fetch(
      `${OPEN_LIBRARY_API}/works/${workId}/editions.json?limit=1000`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!response.ok) return null;
    const data: { entries?: { title?: string }[] } = await response.json();
    return (data.entries ?? []).flatMap(({ title }) => title ?? []);
  } catch {
    return null;
  }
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
  const [doc] = await fetchSearch(`key:"/works/${workId}"`, 1, {
    fields: WORK_FIELDS,
  });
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
 * Get detailed work information including description
 */
async function getWorkDetails(workId: string): Promise<OpenLibraryWork | null> {
  try {
    const response = await fetch(
      `${OPEN_LIBRARY_API}/works/${encodeURIComponent(workId)}.json`
    );

    if (!response.ok) {
      return null;
    }

    const data: OpenLibraryWork = await response.json();
    return data;
  } catch (error) {
    console.error(`Error fetching work details for ${workId}:`, error);
    return null;
  }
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
  const work = await getWorkDetails(workId);
  return work ? extractDescription(work) : undefined;
}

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
    coverUrl: doc.cover_i
      ? `${OPEN_LIBRARY_COVERS}/${doc.cover_i}-M.jpg`
      : undefined,
    publishedYear: doc.first_publish_year,
    pageCount: doc.number_of_pages_median,
    isbn: doc.isbn?.[0],
    externalId: workId,
    externalSource: "open_library",
  };
}
