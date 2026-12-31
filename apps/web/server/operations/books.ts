import "server-only";
import * as contract from "@readers-choice/contract/books";
import type { FoundBook } from "@readers-choice/contract/schemas";
import {
  findCandidates as findOpenLibraryCandidates,
  searchBooks as searchOpenLibrary,
  type BookSearchResult,
} from "@readers-choice/core/open-library";
import { findInCatalog } from "../book-catalog";
import { implement } from "../operation";

const UNAVAILABLE = "Book search is unavailable right now";

const toFoundBook = (book: BookSearchResult): FoundBook => ({
  externalId: book.externalId,
  externalSource: book.externalSource,
  title: book.title,
  author: book.author,
  coverUrl: book.coverUrl ?? null,
  publishedYear: book.publishedYear ?? null,
});

/** Search our catalog and Open Library. Anyone signed in may. */
export const searchBooks = implement(
  contract.searchBooks,
  UNAVAILABLE,
  async (_ctx, { query }) => ({
    books: (await searchOpenLibrary(query, await findInCatalog(query))).map(
      toFoundBook
    ),
  })
);

/** One part of that search. Anyone signed in may. */
export const findCandidates = implement(
  contract.findCandidates,
  UNAVAILABLE,
  async (_ctx, { query, kind }) => ({
    books: (kind === "catalog"
      ? await findInCatalog(query)
      : await findOpenLibraryCandidates(query, kind)
    ).map((book) => ({
      ...toFoundBook(book),
      subtitle: book.subtitle,
      authors: book.authors,
      editionTitles: book.editionTitles,
      editionCount: book.editionCount,
    })),
  })
);
