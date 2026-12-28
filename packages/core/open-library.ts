/**
 * Open Library API integration
 * Docs: https://openlibrary.org/dev/docs/api
 */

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

const OPEN_LIBRARY_API = "https://openlibrary.org";
const OPEN_LIBRARY_COVERS = "https://covers.openlibrary.org/b/id";
const WORK_FIELDS =
  "key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,edition_count";
/**
 * Also asks for the edition that best matched. Open Library looks that up per
 * result, which makes a search several times slower, and it gives up after 10
 * seconds. Ask only where a work's own title isn't enough.
 */
const FIELDS_WITH_EDITION = `${WORK_FIELDS},editions,editions.title`;
const MAX_RESULTS = 5;

/** One /search.json request; returns [] on any failure so search fails soft. */
async function fetchSearch(
  q: string,
  limit: number,
  { fields = WORK_FIELDS, timeoutMs = 5000 } = {}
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

/** Lowercase, strip accents and punctuation, and drop a leading article. */
function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/**
 * A last word long enough to look up by its beginning: three letters or more.
 * Shorter ones match so much that Open Library times out. Not after a digit
 * ("3rd"), and not in scripts written without spaces, where Open Library
 * indexes pieces of a phrase rather than words.
 */
const UNFINISHED_WORD =
  /(?<![\p{L}\p{M}\p{N}'])(?!.*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}])\p{L}[\p{L}\p{M}']+[\p{L}\p{M}]$/u;

/**
 * An Open Library query for works with these words in their title.
 * The reader may still be typing the last one, so it matches any word it
 * begins: `new york trilo` becomes `title_suggest:("new york" trilo*)`.
 * `partial` is that last word, or null if it's only matched whole.
 */
function titleSearch(typed: string): { q: string; partial: string | null } {
  // Curly apostrophes, which iPhones type, match nothing.
  const text = typed.replace(/[‘’]/g, "'").replace(/["\\]/g, " ");
  const last = UNFINISHED_WORD.exec(text);
  if (!last) return { q: `title_suggest:"${text}"`, partial: null };

  const before = text.slice(0, last.index).trim();
  const phrase = normalize(before) ? `"${before}" ` : "";
  // Lowercase, or a last word of "NOT" would be an operator.
  const prefix = last[0].toLowerCase();
  return {
    q: `title_suggest:(${phrase}${prefix}*)`,
    partial: normalize(last[0]).split(" ").at(-1) ?? null,
  };
}

/**
 * How well a title matches: 3 exact, 2 starts with the query, 1 has every
 * word, 0 none. A last word that's `partial` matches any word it begins.
 */
function titleMatch(
  title: string,
  query: string,
  partial: string | null
): number {
  const t = normalize(title);
  if (t === query) return 3;
  const words = query.split(" ");
  const unfinished = words.at(-1) === partial;
  if (t.startsWith(unfinished ? query : `${query} `)) return 2;
  const titleWords = t.split(" ");
  const hasEveryWord = words.every((word, i) =>
    unfinished && i === words.length - 1
      ? titleWords.some((w) => w.startsWith(word))
      : titleWords.includes(word)
  );
  return hasEveryWord ? 1 : 0;
}

/** Whether two words look like forms of one word ("disappearers", "disappearance"). */
function related(a: string, b: string): boolean {
  return (
    a.startsWith(b) ||
    b.startsWith(a) ||
    (a.length >= 5 && a.slice(0, 5) === b.slice(0, 5))
  );
}

/** Whether no query word appears, in any form, in any of the titles. */
function unrelated(titles: string[], query: string): boolean {
  const words = titles.flatMap((t) => normalize(t).split(" "));
  return query.split(" ").every((q) => !words.some((w) => related(q, w)));
}

/**
 * The part of the query that should match this work's title: the normalized
 * query minus words from its author names, so "dune frank herbert" matches
 * "Dune" by Frank Herbert.
 */
function titleQueryFor(doc: OpenLibrarySearchDoc, query: string): string {
  const authorWords = new Set(
    normalize((doc.author_name ?? []).join(" ")).split(" ")
  );
  const kept = query.split(" ").filter((w) => !authorWords.has(w));
  return kept.length > 0 ? kept.join(" ") : query;
}

/**
 * Search for books; returns up to five works (one per book, not per edition).
 *
 * Two queries run in parallel:
 * - `q=` uses Open Library's relevance over titles, authors and edition
 *   titles, which finds title + author queries and translated works.
 * - `title_suggest:` matches title words exactly, except that the last may be
 *   unfinished (see titleSearch). Open Library stems `q=` ("disappearers" →
 *   "disappear"), which buries exact titles under popular near-matches, and
 *   matches only whole words; this query finds what it misses.
 *
 * Results rank by how well the title (or matched edition title) matches,
 * ignoring author words in the query; ties go to the work with more editions.
 * Works with no title match keep Open Library's order, after the matches.
 *
 * One exception: when the general search's top result shares no words with
 * the query, Open Library matched it on a title it doesn't return to us
 * ("1984" for "Nineteen Eighty-Four"), or on its author alone. It ranks as an
 * exact match.
 *
 * Unless the last word turns out to be unfinished: titles have words that
 * begin with it, and no title or author has it whole. The general search then
 * looked for a word nobody meant ("New York Trilo" finds only a Wagner opera),
 * so only its title matches count.
 */
export async function searchBooks(query: string): Promise<BookSearchResult[]> {
  const trimmed = query.trim();
  const normalized = normalize(trimmed);
  if (!normalized) return [];

  const { q, partial } = titleSearch(trimmed);
  const [byTitle, general] = await Promise.all([
    // Common words ("new york") can take Open Library over five seconds, when
    // the general search has usually failed and this is all there is to show.
    fetchSearch(q, 20, { timeoutMs: 8000 }),
    fetchSearch(trimmed, 10, { fields: FIELDS_WITH_EDITION }),
  ]);

  // One entry per work. The general search's copy wins, as it has the edition.
  const works = new Map<string, OpenLibrarySearchDoc>();
  for (const doc of [...byTitle, ...general]) works.set(doc.key, doc);

  const matches = [...works.values()].map((doc, order) => {
    const titleQuery = titleQueryFor(doc, normalized);
    const titles = [
      doc.title,
      ...(doc.editions?.docs ?? []).map((edition) => edition.title),
    ];
    let best = { match: 0, title: doc.title };
    for (const title of titles) {
      const match = titleMatch(title, titleQuery, partial);
      if (match > best.match) best = { match, title };
    }
    return { doc, order, titles, titleQuery, ...best };
  });

  const matched = matches.filter(({ match }) => match > 0);
  const unfinished =
    partial !== null &&
    matched.length > 0 &&
    !matches.some(({ doc, titles }) =>
      [...titles, ...(doc.author_name ?? [])].some((text) =>
        normalize(text).split(" ").includes(partial)
      )
    );
  const ranked = unfinished ? matched : matches;

  const top = ranked.find(({ doc }) => doc.key === general[0]?.key);
  if (top?.match === 0 && unrelated(top.titles, top.titleQuery)) top.match = 3;

  ranked.sort(
    (a, b) =>
      b.match - a.match ||
      (a.match > 0
        ? (b.doc.edition_count ?? 0) - (a.doc.edition_count ?? 0)
        : a.order - b.order)
  );

  return ranked
    .slice(0, MAX_RESULTS)
    .map(({ doc, title }) => formatOpenLibraryWork(doc, title));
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
  const [doc] = await fetchSearch(`key:"/works/${workId}"`, 1);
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
