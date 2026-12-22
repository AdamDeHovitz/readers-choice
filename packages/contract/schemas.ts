import { z } from "zod";

/** A row id (Postgres uuid). Malformed ids fail here, not in the database. */
export const rowId = z.guid("Invalid id");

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

/**
 * A book picked from search results (searchBooks in packages/core), to save
 * to the club. The server checks the ids and fetches the description itself.
 */
export const pickedBook = z.object({
  title: z.string().trim().min(1),
  author: z.string(),
  coverUrl: z.string().optional(),
  publishedYear: z.number().int().optional(),
  pageCount: z.number().int().optional(),
  isbn: z.string().optional(),
  /** Open Library work id, e.g. "OL45804W". */
  externalId: z.string(),
  externalSource: z.literal("open_library"),
});
export type PickedBook = z.output<typeof pickedBook>;
