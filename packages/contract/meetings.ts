import { z } from "zod";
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
    "List a club's meetings, newest first, with dates, deadlines, theme, the chosen book and whether each is finalized. Club members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({
    club: z.object({ id: z.string(), name: z.string() }),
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
    "Schedule an upcoming club meeting, optionally with a theme (by name; a new name creates the theme), details for members, and nomination and voting deadlines. Dates are ISO timestamps with a time zone. Club admins only. Returns the new meeting's id.",
  input: z.object({
    bookClubId: rowId,
    meetingDate,
    nominationDeadline: nominationDeadline.optional(),
    votingDeadline: votingDeadline.optional(),
    themeName: themeName.optional(),
    details: details.optional(),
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

export const updateMeeting = defineContract({
  name: "meetings.update",
  kind: "mutation",
  description:
    "Replace a meeting's date, deadlines, theme and details; null clears a field. Pass newBook only to change the selected book. Club admins only.",
  // Every field is required, so leaving one out can't silently clear it.
  input: z.object({
    meetingId: rowId,
    meetingDate,
    nominationDeadline,
    votingDeadline,
    themeName,
    details,
    newBook: pickedBook.nullish(),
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
    "Pick the meeting's book from its nominations, which closes voting. Club admins only.",
  input: z.object({ meetingId: rowId, selectedBookId: rowId }),
  output: z.void(),
});
