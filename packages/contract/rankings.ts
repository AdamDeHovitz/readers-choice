import { z } from "zod";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { pickYear, rowId } from "./schemas";

const yearBook = z.object({
  id: z.string(),
  title: z.string(),
  author: z.string(),
  coverUrl: z.string().nullable(),
  /** When the club met about it. */
  meetingDate: z.string(),
  /** The viewer's rank, 1 for their favorite; null if they didn't read it, or haven't ranked it. */
  rank: z.number().int().nullable(),
});
export type YearBook = z.output<typeof yearBook>;

export const getMyRanking = defineContract({
  name: "rankings.mine",
  kind: "query",
  description:
    "Get the books a club picked in a year with the user's own rank for each, ranked books first. Leave year out for the most recent one. Members only.",
  input: z.object({ bookClubId: rowId, year: pickYear.optional() }),
  output: z.object({
    /** The year shown; null when the club hasn't picked a book yet. */
    year: pickYear.nullable(),
    /** Years the club picked books in, most recent first. */
    years: z.array(pickYear),
    books: z.array(yearBook),
  }),
  cacheKey: ({ bookClubId, year }) =>
    keys.clubRankingsView(bookClubId, "mine", year),
});
export type MyRanking = z.output<typeof getMyRanking.output>;

export const saveMyRanking = defineContract({
  name: "rankings.save",
  kind: "mutation",
  description:
    "Replace the user's own ranking of the books a club picked in a year: the ids of the books they read, favorite first, and of the ones they didn't read. Members only.",
  input: z.object({
    bookClubId: rowId,
    year: pickYear,
    /** Favorite first. */
    ranking: z.array(rowId),
    notRead: z.array(rowId),
  }),
  output: z.void(),
});

const clubRankingBook = z.object({
  bookId: z.string(),
  title: z.string(),
  author: z.string(),
  coverUrl: z.string().nullable(),
  /** 0 to 1; 0.5 is neutral. */
  score: z.number(),
  /** Members who ranked it. */
  readers: z.number().int(),
  /** Mean position among the members who ranked it. */
  averageRank: z.number(),
});
export type ClubRankingBook = z.output<typeof clubRankingBook>;

export const getClubRanking = defineContract({
  name: "rankings.club",
  kind: "query",
  description:
    "Get a club's combined ranking of a year's books, best first, worked out from every member's own ranking. Leave year out for this year, or the most recent one with rankings. Members only.",
  input: z.object({ bookClubId: rowId, year: pickYear.optional() }),
  output: z.object({
    year: pickYear,
    /** Years with rankings, most recent first. */
    years: z.array(pickYear),
    /** Best first. */
    placed: z.array(clubRankingBook),
    /** Books too few members read to get a place. */
    tooFewReaders: z.array(clubRankingBook),
    /** Members who ranked at least one book. */
    members: z.number().int(),
    /** Readers a book needs to get a place. */
    minReaders: z.number().int(),
  }),
  cacheKey: ({ bookClubId, year }) =>
    keys.clubRankingsView(bookClubId, "club", year),
});
export type ClubRanking = z.output<typeof getClubRanking.output>;

const bookReader = z.object({
  userId: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  rank: z.number().int(),
});
export type BookReader = z.output<typeof bookReader>;

export const getBookReaders = defineContract({
  name: "rankings.book",
  kind: "query",
  description:
    "See how each member of a club ranked one book in a year, highest first. Members only.",
  input: z.object({ bookClubId: rowId, bookId: rowId, year: pickYear }),
  output: z.object({ readers: z.array(bookReader) }),
  cacheKey: ({ bookClubId, bookId, year }) =>
    keys.clubRankingsView(bookClubId, bookId, year),
});
