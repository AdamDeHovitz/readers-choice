import { z } from "zod";
import { NOMINATION_NOTE_MAX_LENGTH } from "@readers-choice/core/nomination-note";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { book, pickedBook, rowId } from "./schemas";

/** One meeting as a club's home and schedule show it. */
const clubMeeting = z.object({
  id: z.string(),
  meetingDate: z.string(),
  nominationDeadline: z.string().nullable(),
  votingDeadline: z.string().nullable(),
  isFinalized: z.boolean(),
  /** Plain text from the host (never HTML). */
  details: z.string().nullable(),
  theme: z.object({ id: z.string(), name: z.string() }).nullable(),
  selectedBook: book.nullable(),
  /** Books put forward so far. */
  nominationCount: z.number().int(),
});
export type ClubMeeting = z.output<typeof clubMeeting>;

/**
 * A club's meetings, newest first, for its home and schedule screens.
 * Members only. `canSchedule` is whether the viewer may add meetings.
 */
export const listClubMeetings = defineContract({
  name: "meetings.list",
  kind: "query",
  description:
    "List a club's meetings, newest first, with dates, deadlines, theme, the chosen book, how many books are nominated and whether each is finalized, and how many members the club has. Club members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({
    club: z.object({
      id: z.string(),
      name: z.string(),
      memberCount: z.number().int(),
    }),
    canSchedule: z.boolean(),
    meetings: z.array(clubMeeting),
  }),
  cacheKey: ({ bookClubId }) => keys.clubMeetings(bookClubId),
});

/** An ISO timestamp with its time zone, so "7pm" can't land in another zone. */
const timestamp = (field: string) =>
  z.iso.datetime({
    offset: true,
    error: (issue) =>
      issue.input
        ? `${field} must be a full timestamp with a time zone, like 2027-01-05T19:00:00-05:00`
        : `${field} is required`,
  });

const meetingDate = timestamp("Meeting date");
const nominationDeadline = timestamp("Nomination deadline").nullable();
const votingDeadline = timestamp("Voting deadline").nullable();
// The limits only stop abuse: older meetings had none, and the edit form
// sends every field back.
/** Blank or null means no theme; a name the club doesn't have creates it. */
const themeName = z
  .string()
  .max(1000, "Keep the theme name under 1,000 characters")
  .nullable();
/** Plain text for members. Blank or null means none. */
const details = z
  .string()
  .max(50_000, "Keep the details under 50,000 characters")
  .nullable();

export const createMeeting = defineContract({
  name: "meetings.create",
  kind: "mutation",
  description:
    "Schedule an upcoming club meeting, optionally with a theme (by name; a new name creates the theme), details for members, and nomination and voting deadlines. Voting opens when nominations close, so with only a voting deadline, nominations are set to close about halfway to it. Dates are ISO timestamps with a time zone. If the club already knows what it's reading, pass book (from books.search) to pick it now, which skips nominations and voting. Club admins only. Returns the new meeting's id.",
  input: z.object({
    bookClubId: rowId,
    meetingDate,
    nominationDeadline: nominationDeadline.optional(),
    votingDeadline: votingDeadline.optional(),
    themeName: themeName.optional(),
    details: details.optional(),
    book: pickedBook.nullish(),
  }),
  output: z.object({ meetingId: rowId }),
});

export const logPastMeeting = defineContract({
  name: "meetings.logPast",
  kind: "mutation",
  description:
    "Record a meeting that already happened, with the book the club read. Club admins only. Returns the new meeting's id.",
  input: z.object({
    bookClubId: rowId,
    meetingDate,
    themeName: themeName.optional(),
    details: details.optional(),
    book: pickedBook,
  }),
  output: z.object({ meetingId: rowId }),
});

/**
 * Whether picking a book, or moving the meeting, tells members' phones. Apps
 * from before the choice leave it out, which means yes.
 */
const notifyClub = z.boolean().default(true);

export const updateMeeting = defineContract({
  name: "meetings.update",
  kind: "mutation",
  description:
    "Replace a meeting's date, deadlines, theme and details; null clears a field. Voting opens when nominations close, so until a book is picked, a voting deadline needs a nomination deadline: with null, the meeting keeps the one it has if that's before the voting deadline, or else gets one about halfway to it. Pass newBook only to set or change the selected book; if none was picked yet, that closes nominations and voting. Setting the first book, or moving an upcoming meeting, notifies the club unless notifyClub is false. Club admins only.",
  // Every field is required, so leaving one out can't silently clear it.
  input: z.object({
    meetingId: rowId,
    meetingDate,
    nominationDeadline,
    votingDeadline,
    themeName,
    details,
    newBook: pickedBook.nullish(),
    notifyClub,
  }),
  output: z.void(),
});

export const deleteMeeting = defineContract({
  name: "meetings.delete",
  kind: "mutation",
  description:
    "Permanently delete a meeting with its nominations and votes. Club admins only.",
  input: z.object({ meetingId: rowId }),
  output: z.void(),
});

const PAGE_COUNT = "Page count must be a positive whole number";

export const updateBookOption = defineContract({
  name: "meetings.updateBookOption",
  kind: "mutation",
  description:
    "Set the description and page count shown for a nominated book; null clears one. Club admins only.",
  input: z.object({
    bookOptionId: rowId,
    description: z.string().nullable(),
    pageCount: z
      .number(PAGE_COUNT)
      .int(PAGE_COUNT)
      .positive(PAGE_COUNT)
      .nullable(),
  }),
  output: z.void(),
});

export const finalizeMeeting = defineContract({
  name: "meetings.finalize",
  kind: "mutation",
  description:
    "Pick the meeting's book from its nominations, which closes voting, and notifies the club unless notifyClub is false. Club admins only.",
  input: z.object({ meetingId: rowId, selectedBookId: rowId, notifyClub }),
  output: z.void(),
});

/** A book nominated for a meeting. */
const nomination = z.object({
  id: z.string(),
  /** With any description and page count an admin set for this meeting. */
  book,
  /** Whether the viewer nominated it. */
  isViewerNomination: z.boolean(),
  /** For club admins only: nominations are anonymous to other members. */
  nominatorName: z.string().nullable(),
  /** Plain text from the nominator (never HTML). */
  nominationNote: z.string().nullable(),
  /** Approval votes, or null until voting closes. */
  voteCount: z.number().int().nullable(),
  /** Whether the viewer's approval ballot includes it. */
  userHasVoted: z.boolean(),
});
export type Nomination = z.output<typeof nomination>;

const votingMethod = z.enum(["approval", "ranked"]);

export const getMeeting = defineContract({
  name: "meetings.get",
  kind: "query",
  description:
    "Show one meeting: its dates, theme, host's note, nominated books and the user's own ballot. Vote counts stay null until voting closes. Club members only.",
  input: z.object({ meetingId: rowId }),
  output: z.object({
    id: z.string(),
    club: z.object({ id: z.string(), name: z.string() }),
    meetingDate: z.string(),
    nominationDeadline: z.string().nullable(),
    votingDeadline: z.string().nullable(),
    isFinalized: z.boolean(),
    /** Plain text from the host (never HTML). */
    details: z.string().nullable(),
    theme: z.object({ id: z.string(), name: z.string() }).nullable(),
    selectedBook: book.nullable(),
    nominations: z.array(nomination),
    /** The viewer's ballot. `method` is null until they choose one. */
    ballot: z.object({
      method: votingMethod.nullable(),
      /** Nomination ids, best first. */
      ranking: z.array(z.string()),
    }),
    /** Whether the viewer may edit, delete and pick the book. */
    canManage: z.boolean(),
    /** Whether the club hears when a meeting moves: its admins can turn it off. */
    notifiesMoves: z.boolean(),
  }),
  cacheKey: ({ meetingId }) => keys.meeting(meetingId),
});
export type Meeting = z.output<typeof getMeeting.output>;

const count = z.number().int();
const eliminationReason = z.enum([
  "lowest_support",
  "tiebreaker_head_to_head",
  "tiebreaker_ballot_mentions",
  "tiebreaker_approval",
  "tiebreaker_random",
]);
const votingResults = z.object({
  winner: z
    .object({
      bookOptionId: z.string(),
      bookTitle: z.string(),
      finalSupport: count,
      wonInRound: count,
    })
    .nullable(),
  rounds: z.array(
    z.object({
      round: count,
      bookSupport: z.array(
        z.object({ bookOptionId: z.string(), support: count })
      ),
      eliminated: z
        .object({ bookOptionId: z.string(), reason: eliminationReason })
        .nullable(),
      transfers: z.array(
        z.object({
          fromBookOptionId: z.string(),
          toBookOptionId: z.string(),
          count,
        })
      ),
      exhaustedVoters: count,
      activeVoters: count,
      majorityThreshold: count,
      winner: z.string().nullable(),
      winnerTiebreak: eliminationReason.exclude(["lowest_support"]).nullable(),
    })
  ),
  voterBreakdown: z.object({
    approvalVoters: count,
    rankedVoters: count,
    totalVoters: count,
  }),
  bookDetails: z.array(
    z.object({
      bookOptionId: z.string(),
      bookId: z.string(),
      title: z.string(),
      author: z.string(),
      coverUrl: z.string().nullable(),
    })
  ),
  /** The tie-breaking rules this meeting is counted with. */
  tallyRules: z.union([z.literal(1), z.literal(2)]),
});
export type VotingResults = z.output<typeof votingResults>;

export const getMeetingResults = defineContract({
  name: "meetings.results",
  kind: "query",
  description:
    "Show a meeting's vote count, round by round. Null when there's nothing to show: no nominations, or voting is still open and the user isn't a club admin. Club members only.",
  input: z.object({ meetingId: rowId }),
  output: z.object({ results: votingResults.nullable() }),
  cacheKey: ({ meetingId }) => keys.meetingResults(meetingId),
});

export const setVote = defineContract({
  name: "meetings.setVote",
  kind: "mutation",
  description:
    "Vote for a nominated book, or take the vote back, on the user's approval ballot. They can vote for as many books as they like. Refused if they rank books in this meeting: use meetings.saveRanking, or switch with meetings.setVotingMethod. Only while voting is open.",
  input: z.object({ bookOptionId: rowId, voted: z.boolean() }),
  output: z.void(),
});

export const setVotingMethod = defineContract({
  name: "meetings.setVotingMethod",
  kind: "mutation",
  description:
    "Choose how the user votes in a meeting: approval (vote for any number of books) or ranked (put them in order). Switching clears the votes they cast the other way.",
  input: z.object({ meetingId: rowId, method: votingMethod }),
  output: z.void(),
});

export const saveRanking = defineContract({
  name: "meetings.saveRanking",
  kind: "mutation",
  description:
    "Replace the user's ranked ballot for a meeting: nomination ids, best first. Leave out books they don't want. Switches them to ranked voting, which drops any approval votes they cast. Only while voting is open.",
  input: z.object({ meetingId: rowId, ranking: z.array(rowId).max(500) }),
  output: z.void(),
});

/** Blank or null means no note. */
const nominationNote = z
  .string()
  .trim()
  .max(
    NOMINATION_NOTE_MAX_LENGTH,
    `Nomination note must be ${NOMINATION_NOTE_MAX_LENGTH} characters or fewer`
  )
  .nullable()
  .transform((note) => note || null);

export const nominateBook = defineContract({
  name: "meetings.nominate",
  kind: "mutation",
  description:
    "Nominate a book from books.search for a meeting, with an optional note saying why. Only while nominations are open.",
  input: z.object({
    meetingId: rowId,
    book: pickedBook,
    note: nominationNote.optional(),
  }),
  output: z.void(),
});

export const updateNominationNote = defineContract({
  name: "meetings.updateNominationNote",
  kind: "mutation",
  description:
    "Change the note on the user's own nomination; null clears it. Only while nominations are open.",
  input: z.object({ bookOptionId: rowId, note: nominationNote }),
  output: z.void(),
});
