/**
 * Pure rules for where a meeting is in its lifecycle. The single source of
 * truth for the server actions, pages and the club home page; the database
 * functions re-check the voting window atomically.
 *
 * Deadline instants are inclusive: a nomination or vote submitted exactly at
 * the deadline is still accepted.
 */

export interface MeetingSchedule {
  isFinalized: boolean | null;
  nominationDeadline: string | null;
  votingDeadline: string | null;
}

/**
 * - `nominating`: not finalized and the nomination deadline (if any) hasn't passed
 * - `voting`: nominations closed and the voting deadline (if any) hasn't passed
 * - `awaiting_finalization`: both deadlines passed but no book was picked yet
 * - `finalized`: a book was selected
 */
export type MeetingPhase =
  "nominating" | "voting" | "awaiting_finalization" | "finalized";

function hasPassed(deadline: string | null, now: Date): boolean {
  return deadline !== null && now.getTime() > new Date(deadline).getTime();
}

export function isNominationClosed(
  meeting: Pick<MeetingSchedule, "isFinalized" | "nominationDeadline">,
  now: Date = new Date()
): boolean {
  return !!meeting.isFinalized || hasPassed(meeting.nominationDeadline, now);
}

export function isVotingClosed(
  meeting: Pick<MeetingSchedule, "isFinalized" | "votingDeadline">,
  now: Date = new Date()
): boolean {
  return !!meeting.isFinalized || hasPassed(meeting.votingDeadline, now);
}

export function getMeetingPhase(
  meeting: MeetingSchedule,
  now: Date = new Date()
): MeetingPhase {
  if (meeting.isFinalized) return "finalized";
  if (!isNominationClosed(meeting, now)) return "nominating";
  if (!isVotingClosed(meeting, now)) return "voting";
  return "awaiting_finalization";
}

/** Shown by a meeting's form when it has a voting deadline alone. */
export const NOMINATION_DEADLINE_REQUIRED =
  "Add a nomination deadline. Voting opens when nominations close.";

/** What a meeting's status reads as, wherever it shows. */
export const MEETING_PHASE_LABELS: Record<MeetingPhase, string> = {
  nominating: "Nominations open",
  voting: "Voting open",
  awaiting_finalization: "Voting closed",
  finalized: "Finalized",
};

/** What the club home offers to do about a meeting, by phase. */
export const UP_NEXT_ACTIONS: Record<MeetingPhase, string> = {
  nominating: "Nominate a book",
  voting: "Vote on the book",
  awaiting_finalization: "See the results",
  finalized: "View meeting",
};

/**
 * Shown by a meeting whose nominations closed with no book: nothing to vote
 * on, until an admin reopens them.
 */
export function noNominationsNote(canManage: boolean) {
  return {
    title: "No books nominated",
    description: canManage
      ? "To reopen nominations, edit the meeting and move its deadlines."
      : "Nominations closed before anyone put a book forward.",
  };
}

/**
 * The next step's deadline for the club home: when nominations or voting
 * close (`at`, to format in the viewer's time zone), or that the club is
 * waiting on an admin. Null when there's nothing to wait for.
 */
export function upNextDeadline(
  meeting: MeetingSchedule,
  now: Date = new Date()
): { label: string; at: string | null } | null {
  switch (getMeetingPhase(meeting, now)) {
    case "nominating":
      return meeting.nominationDeadline
        ? { label: "Nominations close", at: meeting.nominationDeadline }
        : null;
    case "voting":
      return meeting.votingDeadline
        ? { label: "Voting closes", at: meeting.votingDeadline }
        : null;
    case "awaiting_finalization":
      return { label: "Waiting for an admin to pick the book", at: null };
    case "finalized":
      return null;
  }
}

/** Meetings have no end time, so every one is taken to last this long. */
export const MEETING_DURATION_MINUTES = 120;

/** Whether a meeting has ended. One under way hasn't. */
export function isMeetingOver(
  { meetingDate }: { meetingDate: string },
  now: Date = new Date()
): boolean {
  const start = new Date(meetingDate).getTime();
  return start + MEETING_DURATION_MINUTES * 60_000 <= now.getTime();
}

/**
 * Whether an edit moves a meeting that was still ahead to another time that
 * is. Compared to the minute, since the forms drop seconds.
 */
export function isMeetingMoved(
  from: string,
  to: string,
  now: Date = new Date()
): boolean {
  const minute = (date: string) => Math.floor(Date.parse(date) / 60_000);
  return (
    minute(from) !== minute(to) &&
    !isMeetingOver({ meetingDate: from }, now) &&
    !isMeetingOver({ meetingDate: to }, now)
  );
}

/**
 * A club's schedule: meetings that aren't over yet, soonest first, then past
 * meetings, most recent first. A meeting under way still counts as upcoming,
 * so members can find it (and its host's note) on the night.
 */
export function splitMeetingTimeline<T extends { meetingDate: string }>(
  meetings: readonly T[],
  now: Date = new Date()
): { upcoming: T[]; past: T[] } {
  const time = (m: T) => new Date(m.meetingDate).getTime();
  const isOver = (m: T) => isMeetingOver(m, now);
  return {
    upcoming: meetings
      .filter((m) => !isOver(m))
      .sort((a, b) => time(a) - time(b)),
    past: meetings.filter(isOver).sort((a, b) => time(b) - time(a)),
  };
}

/** Later meetings the club home lists; the Schedule page has them all. */
const MAX_LATER = 3;

export interface ClubHomeMeetings<T> {
  /** The soonest meeting that isn't over, whether or not it has a book. */
  next: T | null;
  /**
   * Smaller rows under it: the last meeting if its book was never recorded,
   * then the next few after `next`, plus any others open for voting.
   */
  others: T[];
  /** The last meeting with a book, unless `next` already has one to show. */
  lastRead: T | null;
}

/** What an `others` row offers, before "for February 9". */
export function otherMeetingAction(
  meeting: MeetingSchedule & { selectedBook: { title: string } | null },
  now: Date = new Date()
): string {
  return meeting.selectedBook
    ? `Read ${meeting.selectedBook.title}`
    : UP_NEXT_ACTIONS[getMeetingPhase(meeting, now)];
}

/**
 * Which meetings a club's home shows, and as what. Decided together so its
 * parts can't disagree: no meeting shows twice, and `next` is null only when
 * nothing is scheduled.
 */
export function clubHomeMeetings<
  T extends MeetingSchedule & {
    meetingDate: string;
    selectedBook: object | null;
  },
>(meetings: readonly T[], now: Date = new Date()): ClubHomeMeetings<T> {
  const { upcoming, past } = splitMeetingTimeline(meetings, now);
  const [next = null, ...later] = upcoming;
  const phase = (m: T) => getMeetingPhase(m, now);
  const unrecorded = past
    .slice(0, 1)
    .filter((m) => phase(m) === "awaiting_finalization");
  const listed = later
    // Finalized without a book: it was deleted, so there's nothing to say.
    .filter((m) => !m.isFinalized || m.selectedBook)
    .filter((m, i) => i < MAX_LATER || phase(m) === "voting");
  return {
    next,
    others: [...unrecorded, ...listed],
    lastRead: next?.selectedBook
      ? null
      : (past.find((m) => m.selectedBook) ?? null),
  };
}
