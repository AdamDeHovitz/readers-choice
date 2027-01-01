import "server-only";
import type {
  ClubRanking,
  ClubRankingBook,
  YearBook,
} from "@readers-choice/contract/rankings";
import type { BookReader } from "@readers-choice/contract/schemas";
import { validateYearRankings } from "@readers-choice/core/ballot-validation";
import { computeClubRanking } from "@readers-choice/core/club-ranking";
import { UserError } from "@readers-choice/core/user-error";
import { getUtcYear, getUtcYearRange } from "@readers-choice/core/utc-year";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";
import type { Viewer } from "./viewer";

/**
 * Rankings are members' personal opinions. Callers authorize: every query
 * here is for the club's members only.
 */

/** A club's finalized picks, optionally limited to one UTC year. */
function finalizedPicks(db: Db, bookClubId: string, year?: number) {
  let query = db
    .from("meetings")
    .select(
      `meeting_date, selected_book_id,
       books:books!meetings_selected_book_id_fkey (id, title, author, cover_url)`
    )
    .eq("book_club_id", bookClubId)
    .eq("is_finalized", true)
    .not("selected_book_id", "is", null);
  if (year !== undefined) {
    const { start, end } = getUtcYearRange(year);
    query = query.gte("meeting_date", start).lt("meeting_date", end);
  }
  return query.order("meeting_date", { ascending: true });
}

type PickRow = NonNullable<
  Awaited<ReturnType<typeof finalizedPicks>>["data"]
>[number];

/** The (UTC) years of some meetings, most recent first. */
function yearsOf(meetings: PickRow[]): number[] {
  const years = new Set(meetings.map((m) => getUtcYear(m.meeting_date)));
  return [...years].sort((a, b) => b - a);
}

/** Years (UTC) in which the club finalized a pick, most recent first. */
export async function getBookClubYears(
  db: Db,
  bookClubId: string
): Promise<number[]> {
  const { data, error } = await finalizedPicks(db, bookClubId);
  if (error) throw error;
  return yearsOf(data);
}

/** The ids of books the club picked in a (UTC) year. */
async function getYearBookIds(
  db: Db,
  bookClubId: string,
  year: number
): Promise<Set<string>> {
  const { data, error } = await finalizedPicks(db, bookClubId, year);
  if (error) throw error;
  return new Set(data.flatMap((m) => m.selected_book_id ?? []));
}

export interface MyRanking {
  /** Null when the club hasn't picked a book yet. */
  year: number | null;
  /** Years (UTC) in which the club finalized a pick, most recent first. */
  years: number[];
  books: YearBook[];
}

/**
 * The club's picks for a year with the viewer's ranks, ranked books first.
 * Without picks in the `requested` year, the latest year that has some.
 *
 * Reads every year at once, since which one to show depends on the picks.
 */
export async function getMyRanking(
  { db, userId }: Viewer,
  bookClubId: string,
  requested?: number
): Promise<MyRanking> {
  const [picksRes, ranksRes] = await Promise.all([
    finalizedPicks(db, bookClubId),
    db
      .from("personal_rankings")
      .select("book_id, year, rank")
      .eq("user_id", userId)
      .eq("book_club_id", bookClubId),
  ]);
  if (picksRes.error) throw picksRes.error;
  if (ranksRes.error) throw ranksRes.error;

  const years = yearsOf(picksRes.data);
  const year = years.find((y) => y === requested) ?? years[0] ?? null;

  // Once each, even if the club picked a book twice that year.
  const picks = new Map(
    picksRes.data.flatMap((m) =>
      m.books && getUtcYear(m.meeting_date) === year
        ? [[m.books.id, { book: m.books, meetingDate: m.meeting_date }]]
        : []
    )
  );
  const rankByBook = new Map(
    ranksRes.data.flatMap((r) =>
      r.year === year ? [[r.book_id, r.rank] as const] : []
    )
  );

  const books = [...picks.values()]
    .map(({ book, meetingDate }) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      coverUrl: book.cover_url,
      meetingDate,
      rank: rankByBook.get(book.id) ?? null,
    }))
    .sort(byRankNullsLast);
  return { year, years, books };
}

function byRankNullsLast(
  a: { rank: number | null },
  b: { rank: number | null }
) {
  if (a.rank === null && b.rank === null) return 0;
  if (a.rank === null) return 1;
  if (b.rank === null) return -1;
  return a.rank - b.rank;
}

type GlobalRankings = Omit<ClubRanking, "year" | "years">;

/**
 * The club's ranking for a year (see `computeClubRanking`): each member's
 * list scored from 1 down to 0, unread books neutral, averaged over members.
 */
async function getGlobalRankings(
  db: Db,
  bookClubId: string,
  year: number
): Promise<GlobalRankings> {
  const { data: rows, error } = await db
    .from("personal_rankings")
    .select("user_id, book_id, rank, books (id, title, author, cover_url)")
    .eq("book_club_id", bookClubId)
    .eq("year", year)
    .not("rank", "is", null);
  if (error) throw error;

  // Only score rows whose user and book still exist.
  const scored = rows.flatMap(({ user_id, book_id, rank, books }) =>
    user_id && book_id && books
      ? [{ userId: user_id, bookId: book_id, rank, book: books }]
      : []
  );
  const booksById = new Map(scored.map((r) => [r.bookId, r.book]));
  const ranking = computeClubRanking(scored);

  const withBook = (
    result: (typeof ranking.placed)[number]
  ): ClubRankingBook => {
    const book = booksById.get(result.bookId);
    return {
      ...result,
      title: book?.title || "Unknown",
      author: book?.author || "Unknown",
      coverUrl: book?.cover_url || null,
    };
  };

  return {
    placed: ranking.placed.map(withBook),
    tooFewReaders: ranking.tooFewReaders.map(withBook),
    members: ranking.members,
    minReaders: ranking.minReaders,
  };
}

/** Years with at least one ranking, most recent first. */
async function getYearsWithRankings(
  db: Db,
  bookClubId: string
): Promise<number[]> {
  const { data, error } = await db
    .from("personal_rankings")
    .select("year")
    .eq("book_club_id", bookClubId)
    .not("rank", "is", null);
  if (error) throw error;

  return [...new Set(data.map((r) => r.year))].sort((a, b) => b - a);
}

/**
 * The club's ranking for the `requested` year if it has rankings, else for
 * this year, else for the latest year that does.
 */
export async function getClubRanking(
  db: Db,
  bookClubId: string,
  requested?: number
): Promise<ClubRanking> {
  const thisYear = new Date().getUTCFullYear();
  // Almost always the year to show, so read it while listing the years.
  const likely = requested ?? thisYear;
  const [years, likelyRanking] = await Promise.all([
    getYearsWithRankings(db, bookClubId),
    getGlobalRankings(db, bookClubId, likely),
  ]);
  const year =
    years.find((y) => y === requested) ??
    years.find((y) => y === thisYear) ??
    years[0] ??
    thisYear;
  const ranking =
    year === likely
      ? likelyRanking
      : await getGlobalRankings(db, bookClubId, year);
  return { year, years, ...ranking };
}

/**
 * How each member ranked a book, by year: latest year first, best rank
 * first. `bookIds` is every id the book goes by; a member who ranked it under
 * two in one year shows once, at the better rank.
 */
export async function getBookRankings(
  db: Db,
  bookClubId: string,
  bookIds: readonly string[],
  onlyYear?: number
): Promise<{ year: number; readers: BookReader[] }[]> {
  let query = db
    .from("personal_rankings")
    .select("user_id, year, rank, users (name, avatar_url)")
    .eq("book_club_id", bookClubId)
    .in("book_id", bookIds)
    .not("rank", "is", null);
  if (onlyYear !== undefined) query = query.eq("year", onlyYear);
  const { data, error } = await query.order("rank", { ascending: true });
  if (error) throw error;

  const years = new Map<number, Map<string, BookReader>>();
  for (const { user_id, year, rank, users } of data) {
    if (!user_id || rank === null) continue;
    const readers = years.get(year) ?? new Map<string, BookReader>();
    years.set(year, readers);
    if (readers.has(user_id)) continue;
    readers.set(user_id, {
      userId: user_id,
      name: users?.name || "Unknown User",
      avatarUrl: users?.avatar_url || null,
      rank,
    });
  }
  return [...years]
    .map(([year, readers]) => ({ year, readers: [...readers.values()] }))
    .sort((a, b) => b.year - a.year);
}

/**
 * Replace a user's rankings for a year in one transaction. A book can't be
 * both ranked and unread, and every book must be one of the club's finalized
 * picks that (UTC) year.
 */
export async function saveYearRankings(
  db: Db,
  userId: string,
  bookClubId: string,
  year: number,
  /** Book ids, favorite first. */
  ranking: readonly string[],
  notRead: readonly string[]
): Promise<void> {
  const ranked = ranking.map((bookId, index) => ({ bookId, rank: index + 1 }));
  const validation = validateYearRankings(
    ranked,
    notRead,
    await getYearBookIds(db, bookClubId, year)
  );
  if (!validation.ok) throw new UserError(validation.error);

  const { error } = await db.rpc("save_year_rankings", {
    p_user_id: userId,
    p_book_club_id: bookClubId,
    p_year: year,
    p_ranked: ranked.map((r) => ({ book_id: r.bookId, rank: r.rank })),
    p_unread: [...notRead],
  });
  throwIfDbError(error);
}
