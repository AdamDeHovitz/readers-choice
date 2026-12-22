import "server-only";
import { findGoogleBooksDescription } from "@readers-choice/core/google-books";
import {
  getWork,
  getWorkDescription,
  type BookSearchResult,
} from "@readers-choice/core/open-library";
import type { Book } from "@readers-choice/contract/schemas";
import { UserError } from "@readers-choice/core/user-error";
import type { Db, Tables } from "./db";
import { isUniqueViolation } from "./errors";

export type { Book };

type BookRow = Pick<
  Tables<"books">,
  | "id"
  | "title"
  | "author"
  | "cover_url"
  | "description"
  | "page_count"
  | "published_year"
>;

export function toBook(row: BookRow): Book {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    coverUrl: row.cover_url,
    description: row.description,
    pageCount: row.page_count,
    publishedYear: row.published_year,
  };
}

const OPEN_LIBRARY_WORK_ID = /^OL\d+W$/;

/**
 * Find or insert a book from a search result and return its id.
 *
 * Book rows are shared across clubs, so nothing the client sends is stored:
 * its work ID picks the book, and the details are fetched from Open Library
 * (falling back to Google Books, with `GOOGLE_BOOKS_API_KEY`, for the
 * description).
 */
export async function saveBook(
  db: Db,
  picked: Pick<BookSearchResult, "externalId" | "externalSource" | "title">
): Promise<string> {
  if (
    picked?.externalSource !== "open_library" ||
    typeof picked.externalId !== "string" ||
    !OPEN_LIBRARY_WORK_ID.test(picked.externalId) ||
    typeof picked.title !== "string"
  ) {
    throw new UserError("Invalid book");
  }

  const existing = await findBookId(db, picked.externalId);
  if (existing) return existing;

  const [book, workDescription] = await Promise.all([
    getWork(picked.externalId, picked.title),
    getWorkDescription(picked.externalId),
  ]);
  if (!book) {
    throw new UserError(
      "Couldn't look up that book on Open Library. Please try again."
    );
  }

  const description =
    workDescription ??
    (await findGoogleBooksDescription(
      book,
      process.env.GOOGLE_BOOKS_API_KEY
    )) ??
    null;

  const { data, error } = await db
    .from("books")
    .insert({
      title: book.title,
      author: book.author,
      isbn: book.isbn || null,
      cover_url: book.coverUrl ?? null,
      description,
      published_year: book.publishedYear || null,
      page_count: book.pageCount || null,
      external_id: book.externalId,
      external_source: book.externalSource,
    })
    .select("id")
    .single();
  if (error) {
    // Someone else saved the same book since we looked.
    const saved = isUniqueViolation(error)
      ? await findBookId(db, book.externalId)
      : null;
    if (saved) return saved;
    throw error;
  }
  return data.id;
}

/** The saved book for an Open Library work, if there is one. */
async function findBookId(db: Db, workId: string): Promise<string | null> {
  const { data, error } = await db
    .from("books")
    .select("id")
    .eq("external_id", workId)
    .eq("external_source", "open_library")
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}
