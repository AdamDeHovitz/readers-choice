import "server-only";
import type {
  BookHistory,
  BookMeeting,
  RepeatNomination,
} from "@readers-choice/contract/books";
import { isSameBook } from "@readers-choice/core/book-meta";
import { countMeetingVotes } from "@readers-choice/core/meeting-ballots";
import { isVotingClosed } from "@readers-choice/core/meeting-schedule";
import { UserError } from "@readers-choice/core/user-error";
import type { Membership } from "./authz";
import { getBlockedIds } from "./blocks";
import { toBook } from "./books";
import type { Db } from "./db";
import { getBookRankings } from "./rankings";
import type { Viewer } from "./viewer";
import { toTallyRules, toVoteRows } from "./voting";

/**
 * What a club did with its books, across meetings. Callers authorize: it's
 * for the club's members only.
 *
 * Only meetings whose voting is over count, as in the year in review, so
 * nothing here says anything about a vote in progress. `books` can hold one
 * book twice (Open Library lists some works more than once), so books are
 * matched with `isSameBook`, as nominating does.
 */

/** A club's decided and closed meetings with their books, newest first. */
async function getClosedMeetings(db: Db, bookClubId: string) {
  const { data, error } = await db
    .from("meetings")
    .select(
      `id, meeting_date, voting_deadline, is_finalized,
       themes (name),
       picked:books!meetings_selected_book_id_fkey (id, title, author, cover_url),
       book_options (id, books!inner (id, title, author, cover_url))`
    )
    .eq("book_club_id", bookClubId)
    .order("meeting_date", { ascending: false });
  if (error) throw error;
  return data.filter((meeting) =>
    isVotingClosed({
      isFinalized: meeting.is_finalized,
      votingDeadline: meeting.voting_deadline,
    })
  );
}

type ClosedMeeting = Awaited<ReturnType<typeof getClosedMeetings>>[number];
type MeetingBook = ClosedMeeting["book_options"][number]["books"];

/** The meetings a book was nominated or picked for, and as which option. */
function appearancesOf(book: MeetingBook, meetings: ClosedMeeting[]) {
  return meetings.flatMap((meeting) => {
    const options = meeting.book_options.filter((o) =>
      isSameBook(o.books, book)
    );
    const picked = meeting.picked !== null && isSameBook(meeting.picked, book);
    if (!picked && options.length === 0) return [];
    // Nominated under two ids at once: the one that was picked, if any.
    const option =
      options.find((o) => o.books.id === meeting.picked?.id) ??
      options.at(0) ??
      null;
    return [{ meeting, option, picked }];
  });
}

async function getNominations(db: Db, optionIds: string[]) {
  const { data, error } = await db
    .from("book_options")
    .select(
      `id, added_by, description_override, page_count_override,
       nomination_note,
       nominator:users!book_options_added_by_fkey (name)`
    )
    .in("id", optionIds);
  if (error) throw error;
  return new Map(data.map((option) => [option.id, option]));
}

async function getVotes(db: Db, meetingIds: string[]) {
  const { data, error } = await db
    .from("meetings")
    .select(
      `id, tally_rules,
       book_options (id, votes (user_id)),
       meeting_ranked_votes (user_id, book_option_id, rank),
       meeting_voting_preferences (user_id, voting_method)`
    )
    .in("id", meetingIds);
  if (error) throw error;
  return new Map(data.map((meeting) => [meeting.id, meeting]));
}

type Nomination =
  Awaited<ReturnType<typeof getNominations>> extends Map<string, infer N>
    ? N
    : never;
type MeetingVotes =
  Awaited<ReturnType<typeof getVotes>> extends Map<string, infer V> ? V : never;

/** How an option did in a closed vote; null when there was none. */
function voteFor(
  optionId: string,
  meeting: MeetingVotes,
  memberIds: ReadonlySet<string>
): BookMeeting["vote"] {
  const { result } = countMeetingVotes({
    meetingId: meeting.id,
    optionIds: meeting.book_options.map((o) => o.id),
    tallyRules: toTallyRules(meeting.tally_rules),
    ...toVoteRows(meeting),
    memberIds,
  });
  // A single book wins without a round of counting.
  const first = result?.rounds.at(0);
  if (!result || !first) return null;
  return {
    won: result.winner === optionId,
    support: first.bookSupport.find((s) => s.bookId === optionId)?.support ?? 0,
    voters: result.voterBreakdown.totalVoters,
    rounds: result.rounds.length,
  };
}

/** How many of a nomination's details the viewer may see, as on its meeting. */
function toNomination(
  row: Nomination,
  userId: string,
  isAdmin: boolean,
  blocked: ReadonlySet<string>
): BookMeeting["nomination"] {
  return {
    id: row.id,
    isViewerNomination: row.added_by === userId,
    nominatorName: isAdmin ? (row.nominator?.name ?? null) : null,
    nominationNote:
      row.added_by && blocked.has(row.added_by) ? null : row.nomination_note,
  };
}

const BOOK_NOT_FOUND = "Your club hasn't picked or voted on this book";

/**
 * Loads a book's history. Who nominated it depends on the membership, which
 * is still being checked, so this returns a function that takes it.
 */
export async function loadBookHistory(
  viewer: Viewer,
  bookClubId: string,
  bookId: string
): Promise<(membership: Membership) => BookHistory> {
  const { db, userId } = viewer;
  const [bookRes, membersRes, meetings, blocked] = await Promise.all([
    db
      .from("books")
      .select(
        "id, title, author, cover_url, description, page_count, published_year"
      )
      .eq("id", bookId)
      .maybeSingle(),
    db.from("members").select("user_id").eq("book_club_id", bookClubId),
    getClosedMeetings(db, bookClubId),
    getBlockedIds(viewer),
  ]);
  if (bookRes.error) throw bookRes.error;
  if (membersRes.error) throw membersRes.error;
  const book = bookRes.data;
  if (!book) throw new UserError(BOOK_NOT_FOUND);
  const appearances = appearancesOf(book, meetings);

  const bookIds = appearances.flatMap(({ meeting, option, picked }) => [
    ...(option ? [option.books.id] : []),
    ...(picked && meeting.picked ? [meeting.picked.id] : []),
  ]);
  const optionIds = appearances.flatMap(({ option }) => option?.id ?? []);
  const [nominations, votes, rankings] = await Promise.all([
    getNominations(db, optionIds),
    getVotes(
      db,
      appearances.map(({ meeting }) => meeting.id)
    ),
    getBookRankings(db, bookClubId, [...new Set([bookId, ...bookIds])]),
  ]);

  // Books are shared between clubs. One members ranked before an admin changed
  // the meeting's pick still has its rankings.
  if (appearances.length === 0 && rankings.length === 0) {
    throw new UserError(BOOK_NOT_FOUND);
  }

  const memberIds = new Set(membersRes.data.flatMap((m) => m.user_id ?? []));
  // As the club last described it: admins edit a nomination's details.
  const latest = optionIds
    .map((id) => nominations.get(id))
    .find((nomination) => nomination !== undefined);
  const cover =
    book.cover_url ??
    appearances
      .map(({ option, meeting }) => option?.books ?? meeting.picked)
      .find((edition) => edition?.cover_url)?.cover_url ??
    null;

  return ({ isAdmin }) => ({
    book: toBook({
      ...book,
      cover_url: cover,
      description: latest?.description_override ?? book.description,
      page_count: latest?.page_count_override ?? book.page_count,
    }),
    meetings: appearances.map(({ meeting, option, picked }): BookMeeting => {
      const nomination = option && nominations.get(option.id);
      const ballots = votes.get(meeting.id);
      const undecided = !meeting.is_finalized;
      const passedOver = undecided ? "undecided" : "passed_over";
      return {
        meetingId: meeting.id,
        meetingDate: meeting.meeting_date,
        themeName: meeting.themes?.name ?? null,
        outcome: picked ? "picked" : passedOver,
        pickedTitle: picked ? null : (meeting.picked?.title ?? null),
        nomination: nomination
          ? toNomination(nomination, userId, isAdmin, blocked)
          : null,
        vote: option && ballots ? voteFor(option.id, ballots, memberIds) : null,
      };
    }),
    rankings,
  });
}

/**
 * Books nominated for more than one meeting, most nominated first. Meetings
 * come newest first, so a book shows as it was last nominated.
 */
export async function getRepeatNominations(
  db: Db,
  bookClubId: string
): Promise<RepeatNomination[]> {
  const meetings = await getClosedMeetings(db, bookClubId);
  const books: MeetingBook[] = [];
  for (const { books: nominated } of meetings.flatMap((m) => m.book_options)) {
    if (!books.some((book) => isSameBook(book, nominated))) {
      books.push(nominated);
    }
  }
  return books
    .map((book) => {
      const appearances = appearancesOf(book, meetings);
      return {
        bookId: book.id,
        title: book.title,
        author: book.author,
        coverUrl: book.cover_url,
        times: appearances.filter(({ option }) => option !== null).length,
        picks: appearances.filter(({ picked }) => picked).length,
      };
    })
    .filter(({ times }) => times > 1)
    .sort((a, b) => b.times - a.times || a.title.localeCompare(b.title));
}
