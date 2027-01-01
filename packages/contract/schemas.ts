import { z } from "zod";

/** A row id (Postgres uuid). Malformed ids fail here, not in the database. */
export const rowId = z.guid("Invalid id");

/** A year a club picked books in: it can log meetings from long ago. */
export const pickYear = z.number().int().min(1).max(9999);

/** A year with a year in review (UTC). */
export const year = z.number().int().min(2000).max(2200);

/** A book as both apps show it. */
export const book = z.object({
  id: z.string(),
  title: z.string(),
  author: z.string(),
  coverUrl: z.string().nullable(),
  /** Untrusted HTML: render through sanitizeDescription (or descriptionToPlainText). */
  description: z.string().nullable(),
  pageCount: z.number().int().nullable(),
  publishedYear: z.number().int().nullable(),
});
export type Book = z.output<typeof book>;

/** A book found by books.search. `externalId` and `title` make a `pickedBook`. */
export const foundBook = z.object({
  externalId: z.string(),
  externalSource: z.literal("open_library"),
  title: z.string(),
  author: z.string(),
  coverUrl: z.string().nullable(),
  publishedYear: z.number().int().nullable(),
});
export type FoundBook = z.output<typeof foundBook>;

/**
 * A book picked from search results (searchBooks in packages/core), to save
 * for the club. The server looks up everything else from the id.
 */
export const pickedBook = z.object({
  /** Open Library work id, e.g. "OL45804W". */
  externalId: z.string(),
  externalSource: z.literal("open_library"),
  /** As the reader saw it, which picks the edition (and so the language). */
  title: z.string(),
});
export type PickedBook = z.output<typeof pickedBook>;

/** A member who ranked a book, and where they put it. */
export const bookReader = z.object({
  userId: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  rank: z.number().int(),
});
export type BookReader = z.output<typeof bookReader>;
