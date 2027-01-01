import "server-only";
import * as contract from "@readers-choice/contract/books";
import type { FoundBook } from "@readers-choice/contract/schemas";
import {
  findCandidates as findOpenLibraryCandidates,
  searchBooks as searchOpenLibrary,
  type BookSearchResult,
} from "@readers-choice/core/open-library";
import { loadForMember } from "../authz";
import { findInCatalog } from "../book-catalog";
import * as history from "../book-history";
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

/** What a club did with one book (members only). */
export const getBookHistory = implement(
  contract.getBookHistory,
  "Failed to load the book",
  async (ctx, { bookClubId, bookId }) => {
    const { membership, data: forMember } = await loadForMember(
      ctx,
      bookClubId,
      () => history.loadBookHistory(ctx.viewer, bookClubId, bookId)
    );
    return forMember(membership);
  }
);

/** Books nominated more than once (members only). */
export const listRepeatNominations = implement(
  contract.listRepeatNominations,
  "Failed to load nominations",
  async (ctx, { bookClubId }) => {
    const { data: books } = await loadForMember(ctx, bookClubId, () =>
      history.getRepeatNominations(ctx.db, bookClubId)
    );
    return { books };
  }
);
