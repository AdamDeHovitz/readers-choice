import "server-only";
import { cache } from "react";
import type { ClubMeeting, Meeting } from "@readers-choice/contract/meetings";
import {
  getMeetingPhase,
  type MeetingSchedule,
} from "@readers-choice/core/meeting-schedule";
import { withNominationDeadline } from "@readers-choice/core/meeting-defaults";
import { UserError } from "@readers-choice/core/user-error";
import { getMembership, requireMember } from "./authz";
import { toBook } from "./books";
import { getBlockedIds } from "./blocks";
import type { Db } from "./db";
import type { Viewer } from "./viewer";

/** The parts of a meeting that authorization and phase checks need. */
export interface MeetingContext extends MeetingSchedule {
  id: string;
  bookClubId: string;
  meetingDate: string;
}

export const MEETING_NOT_FOUND = "Meeting not found";
const OPTION_NOT_FOUND = "Book option not found";

export const MEETING_CONTEXT_COLUMNS =
  "id, book_club_id, meeting_date, is_finalized, nomination_deadline, voting_deadline" as const;

export function toMeetingContext(row: {
  id: string;
  book_club_id: string | null;
  meeting_date: string;
  is_finalized: boolean | null;
  nomination_deadline: string | null;
  voting_deadline: string | null;
}): MeetingContext {
  // A meeting outside any club can't be authorized; treat it as missing.
  if (!row.book_club_id) throw new UserError(MEETING_NOT_FOUND);
  return {
    id: row.id,
    bookClubId: row.book_club_id,
    meetingDate: row.meeting_date,
    isFinalized: row.is_finalized,
    nominationDeadline: row.nomination_deadline,
    votingDeadline: row.voting_deadline,
  };
}

/** Load a meeting's club and schedule; throws if it doesn't exist. */
export async function getMeetingContext(
  db: Db,
  meetingId: string
): Promise<MeetingContext> {
  const { data, error } = await db
    .from("meetings")
    .select(MEETING_CONTEXT_COLUMNS)
    .eq("id", meetingId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new UserError(MEETING_NOT_FOUND);
  return toMeetingContext(data);
}

/** A meeting's note from the host, as it is now. */
export async function getMeetingNote(
  db: Db,
  meetingId: string
): Promise<string | null> {
  const { data, error } = await db
    .from("meetings")
    .select("details")
    .eq("id", meetingId)
    .maybeSingle();
  if (error) throw error;
  return data?.details ?? null;
}

/** A nominated book's description as members see it: an admin's, or its own. */
export async function getBookOptionDescription(
  db: Db,
  bookOptionId: string
): Promise<string | null> {
  const { data, error } = await db
    .from("book_options")
    .select("description_override, books (description)")
    .eq("id", bookOptionId)
    .maybeSingle();
  if (error) throw error;
  return data?.description_override ?? data?.books?.description ?? null;
}

/** The books nominated for a meeting, by book option. */
export async function getNominatedBooks(
  db: Db,
  meetingId: string
): Promise<{ bookOptionId: string; title: string; author: string }[]> {
  const { data, error } = await db
    .from("book_options")
    .select("id, books!inner (title, author)")
    .eq("meeting_id", meetingId);
  if (error) throw error;
  return data.map(({ id, books }) => ({
    bookOptionId: id,
    title: books.title,
    author: books.author,
  }));
}

export interface BookOptionContext {
  id: string;
  addedBy: string | null;
  meeting: MeetingContext;
}

/** Load a book option and its meeting; throws if it doesn't exist. */
export async function getBookOptionContext(
  db: Db,
  bookOptionId: string
): Promise<BookOptionContext> {
  const { data, error } = await db
    .from("book_options")
    .select(`id, added_by, meetings!inner (${MEETING_CONTEXT_COLUMNS})`)
    .eq("id", bookOptionId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new UserError(OPTION_NOT_FOUND);
  return {
    id: data.id,
    addedBy: data.added_by,
    meeting: toMeetingContext(data.meetings),
  };
}

/**
 * A meeting, for its club's members only. Everyone else gets the same answer
 * as for a meeting that doesn't exist, so ids can't be probed.
 */
export async function getMemberMeeting(
  { db, userId }: Viewer,
  meetingId: string
): Promise<MeetingContext> {
  const meeting = await getMeetingContext(db, meetingId);
  await requireMember(db, meeting.bookClubId, userId, MEETING_NOT_FOUND);
  return meeting;
}

/** A nominated book, for the club's members only, like getMemberMeeting. */
export async function getMemberBookOption(
  { db, userId }: Viewer,
  bookOptionId: string
): Promise<BookOptionContext> {
  const option = await getBookOptionContext(db, bookOptionId);
  await requireMember(db, option.meeting.bookClubId, userId, OPTION_NOT_FOUND);
  return option;
}

/**
 * A club's meetings, newest first. Callers authorize: the list is for
 * members only.
 */
export async function getBookClubMeetings(
  db: Db,
  bookClubId: string
): Promise<ClubMeeting[]> {
  const { data, error } = await db
    .from("meetings")
    .select(
      `id, meeting_date, nomination_deadline, voting_deadline, is_finalized,
       details,
       themes (id, name),
       selected_book:books!meetings_selected_book_id_fkey (
         id, title, author, cover_url, description, page_count, published_year
       ),
       book_options (count)`
    )
    .eq("book_club_id", bookClubId)
    .order("meeting_date", { ascending: false });
  if (error) throw error;

  return data.map((meeting) => ({
    id: meeting.id,
    meetingDate: meeting.meeting_date,
    nominationDeadline: meeting.nomination_deadline,
    votingDeadline: meeting.voting_deadline,
    isFinalized: meeting.is_finalized === true,
    details: meeting.details,
    theme: meeting.themes,
    selectedBook: meeting.selected_book ? toBook(meeting.selected_book) : null,
    nominationCount: meeting.book_options[0]?.count ?? 0,
  }));
}

/** A meeting as `meetings.get` returns it, before the viewer's ballot. */
export type MeetingDetails = Omit<Meeting, "ballot">;

/**
 * A meeting with its options and votes; null unless the viewer is a member.
 * Cached per request, so the meeting layout and page share one lookup.
 */
export const getMeetingDetails = cache(async function getMeetingDetails(
  viewer: Viewer,
  meetingId: string
): Promise<MeetingDetails | null> {
  const { db, userId } = viewer;
  const { data: meeting, error } = await db
    .from("meetings")
    .select(
      `id, meeting_date, nomination_deadline, voting_deadline, is_finalized,
       details,
       book_clubs!inner (id, name, notify_meetings),
       themes (id, name),
       selected_book:books!meetings_selected_book_id_fkey (
         id, title, author, cover_url, description, page_count, published_year
       )`
    )
    .eq("id", meetingId)
    .maybeSingle();
  if (error) throw error;
  if (!meeting) return null;

  const [membership, optionsResult, blocked] = await Promise.all([
    getMembership(db, meeting.book_clubs.id, userId),
    db
      .from("book_options")
      .select(
        `id, added_by, description_override, page_count_override,
         nomination_note,
         nominator:users!book_options_added_by_fkey (name),
         books!inner (id, title, author, cover_url, published_year),
         votes (user_id)`
      )
      .eq("meeting_id", meetingId)
      // A steady order, so books don't move around between visits.
      .order("created_at")
      .order("id"),
    getBlockedIds(viewer),
  ]);
  if (!membership) return null;
  if (optionsResult.error) throw optionsResult.error;

  const schedule = {
    nominationDeadline: meeting.nomination_deadline,
    votingDeadline: meeting.voting_deadline,
    isFinalized: meeting.is_finalized === true,
  };
  const phase = getMeetingPhase(schedule);
  const votesVisible =
    phase === "awaiting_finalization" || phase === "finalized";

  const { notify_meetings: notifiesMoves, ...club } = meeting.book_clubs;

  return {
    ...schedule,
    id: meeting.id,
    club,
    meetingDate: meeting.meeting_date,
    selectedBook: meeting.selected_book ? toBook(meeting.selected_book) : null,
    details: meeting.details,
    theme: meeting.themes,
    nominations: optionsResult.data.map((option) => ({
      id: option.id,
      book: toBook({
        ...option.books,
        description: option.description_override,
        page_count: option.page_count_override,
      }),
      // Sent to every voter's device, so withheld until voting closes. Admins
      // watch the live tally through calculateMeetingResults.
      voteCount: votesVisible ? option.votes.length : null,
      userHasVoted: option.votes.some((vote) => vote.user_id === userId),
      isViewerNomination: option.added_by === userId,
      nominatorName: membership.isAdmin
        ? (option.nominator?.name ?? null)
        : null,
      nominationNote:
        option.added_by && blocked.has(option.added_by)
          ? null
          : option.nomination_note,
    })),
    canManage: membership.isAdmin,
    notifiesMoves,
  };
});

/** Stored meeting fields; timestamps are ISO strings. */
export interface MeetingInput {
  meetingDate: string;
  nominationDeadline: string | null;
  votingDeadline: string | null;
  themeId: string | null;
  details: string | null;
}

/**
 * A meeting's columns. Until it has its book, one with only a voting deadline
 * keeps its `stored` nomination deadline or gets a new one: the forms require
 * it, but older apps and MCP clients can still leave it out.
 */
function toMeetingRow(
  fields: MeetingInput,
  { decided, stored }: { decided: boolean; stored: string | null }
) {
  const input = decided ? fields : withNominationDeadline(fields, stored);
  return {
    meeting_date: input.meetingDate,
    nomination_deadline: input.nominationDeadline,
    voting_deadline: input.votingDeadline,
    theme_id: input.themeId,
    details: input.details,
  };
}

/** A meeting's book, and the admin who picked it. */
export interface MeetingPick {
  bookId: string;
  pickedBy: string;
}

/** Picking a book finalizes the meeting: nominations and voting are over. */
function toPickRow({ bookId, pickedBy }: MeetingPick) {
  return {
    selected_book_id: bookId,
    is_finalized: true,
    finalized_at: new Date().toISOString(),
    finalized_by: pickedBy,
  };
}

/** Add a meeting, finalized if its book is already known; returns its id. */
export async function insertMeeting(
  db: Db,
  bookClubId: string,
  input: MeetingInput,
  pick: MeetingPick | null
): Promise<string> {
  const { data, error } = await db
    .from("meetings")
    .insert({
      book_club_id: bookClubId,
      ...toMeetingRow(input, { decided: pick !== null, stored: null }),
      ...(pick && toPickRow(pick)),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/**
 * Update a meeting, and its book if there's a `pick`. The first pick finalizes
 * it, unless another admin just did; later ones keep the record of who
 * finalized it and when.
 */
export async function updateMeeting(
  db: Db,
  meeting: MeetingContext,
  input: MeetingInput,
  pick: MeetingPick | null
): Promise<void> {
  const row = toMeetingRow(input, {
    decided: pick !== null || !!meeting.isFinalized,
    stored: meeting.nominationDeadline,
  });
  if (pick && !meeting.isFinalized) {
    await finalize(db, meeting.id, { ...row, ...toPickRow(pick) });
    return;
  }
  const { error } = await db
    .from("meetings")
    .update({ ...row, ...(pick && { selected_book_id: pick.bookId }) })
    .eq("id", meeting.id);
  if (error) throw error;
}

/**
 * Finalize a meeting that isn't yet. Concurrent finalizes resolve to exactly
 * one winner: the update only applies while is_finalized is false.
 */
async function finalize(
  db: Db,
  meetingId: string,
  row: ReturnType<typeof toPickRow> & Partial<ReturnType<typeof toMeetingRow>>
): Promise<void> {
  const { data, error } = await db
    .from("meetings")
    .update(row)
    .eq("id", meetingId)
    .eq("is_finalized", false)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw new UserError("Meeting already finalized");
}

/** Delete a meeting; its options and votes cascade. */
export async function deleteMeeting(db: Db, meetingId: string): Promise<void> {
  const { error } = await db.from("meetings").delete().eq("id", meetingId);
  if (error) throw error;
}

/** Override a nomination's description and page count. */
export async function updateBookOptionMetadata(
  db: Db,
  bookOptionId: string,
  description: string | null,
  pageCount: number | null
): Promise<void> {
  const { error } = await db
    .from("book_options")
    .update({
      description_override: description,
      page_count_override: pageCount,
    })
    .eq("id", bookOptionId);
  if (error) throw error;
}

/** Pick a meeting's book from its options. */
export async function finalizeMeeting(
  db: Db,
  meeting: MeetingContext,
  selectedBookId: string,
  finalizedBy: string
): Promise<void> {
  if (meeting.isFinalized) throw new UserError("Meeting already finalized");

  const { data: option, error: optionError } = await db
    .from("book_options")
    .select("id")
    .eq("meeting_id", meeting.id)
    .eq("book_id", selectedBookId)
    .maybeSingle();
  if (optionError) throw optionError;
  if (!option) {
    throw new UserError("Selected book is not an option for this meeting");
  }

  await finalize(
    db,
    meeting.id,
    toPickRow({ bookId: selectedBookId, pickedBy: finalizedBy })
  );
}
