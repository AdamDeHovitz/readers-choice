/**
 * Puts what the searches for a book found in order.
 * Pure, so the app can rank each search's books as they arrive.
 */

export interface Rankable {
  /** One per work, however many editions it has. */
  externalId: string;
  title: string;
  /** Open Library keeps it apart: "A Brief History of Humankind". */
  subtitle: string | null;
  authors: string[];
  /** Editions that matched the search, e.g. an English translation. */
  editionTitles: string[];
  editionCount: number;
}

/**
 * The searches a client runs at once: our own catalog of popular books
 * (book-catalog.ts), and Open Library's two (open-library.ts).
 */
export const BOOK_SEARCHES = ["catalog", "titles", "everything"] as const;
export type BookSearch = (typeof BOOK_SEARCHES)[number];

/** What each search found; leave out one that hasn't answered. */
export type Found<T extends Rankable> = Partial<Record<BookSearch, T[]>>;

export const MAX_RESULTS = 5;

/**
 * Editions a book needs before one search's word for it is enough. Obscure
 * books share titles with famous ones and with authors ("Stephen King: ..."),
 * so they wait for the other search.
 */
const WELL_KNOWN = 10;

/** Lowercase, strip accents and punctuation, and drop a leading article. */
export function normalize(text: string): string {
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

/** The last word of a search, if it may be only partly typed; else null. */
export function unfinishedWord(text: string): string | null {
  return UNFINISHED_WORD.exec(text)?.[0] ?? null;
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
function titleQueryFor(book: Rankable, query: string): string {
  const authorWords = new Set(normalize(book.authors.join(" ")).split(" "));
  const kept = query.split(" ").filter((w) => !authorWords.has(w));
  return kept.length > 0 ? kept.join(" ") : query;
}

export interface ParsedQuery {
  normalized: string;
  /** The last word, if it may be unfinished. */
  partial: string | null;
  /** What comes before a colon: "quiet" in "Quiet: The Power of Introverts". */
  mainTitle: string | null;
}

export function parseQuery(query: string): ParsedQuery {
  const last = unfinishedWord(query.trim());
  const colon = query.search(/:\s/); // Not the one in "10:04".
  return {
    normalized: normalize(query),
    partial: last && (normalize(last).split(" ").at(-1) ?? null),
    mainTitle: colon === -1 ? null : normalize(query.slice(0, colon)) || null,
  };
}

/**
 * How well a book's own title matches; `titleQuery` is from titleQueryFor.
 * Open Library keeps subtitles apart, or doesn't have them, while study guides
 * repeat them in their titles. So a typed subtitle mustn't count against the
 * book itself: it's an exact match on what comes before a colon, or on its
 * title and subtitle together. The subtitle counts only for a query that has
 * the whole title and goes on, or "a novel" would match thousands of books.
 */
function ownTitleMatch(
  { title, subtitle }: Rankable,
  titleQuery: string,
  { partial, mainTitle }: ParsedQuery
): number {
  const own = normalize(title);
  if (own === mainTitle) return 3;
  const match = titleMatch(title, titleQuery, partial);
  if (!subtitle || !titleQuery.startsWith(`${own} `)) return match;
  return Math.max(
    match,
    titleMatch(`${title} ${subtitle}`, titleQuery, partial)
  );
}

/**
 * Whether a book was found by something other than its title or its author's
 * name, so it may be known by another title.
 */
export function isTitledOtherwise(query: string, book: Rankable): boolean {
  const parsed = parseQuery(query);
  const titleQuery = titleQueryFor(book, parsed.normalized);
  return (
    ownTitleMatch(book, titleQuery, parsed) === 0 && !isByAuthor(book, query)
  );
}

interface Ranked<T extends Rankable> {
  book: T;
  /** Before the exception for a title we can't see; see rank. */
  titleFits: number;
}

function rank<T extends Rankable>(
  query: string,
  { catalog = [], titles = [], everything = [] }: Found<T>
): Ranked<T>[] {
  const parsed = parseQuery(query);
  const { normalized, partial } = parsed;
  if (!normalized) return [];

  // One entry per work. The general search's copy wins, but
  // keeps edition titles that only another has.
  const works = new Map<string, T>();
  for (const book of [...catalog, ...titles, ...everything]) {
    const editionTitles =
      book.editionTitles.length > 0
        ? book.editionTitles
        : (works.get(book.externalId)?.editionTitles ?? []);
    works.set(book.externalId, { ...book, editionTitles });
  }

  const matches = [...works.values()].map((book, order) => {
    const titleQuery = titleQueryFor(book, normalized);
    const allTitles = [
      book.title,
      ...(book.subtitle ? [book.subtitle] : []),
      ...book.editionTitles,
    ];
    let best = {
      match: ownTitleMatch(book, titleQuery, parsed),
      title: book.title,
    };
    for (const title of book.editionTitles) {
      const match = titleMatch(title, titleQuery, partial);
      if (match > best.match) best = { match, title };
    }
    return {
      book,
      order,
      allTitles,
      titleQuery,
      titleFits: best.match,
      ...best,
    };
  });

  const matched = matches.filter(({ match }) => match > 0);
  const unfinished =
    partial !== null &&
    matched.length > 0 &&
    !matches.some(({ book, allTitles }) =>
      [...allTitles, ...book.authors].some((text) =>
        normalize(text).split(" ").includes(partial)
      )
    );
  const ranked = unfinished ? matched : matches;

  const top = ranked.find(
    ({ book }) => book.externalId === everything[0]?.externalId
  );
  if (top?.match === 0 && unrelated(top.allTitles, top.titleQuery)) {
    top.match = 3;
  }

  return ranked
    .sort(
      (a, b) =>
        b.match - a.match ||
        (a.match > 0
          ? b.book.editionCount - a.book.editionCount
          : a.order - b.order)
    )
    .map(({ book, title, titleFits }) => ({
      book: { ...book, title },
      titleFits,
    }));
}

/**
 * Every work found, best first. A book's `title` may become an edition's: an
 * English one, for a translated work.
 *
 * Books rank by how well the title (or matched edition title) matches,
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
export function rankBooks<T extends Rankable>(
  query: string,
  found: Found<T>
): T[] {
  return rank(query, found).map(({ book }) => book);
}

/** Whether the author's name has every word of the query. */
function isByAuthor({ authors }: Rankable, query: string): boolean {
  const names = new Set(normalize(authors.join(" ")).split(" "));
  return normalize(query)
    .split(" ")
    .every((word) => names.has(word));
}

/** The start of one search's answer that's plainly right; see booksSoFar. */
function sureOf<T extends Rankable>(
  query: string,
  search: BookSearch,
  books: T[]
): T[] {
  const candidates = rank<T>(query, { [search]: books }).slice(0, MAX_RESULTS);
  const unsure = candidates.findIndex(({ book, titleFits }) => {
    // The catalog has only books people read, so there an exact title is
    // enough: recent novels have few editions.
    if (search === "catalog" && titleFits === 3) return false;
    return (
      book.editionCount < WELL_KNOWN ||
      (titleFits < 2 && !isByAuthor(book, query))
    );
  });
  return candidates
    .slice(0, unsure === -1 ? undefined : unsure)
    .map(({ book }) => book);
}

/**
 * The books to show while the searches come in. The first that has any shows
 * only the books that are plainly right: well known, and either titled what
 * was typed or by that author. It stops at the first book it's unsure of,
 * which may belong above the rest ("James", a new novel, above "James and the
 * Giant Peach"). Once all have answered, the others `rankBooks` puts at the
 * top go underneath, so a book never moves as someone taps it.
 *
 * `answered` lists the searches that answered, in the order they did. One
 * that failed goes in `found` with no books, and may be left out of it.
 */
export function booksSoFar<T extends Rankable>(
  query: string,
  found: Found<T>,
  answered: BookSearch[]
): T[] {
  let early: T[] = [];
  for (const search of answered) {
    early = sureOf(query, search, found[search] ?? []);
    if (early.length > 0) break;
  }
  if (!BOOK_SEARCHES.every((search) => found[search])) return early;

  const shown = new Set(early.map(({ externalId }) => externalId));
  const rest = rankBooks(query, found)
    .slice(0, MAX_RESULTS)
    .filter(({ externalId }) => !shown.has(externalId));
  return [...early, ...rest];
}
