/**
 * A club's ranking of a year's books, combined from members' personal rankings.
 *
 * - Each member's list becomes scores from about 1 (their #1) down to about 0
 *   (their last): (N - rank + 0.5) / N for a list of N books, so a member
 *   counts the same however many books they ranked.
 * - A book a member didn't rank (unread) gets a neutral 0.5 from them.
 * - A book's score is the average over every member who ranked anything that
 *   year. A book few members read is pulled toward the middle, so how many
 *   people read it never decides its place on its own.
 * - Books with fewer than MIN_READERS readers aren't placed: one person's
 *   opinion isn't the club's. The bar drops to the number of members who
 *   ranked, so a club where only one member ranked still gets a ranking.
 * - Placed books sort by score, then by more readers, then by book id, so
 *   ties are always ordered the same way.
 */

import { compareStrings } from "./compare";
import { count } from "./plural";

export const MIN_READERS = 2;

/** How the ranking works, for people. */
export function explainClubRanking(minReaders: number): string {
  return `Each member's ranking gives their favorite book a score near 100 and their least favorite a score near 0. A book a member didn't read counts as a neutral 50 from them. A book's score is the average across all members who ranked, so a book isn't helped or hurt by how many people read it, and each member counts the same however many books they ranked. Books need at least ${count(minReaders, "reader")} to get a place.`;
}

/** A book's score out of 100, as shown. */
export function clubScore({ score }: { score: number }): number {
  return Math.round(score * 100);
}

export interface PersonalRankingRow {
  userId: string;
  bookId: string;
  /** null means the member marked the book "not read". */
  rank: number | null;
}

export interface ClubRankingBook {
  bookId: string;
  /** 0 to 1; 0.5 is neutral. */
  score: number;
  /** Members who ranked the book. */
  readers: number;
  /** Mean position among the members who ranked it. */
  averageRank: number;
}

export interface ClubRanking {
  /** Best first. */
  placed: ClubRankingBook[];
  /** Books with too few readers to place, most readers first. */
  tooFewReaders: ClubRankingBook[];
  /** Members who ranked at least one book. */
  members: number;
  /** Readers a book needed to be placed. */
  minReaders: number;
}

const EPSILON = 1e-9;

export function computeClubRanking(
  rows: readonly PersonalRankingRow[]
): ClubRanking {
  const listLength = new Map<string, number>();
  for (const { userId, rank } of rows) {
    if (rank !== null)
      listLength.set(userId, (listLength.get(userId) ?? 0) + 1);
  }
  const members = listLength.size;

  const totals = new Map<
    string,
    { scoreSum: number; readers: number; rankSum: number }
  >();
  for (const { userId, bookId, rank } of rows) {
    if (rank === null) continue;
    const n = listLength.get(userId)!;
    const entry = totals.get(bookId) ?? { scoreSum: 0, readers: 0, rankSum: 0 };
    entry.scoreSum += (n - rank + 0.5) / n;
    entry.readers += 1;
    entry.rankSum += rank;
    totals.set(bookId, entry);
  }

  const books = [...totals.entries()].map(([bookId, t]) => ({
    bookId,
    score: (t.scoreSum + (members - t.readers) * 0.5) / members,
    readers: t.readers,
    averageRank: t.rankSum / t.readers,
  }));

  const minReaders = Math.max(1, Math.min(MIN_READERS, members));
  return {
    placed: books.filter((b) => b.readers >= minReaders).sort(byScore),
    tooFewReaders: books.filter((b) => b.readers < minReaders).sort(byReaders),
    members,
    minReaders,
  };
}

function byScore(a: ClubRankingBook, b: ClubRankingBook): number {
  if (Math.abs(a.score - b.score) > EPSILON) return b.score - a.score;
  return byReaders(a, b);
}

function byReaders(a: ClubRankingBook, b: ClubRankingBook): number {
  if (a.readers !== b.readers) return b.readers - a.readers;
  return compareStrings(a.bookId, b.bookId);
}
