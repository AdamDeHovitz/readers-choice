/**
 * Searches a catalog of popular Open Library works held in memory, which takes
 * milliseconds where Open Library takes seconds. It only finds books:
 * `rankBooks` puts them in order with what Open Library finds.
 *
 * scripts/build-book-catalog.ts writes the catalog from their data dumps.
 */
import { parseCatalogLine, type CatalogBook } from "./book-catalog-file";
import {
  normalize,
  parseQuery,
  type ParsedQuery,
  type Rankable,
} from "./book-ranking";

interface Entry {
  book: CatalogBook;
  /** Everything searchable, normalized, with a space around every word. */
  text: string;
}

export interface BookCatalog {
  /** Most read first. */
  entries: Entry[];
  /** Entries by each normalized title they have. */
  byTitle: Map<string, Entry[]>;
  /** For misspelled searches; built when the first one comes. */
  trigrams: () => TrigramIndex;
}

/** Prepares the file's text, one book a line and most read first, for searching. */
export function readCatalog(file: string): BookCatalog {
  const entries: Entry[] = [];
  const byTitle = new Map<string, Entry[]>();
  for (const line of file.split("\n")) {
    if (!line) continue;
    const book = parseCatalogLine(line);
    const titles = [book.title, ...book.otherTitles];
    const words = [...titles, book.subtitle ?? "", ...book.authors];
    const entry = { book, text: ` ${normalize(words.join(" "))} ` };
    entries.push(entry);
    for (const title of new Set(titles.map(normalize))) {
      const same = byTitle.get(title);
      if (same) same.push(entry);
      else byTitle.set(title, [entry]);
    }
  }
  let index: TrigramIndex | null = null;
  return {
    entries,
    byTitle,
    trigrams: () => (index ??= indexTrigrams(entries)),
  };
}

/** Enough for `rankBooks` to choose from. */
const MAX_FOUND = 20;

/**
 * Books with every word of the query in their titles, subtitle or authors;
 * the last word may be unfinished. Ones titled exactly that come first, then
 * the most read. If there are none, books with a title spelled much like it.
 */
export function searchCatalog(
  catalog: BookCatalog,
  query: string
): CatalogBook[] {
  const parsed = parseQuery(query);
  if (!parsed.normalized) return [];
  const found = new Set([
    ...(catalog.byTitle.get(parsed.normalized) ?? []),
    // "Quiet: The Power of Introverts", whatever subtitle Open Library has.
    ...(catalog.byTitle.get(parsed.mainTitle ?? "") ?? []),
  ]);
  const matches = wordMatcher(parsed);
  for (const entry of catalog.entries) {
    if (found.size >= MAX_FOUND) break;
    if (matches(entry)) found.add(entry);
  }
  const entries =
    found.size > 0 ? [...found] : similarTitles(catalog, parsed.normalized);
  return entries.slice(0, MAX_FOUND).map(({ book }) => book);
}

function wordMatcher({ normalized, partial }: ParsedQuery) {
  const words = normalized.split(" ");
  const parts = words.map((word, i) =>
    i === words.length - 1 && word === partial ? ` ${word}` : ` ${word} `
  );
  return ({ text }: Entry) => parts.every((part) => text.includes(part));
}

interface TrigramIndex {
  /** Places in `titles` that have each trigram. */
  places: Map<string, number[]>;
  titles: { entry: Entry; size: number }[];
}

/** How alike two titles' trigrams must be, from 0 to 1. */
const SIMILAR = 0.45;
/** Shorter searches are like too many titles. */
const MIN_TYPO_LENGTH = 4;

/** Every three letters in a row, with the edges of words marked by spaces. */
function trigramsOf(text: string): Set<string> {
  const found = new Set<string>();
  for (const word of text.split(" ")) {
    const padded = `  ${word} `;
    for (let i = 0; i + 3 <= padded.length; i++) {
      found.add(padded.slice(i, i + 3));
    }
  }
  return found;
}

function indexTrigrams(entries: Entry[]): TrigramIndex {
  const index: TrigramIndex = { places: new Map(), titles: [] };
  for (const entry of entries) {
    for (const title of [entry.book.title, ...entry.book.otherTitles]) {
      const trigrams = trigramsOf(normalize(title));
      for (const trigram of trigrams) {
        const places = index.places.get(trigram);
        if (places) places.push(index.titles.length);
        else index.places.set(trigram, [index.titles.length]);
      }
      index.titles.push({ entry, size: trigrams.size });
    }
  }
  return index;
}

/** Books with a title that shares most of its trigrams with the query. */
function similarTitles(catalog: BookCatalog, query: string): Entry[] {
  if (query.length < MIN_TYPO_LENGTH) return [];
  const { places, titles } = catalog.trigrams();
  const wanted = trigramsOf(query);
  const shared = new Map<number, number>();
  for (const trigram of wanted) {
    for (const place of places.get(trigram) ?? []) {
      shared.set(place, (shared.get(place) ?? 0) + 1);
    }
  }
  const alike = [...shared]
    .map(([place, count]) => ({
      place,
      score: count / (wanted.size + titles[place].size - count),
    }))
    .filter(({ score }) => score >= SIMILAR)
    // Places run from the most read book to the least.
    .sort((a, b) => b.score - a.score || a.place - b.place);
  return [...new Set(alike.map(({ place }) => titles[place].entry))];
}

/** What `rankBooks` needs to place a catalog book. */
export const toRankable = (book: CatalogBook): Rankable => ({
  externalId: book.workId,
  title: book.title,
  subtitle: book.subtitle,
  authors: book.authors,
  editionTitles: book.otherTitles,
  editionCount: book.editionCount,
});
