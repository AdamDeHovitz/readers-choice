import "server-only";
import * as contract from "@readers-choice/contract/books";
import { searchBooks as searchOpenLibrary } from "@readers-choice/core/open-library";
import { implement } from "../operation";

/** Search Open Library. Anyone signed in may. */
export const searchBooks = implement(
  contract.searchBooks,
  "Book search is unavailable right now",
  async (_ctx, { query }) => ({
    books: (await searchOpenLibrary(query)).map((book) => ({
      externalId: book.externalId,
      externalSource: book.externalSource,
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl ?? null,
      publishedYear: book.publishedYear ?? null,
    })),
  })
);
