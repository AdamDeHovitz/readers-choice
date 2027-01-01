import { BOOK_SEARCHES } from "@readers-choice/core/book-ranking";
import { z } from "zod";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { book, bookReader, foundBook, pickYear, rowId } from "./schemas";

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

/** What became of a book at a meeting whose voting is over. */
const bookOutcome = z.enum(["picked", "passed_over", "undecided"]);

/** One meeting a book was nominated or picked for. */
const bookMeeting = z.object({
  meetingId: z.string(),
  meetingDate: z.string(),
  themeName: z.string().nullable(),
  /** "undecided" while the club waits for an admin to pick. */
  outcome: bookOutcome,
  /** What the club picked instead, when this book was passed over. */
  pickedTitle: z.string().nullable(),
  /** Null when an admin picked it without a nomination. */
  nomination: z
    .object({
      id: z.string(),
      isViewerNomination: z.boolean(),
      /** For club admins only: nominations are anonymous to other members. */
      nominatorName: z.string().nullable(),
      /** Plain text from the nominator (never HTML). */
      nominationNote: z.string().nullable(),
    })
    .nullable(),
  /** How it did in the vote; null when nobody voted. */
  vote: z
    .object({
      /** Whether it won the count, whatever the admin then picked. */
      won: z.boolean(),
      /** Voters behind it in the first round. */
      support: z.number().int(),
      voters: z.number().int(),
      rounds: z.number().int(),
    })
    .nullable(),
});
export type BookMeeting = z.output<typeof bookMeeting>;

export const getBookHistory = defineContract({
  name: "books.history",
  kind: "query",
  description:
    "Show what a club did with one book: every meeting it was nominated or picked for, newest first, how it did in each vote, and how members ranked it each year. Leaves out meetings whose voting isn't over. Members only.",
  input: z.object({ bookClubId: rowId, bookId: rowId }),
  output: z.object({
    book,
    meetings: z.array(bookMeeting),
    /** Years members ranked it, most recent first. */
    rankings: z.array(
      z.object({ year: pickYear, readers: z.array(bookReader) })
    ),
  }),
  cacheKey: ({ bookClubId, bookId }) => keys.clubBook(bookClubId, bookId),
});
export type BookHistory = z.output<typeof getBookHistory.output>;

const repeatNomination = z.object({
  bookId: z.string(),
  title: z.string(),
  author: z.string(),
  coverUrl: z.string().nullable(),
  /** Meetings it was nominated for. */
  times: z.number().int(),
  /** Meetings it was picked for. */
  picks: z.number().int(),
});
export type RepeatNomination = z.output<typeof repeatNomination>;

export const listRepeatNominations = defineContract({
  name: "books.repeatNominations",
  kind: "query",
  description:
    "List the books nominated at more than one of a club's meetings, most nominated first, and how often the club picked each. Leaves out meetings whose voting isn't over. Members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({ books: z.array(repeatNomination) }),
  cacheKey: ({ bookClubId }) => keys.clubBook(bookClubId, "repeats"),
});
