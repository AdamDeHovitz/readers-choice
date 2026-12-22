import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/meetings";
import { UserError } from "@readers-choice/core/user-error";
import { requireAdmin, requireMember } from "../authz";
import { saveBook } from "../books";
import { getBookClubDetails } from "../clubs";
import { optionalText } from "../input";
import * as meetings from "../meetings";
import { implement, type OperationContext } from "../operation";
import { findOrCreateTheme } from "../themes";

/** A club's home and schedule. Admins may schedule meetings. */
export const listClubMeetings = implement(
  contract.listClubMeetings,
  "Failed to load meetings",
  async (ctx, { bookClubId }) => {
    const membership = await requireMember(ctx.db, bookClubId, ctx.userId);
    const [club, list] = await Promise.all([
      // Cached per request: on the web, the club layout already loaded it.
      getBookClubDetails(ctx, bookClubId),
      meetings.getBookClubMeetings(ctx.db, bookClubId),
    ]);
    if (!club) throw new UserError("Book club not found");
    return {
      club: { id: club.id, name: club.name },
      canSchedule: membership.isAdmin,
      meetings: list,
    };
  }
);

/** The themes list shows which meetings used each theme, so it's stale too. */
function invalidateMeetings(ctx: OperationContext, bookClubId: string) {
  ctx.invalidate(keys.clubMeetings(bookClubId), keys.clubThemes(bookClubId));
}

/** Schedule an upcoming meeting (admins only). */
export const createMeeting = implement(
  contract.createMeeting,
  "Failed to create meeting",
  async (ctx, { bookClubId, ...fields }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can create meetings"
    );
    const meetingId = await meetings.insertMeeting(ctx.db, bookClubId, {
      meetingDate: fields.meetingDate,
      nominationDeadline: fields.nominationDeadline ?? null,
      votingDeadline: fields.votingDeadline ?? null,
      themeId: await findOrCreateTheme(
        ctx.db,
        bookClubId,
        fields.themeName,
        ctx.userId
      ),
      details: optionalText(fields.details),
    });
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
    const [themeId, bookId] = await Promise.all([
      findOrCreateTheme(ctx.db, bookClubId, themeName, ctx.userId),
      saveBook(ctx.db, book),
    ]);
    const meetingId = await meetings.insertPastMeeting(
      ctx.db,
      bookClubId,
      { meetingDate, themeId, details: optionalText(details) },
      bookId,
      ctx.userId
    );
    invalidateMeetings(ctx, bookClubId);
    return { meetingId };
  }
);

/** Update a meeting's details, and its book if `newBook` is given (admins only). */
export const updateMeeting = implement(
  contract.updateMeeting,
  "Failed to update meeting",
  async (ctx, { meetingId, newBook, themeName, details, ...dates }) => {
    const { bookClubId } = await meetings.getMeetingContext(ctx.db, meetingId);
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can update meetings"
    );
    const [themeId, bookId] = await Promise.all([
      findOrCreateTheme(ctx.db, bookClubId, themeName, ctx.userId),
      newBook ? saveBook(ctx.db, newBook) : null,
    ]);
    await meetings.updateMeeting(
      ctx.db,
      meetingId,
      { ...dates, themeId, details: optionalText(details) },
      bookId
    );
    invalidateMeetings(ctx, bookClubId);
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
    invalidateMeetings(ctx, bookClubId);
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
    await meetings.updateBookOptionMetadata(
      ctx.db,
      bookOptionId,
      optionalText(description),
      pageCount
    );
    ctx.invalidate(keys.clubMeetings(meeting.bookClubId));
  }
);

/** Pick the meeting's book from its options (admins only). */
export const finalizeMeeting = implement(
  contract.finalizeMeeting,
  "Failed to finalize meeting",
  async (ctx, { meetingId, selectedBookId }) => {
    const meeting = await meetings.getMeetingContext(ctx.db, meetingId);
    await requireAdmin(
      ctx.db,
      meeting.bookClubId,
      ctx.userId,
      "Only admins can finalize meetings"
    );
    await meetings.finalizeMeeting(ctx.db, meeting, selectedBookId, ctx.userId);
    invalidateMeetings(ctx, meeting.bookClubId);
  }
);
