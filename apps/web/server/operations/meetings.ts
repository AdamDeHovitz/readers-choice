import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/meetings";
import { isMeetingMoved } from "@readers-choice/core/meeting-schedule";
import { descriptionToPlainText } from "@readers-choice/core/sanitize-description";
import { UserError } from "@readers-choice/core/user-error";
import { loadForMember, requireAdmin } from "../authz";
import {
  refuseObjectionable,
  refuseObjectionableEdit,
} from "../content-filter";
import { saveBook } from "../books";
import { getBookClubDetails } from "../clubs";
import { optionalText } from "../input";
import * as meetings from "../meetings";
import * as nominations from "../nominations";
import { implement, type OperationContext } from "../operation";
import { findOrCreateTheme } from "../themes";
import * as voting from "../voting";

/** A club's home and schedule. Admins may schedule meetings. */
export const listClubMeetings = implement(
  contract.listClubMeetings,
  "Failed to load meetings",
  async (ctx, { bookClubId }) => {
    const {
      membership,
      data: [club, list],
    } = await loadForMember(ctx, bookClubId, () =>
      Promise.all([
        // Cached per request: on the web, the club layout already loaded it.
        getBookClubDetails(ctx.viewer, bookClubId),
        meetings.getBookClubMeetings(ctx.db, bookClubId),
      ])
    );
    if (!club) throw new UserError("Book club not found");
    return {
      club: { id: club.id, name: club.name, memberCount: club.memberCount },
      canSchedule: membership.isAdmin,
      meetings: list,
    };
  }
);

/** Themes show the meetings that used them; books, rankings and awards, their picks. */
function invalidateMeetings(
  ctx: OperationContext,
  bookClubId: string,
  meetingId?: string
) {
  ctx.invalidate(
    keys.clubMeetings(bookClubId),
    keys.clubThemes(bookClubId),
    keys.clubBooks(bookClubId),
    keys.clubRankings(bookClubId),
    keys.clubYearReviews(bookClubId)
  );
  if (meetingId) ctx.invalidate(keys.meeting(meetingId));
}

/** Schedule an upcoming meeting, with its book if that's decided (admins only). */
export const createMeeting = implement(
  contract.createMeeting,
  "Failed to create meeting",
  async (ctx, { bookClubId, book, ...fields }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can create meetings"
    );
    refuseObjectionable("club", fields.details);
    const [themeId, bookId] = await Promise.all([
      findOrCreateTheme(ctx.db, bookClubId, fields.themeName, ctx.userId),
      book ? saveBook(ctx.db, book) : null,
    ]);
    const meetingId = await meetings.insertMeeting(
      ctx.db,
      bookClubId,
      {
        meetingDate: fields.meetingDate,
        nominationDeadline: fields.nominationDeadline ?? null,
        votingDeadline: fields.votingDeadline ?? null,
        themeId,
        details: optionalText(fields.details),
      },
      bookId ? { bookId, pickedBy: ctx.userId } : null
    );
    ctx.notify({ kind: "meetingScheduled", meetingId });
    invalidateMeetings(ctx, bookClubId);
    return { meetingId };
  }
);

/** Record a meeting that already happened, with its book (admins only). */
export const logPastMeeting = implement(
  contract.logPastMeeting,
  "Failed to log past meeting",
  async (ctx, { bookClubId, meetingDate, themeName, details, book }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can log past meetings"
    );
    refuseObjectionable("club", details);
    const [themeId, bookId] = await Promise.all([
      findOrCreateTheme(ctx.db, bookClubId, themeName, ctx.userId),
      saveBook(ctx.db, book),
    ]);
    const meetingId = await meetings.insertMeeting(
      ctx.db,
      bookClubId,
      {
        meetingDate,
        nominationDeadline: null,
        votingDeadline: null,
        themeId,
        details: optionalText(details),
      },
      { bookId, pickedBy: ctx.userId }
    );
    invalidateMeetings(ctx, bookClubId);
    return { meetingId };
  }
);

/** Update a meeting's details, and its book if `newBook` is given (admins only). */
export const updateMeeting = implement(
  contract.updateMeeting,
  "Failed to update meeting",
  async (
    ctx,
    { meetingId, newBook, notifyClub, themeName, details, ...dates }
  ) => {
    const meeting = await meetings.getMeetingContext(ctx.db, meetingId);
    const { bookClubId } = meeting;
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can update meetings"
    );
    await refuseObjectionableEdit("club", optionalText(details), () =>
      meetings.getMeetingNote(ctx.db, meetingId)
    );
    const [themeId, bookId] = await Promise.all([
      findOrCreateTheme(ctx.db, bookClubId, themeName, ctx.userId),
      newBook ? saveBook(ctx.db, newBook) : null,
    ]);
    await meetings.updateMeeting(
      ctx.db,
      meeting,
      { ...dates, themeId, details: optionalText(details) },
      bookId ? { bookId, pickedBy: ctx.userId } : null
    );
    // Only the first pick is news; later ones are mostly corrections.
    if (bookId && !meeting.isFinalized && notifyClub) {
      ctx.notify({ kind: "bookPicked", meetingId });
    }
    if (notifyClub && isMeetingMoved(meeting.meetingDate, dates.meetingDate)) {
      ctx.notify({ kind: "meetingMoved", meetingId });
    }
    invalidateMeetings(ctx, bookClubId, meetingId);
  }
);

/** Delete a meeting with its options and votes (admins only). */
export const deleteMeeting = implement(
  contract.deleteMeeting,
  "Failed to delete meeting",
  async (ctx, { meetingId }) => {
    const { bookClubId } = await meetings.getMeetingContext(ctx.db, meetingId);
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "You must be an admin to delete meetings"
    );
    await meetings.deleteMeeting(ctx.db, meetingId);
    invalidateMeetings(ctx, bookClubId, meetingId);
  }
);

/** Override a nomination's description and page count (admins only). */
export const updateBookOption = implement(
  contract.updateBookOption,
  "Failed to update book details",
  async (ctx, { bookOptionId, description, pageCount }) => {
    const { meeting } = await meetings.getBookOptionContext(
      ctx.db,
      bookOptionId
    );
    await requireAdmin(
      ctx.db,
      meeting.bookClubId,
      ctx.userId,
      "Only admins can edit book details"
    );
    // The form may send a book's own description back as plain text.
    await refuseObjectionableEdit(
      "club",
      descriptionToPlainText(description),
      async () =>
        descriptionToPlainText(
          await meetings.getBookOptionDescription(ctx.db, bookOptionId)
        )
    );
    await meetings.updateBookOptionMetadata(
      ctx.db,
      bookOptionId,
      optionalText(description),
      pageCount
    );
    ctx.invalidate(
      keys.clubMeetings(meeting.bookClubId),
      keys.clubBooks(meeting.bookClubId),
      keys.meeting(meeting.id)
    );
  }
);

/** Pick the meeting's book from its options (admins only). */
export const finalizeMeeting = implement(
  contract.finalizeMeeting,
  "Failed to finalize meeting",
  async (ctx, { meetingId, selectedBookId, notifyClub }) => {
    const meeting = await meetings.getMeetingContext(ctx.db, meetingId);
    await requireAdmin(
      ctx.db,
      meeting.bookClubId,
      ctx.userId,
      "Only admins can finalize meetings"
    );
    await meetings.finalizeMeeting(ctx.db, meeting, selectedBookId, ctx.userId);
    if (notifyClub) ctx.notify({ kind: "bookPicked", meetingId });
    invalidateMeetings(ctx, meeting.bookClubId, meetingId);
  }
);

/** One meeting with the viewer's ballot (members only). */
export const getMeeting = implement(
  contract.getMeeting,
  "Failed to load the meeting",
  async (ctx, { meetingId }) => {
    const [meeting, method, ranking] = await Promise.all([
      // Cached per request: on the web, the meeting layout already loaded it.
      meetings.getMeetingDetails(ctx.viewer, meetingId),
      voting.getUserVotingPreference(ctx, meetingId),
      voting.getUserRanking(ctx, meetingId),
    ]);
    // The same answer for non-members, so ids can't be probed.
    if (!meeting) throw new UserError(meetings.MEETING_NOT_FOUND);
    return { ...meeting, ballot: { method, ranking } };
  }
);

/** A meeting's tally (members; only admins while voting is open). */
export const getMeetingResults = implement(
  contract.getMeetingResults,
  "Failed to load voting results",
  async (ctx, { meetingId }) => ({
    results: await voting.calculateMeetingResults(
      ctx.db,
      meetingId,
      ctx.userId
    ),
  })
);

/** Vote for a book, or take the vote back (approval ballots). */
export const setVote = implement(
  contract.setVote,
  "Failed to vote",
  async (ctx, { bookOptionId, voted }) => {
    const { meeting } = await meetings.getMemberBookOption(ctx, bookOptionId);
    voting.assertVotingOpen(meeting);
    if ((await voting.getUserVotingPreference(ctx, meeting.id)) === "ranked") {
      // It would save, but only their ranking counts.
      throw new UserError(
        "You're ranking books in this meeting. Switch to voting for any number of books first."
      );
    }
    await voting.setApprovalVote(ctx.db, bookOptionId, ctx.userId, voted);
    ctx.invalidate(keys.meeting(meeting.id));
  }
);

/** Switch the viewer's voting method; clears votes cast the other way. */
export const setVotingMethod = implement(
  contract.setVotingMethod,
  "Failed to set voting method",
  async (ctx, { meetingId, method }) => {
    const meeting = await meetings.getMemberMeeting(ctx, meetingId);
    voting.assertVotingOpen(meeting);
    await voting.setVotingMethod(ctx.db, meetingId, ctx.userId, method);
    ctx.invalidate(keys.meeting(meetingId));
  }
);

/** Replace the viewer's ranked-choice ballot. */
export const saveRanking = implement(
  contract.saveRanking,
  "Failed to save your ranking",
  async (ctx, { meetingId, ranking }) => {
    const meeting = await meetings.getMemberMeeting(ctx, meetingId);
    voting.assertVotingOpen(meeting);
    await voting.saveRankedBallot(ctx.db, meetingId, ctx.userId, ranking);
    ctx.invalidate(keys.meeting(meetingId));
  }
);

/** Nominate a book, with an optional note (members only). */
export const nominateBook = implement(
  contract.nominateBook,
  "Failed to nominate book",
  async (ctx, { meetingId, book, note }) => {
    const meeting = await meetings.getMemberMeeting(ctx, meetingId);
    nominations.assertNominationsOpen(meeting);
    const bookId = await saveBook(ctx.db, book);
    await nominations.nominateBook(
      ctx.db,
      meeting,
      bookId,
      ctx.userId,
      note ?? null
    );
    // The club's meetings say how many books each has.
    ctx.invalidate(
      keys.meeting(meetingId),
      keys.clubMeetings(meeting.bookClubId)
    );
  }
);

/** Change the note on your own nomination. */
export const updateNominationNote = implement(
  contract.updateNominationNote,
  "Failed to update nomination note",
  async (ctx, { bookOptionId, note }) => {
    // Members only, so nominators who have left the club can't keep editing.
    const option = await meetings.getMemberBookOption(ctx, bookOptionId);
    if (option.addedBy !== ctx.userId) {
      throw new UserError("You can only edit notes on your own nominations");
    }
    nominations.assertNominationsOpen(option.meeting);
    await nominations.updateNominationNote(
      ctx.db,
      bookOptionId,
      ctx.userId,
      note
    );
    ctx.invalidate(keys.meeting(option.meeting.id));
  }
);
