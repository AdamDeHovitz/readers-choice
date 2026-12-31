import { BOOK_SEARCHES } from "@readers-choice/core/book-ranking";
import { z } from "zod";
import { defineContract } from "./operation";
import { foundBook } from "./schemas";

export const searchBooks = defineContract({
  name: "books.search",
  kind: "query",
  description:
    "Search Open Library for books by title, author or both. Returns up to five, one per book rather than per edition. Pass a result's externalId, externalSource and title to nominate it.",
  input: z.object({ query: z.string().trim().max(200) }),
  output: z.object({ books: z.array(foundBook) }),
});

/**
 * One of the searches `books.search` waits for (BOOK_SEARCHES in
 * packages/core/book-ranking.ts), so clients can show what the fastest finds. Rank the answers with `booksSoFar`
 * (packages/core/book-ranking.ts).
 */
export const findCandidates = defineContract({
  name: "books.candidates",
  kind: "query",
  description:
    "Run one of the searches behind books.search, and return what it finds unranked.",
  input: z.object({
    query: z.string().trim().max(200),
    kind: z.enum(BOOK_SEARCHES),
  }),
  output: z.object({
    books: z.array(
      foundBook.extend({
        subtitle: z.string().nullable(),
        authors: z.array(z.string()),
        editionTitles: z.array(z.string()),
        editionCount: z.number().int(),
      })
    ),
  }),
});
