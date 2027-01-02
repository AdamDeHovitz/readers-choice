/**
 * Suggested values for a new meeting's form, from the club's history: the
 * next meeting at the club's usual cadence and time, with deadlines the same
 * number of days before it as the last time there were any. A club without
 * that history gets deadlines once its meeting has a date. Works in local
 * time, so call it in the browser.
 */
import {
  splitDateTimeInput,
  toDateInput,
  toDateTimeInput,
} from "./datetime-input";
import { isNominationClosed, isVotingClosed } from "./meeting-schedule";

export interface PastMeetingSchedule {
  meetingDate: string;
  nominationDeadline: string | null;
  votingDeadline: string | null;
}

/** Form values as local "YYYY-MM-DDTHH:mm" strings; blank when unknown. */
interface Deadlines {
  nominationDeadline: string;
  votingDeadline: string;
}

export interface MeetingScheduleDefaults extends Deadlines {
  meetingDate: string;
  /** "HH:mm" to use when someone picks a meeting date. */
  meetingTime: string;
}

export const DEFAULT_MEETING_TIME = "19:00";

/** Gaps outside this range look like one-offs, not a cadence. */
const MIN_CADENCE_DAYS = 7;
const MAX_CADENCE_DAYS = 92;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Whole calendar days from `a` to `b` in local time (DST-safe). */
function calendarDaysBetween(a: Date, b: Date): number {
  const utc = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc(b) - utc(a)) / DAY_MS);
}

/** Same local time of day as `time`, `days` calendar days after `date`. */
function shiftDays(date: Date, days: number, time: Date = date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    time.getHours(),
    time.getMinutes()
  );
}

/**
 * When nominations close if only a voting deadline is known: about halfway
 * there, a whole number of days before it when there's room. That's the same
 * time of day where this runs; the server runs in UTC, so there it's an hour
 * off when the club's clocks change in between. Voting that's already over
 * leaves no time to nominate.
 *
 * To the minute, like the forms: saving a meeting again must not move its
 * deadline, since reminders go out once per exact time.
 */
export function nominationDeadlineFor(
  votingDeadline: string,
  now: Date = new Date()
): string {
  const closes = new Date(votingDeadline);
  const half = (closes.getTime() - now.getTime()) / 2;
  const days = Math.floor(half / DAY_MS);
  if (days > 0) return shiftDays(closes, -days).toISOString();
  const at = half > 0 ? now.getTime() + half : closes.getTime();
  return new Date(Math.floor(at / MINUTE_MS) * MINUTE_MS).toISOString();
}

/**
 * Deadlines that let voting open. It opens when nominations close, so a
 * voting deadline alone would leave a meeting taking nominations forever.
 *
 * @param stored the meeting's nomination deadline so far. Kept if it still
 * leaves time to vote, so saving again doesn't move it or reopen nominations.
 */
export function withNominationDeadline<
  T extends {
    nominationDeadline: string | null;
    votingDeadline: string | null;
  },
>(deadlines: T, stored: string | null, now: Date = new Date()): T {
  const { nominationDeadline, votingDeadline } = deadlines;
  if (nominationDeadline || !votingDeadline) return deadlines;
  const keep = stored && Date.parse(stored) < Date.parse(votingDeadline);
  return {
    ...deadlines,
    nominationDeadline: keep
      ? stored
      : nominationDeadlineFor(votingDeadline, now),
  };
}

const NO_DEADLINES: Deadlines = { nominationDeadline: "", votingDeadline: "" };

/** Reminders go out a day and an hour before a deadline, so not at midnight. */
const DEADLINE_TIME = "21:00";

/** Closer than this, there's no time to nominate, vote and read. */
const MIN_VOTE_LEAD_DAYS = 3;
/** However far off the meeting is, the vote stays close enough to matter. */
const MAX_VOTING_DAYS = 14;

/**
 * Deadlines for a club that hasn't set any before: about a third of the time
 * until the meeting to choose the book, and the rest to read it. Two thirds
 * of the choosing is for nominations.
 */
function firstDeadlines(meetingDate: Date, now: Date): Deadlines {
  const days = calendarDaysBetween(now, meetingDate);
  if (days < MIN_VOTE_LEAD_DAYS) return NO_DEADLINES;
  const votingDays = Math.min(
    Math.max(Math.round(days / 3), 2),
    MAX_VOTING_DAYS
  );
  const nominationDays = Math.round((votingDays * 2) / 3);
  const inDays = (n: number) =>
    `${toDateInput(shiftDays(now, n))}T${DEADLINE_TIME}`;
  return {
    // Two days in all leaves one for each.
    nominationDeadline: inDays(Math.min(nominationDays, votingDays - 1)),
    votingDeadline: inDays(votingDays),
  };
}

/**
 * Deadlines the same number of days before the meeting as the club's last
 * vote, at the same times. Null without one, or if they'd have passed or fall
 * after the meeting.
 */
function usualDeadlines(
  meetingDate: Date,
  meetings: readonly PastMeetingSchedule[],
  now: Date
): Deadlines | null {
  // Meetings without a vote, whose book was already decided, have none.
  const voted = meetings.find((m) => m.nominationDeadline ?? m.votingDeadline);
  if (!voted) return null;
  const deadline = (iso: string | null): string => {
    if (!iso) return "";
    const last = new Date(iso);
    const daysBefore = calendarDaysBetween(last, new Date(voted.meetingDate));
    const shifted = shiftDays(meetingDate, -daysBefore, last);
    return shifted > now && shifted <= meetingDate
      ? toDateTimeInput(shifted.toISOString())
      : "";
  };

  const votingDeadline = deadline(voted.votingDeadline);
  if (voted.votingDeadline && !votingDeadline) return null;
  const nominationDeadline =
    deadline(voted.nominationDeadline) ||
    (votingDeadline &&
      toDateTimeInput(nominationDeadlineFor(votingDeadline, now)));
  return nominationDeadline ? { nominationDeadline, votingDeadline } : null;
}

/**
 * Deadlines to suggest for a meeting on `meetingDate` (local, or blank for
 * none yet). Without any, a meeting sends no reminders and never opens voting.
 */
function suggestDeadlines(
  meetingDate: string,
  meetings: readonly PastMeetingSchedule[],
  now: Date
): Deadlines {
  if (!meetingDate) return NO_DEADLINES;
  const date = new Date(meetingDate);
  return usualDeadlines(date, meetings, now) ?? firstDeadlines(date, now);
}

/**
 * A form with its meeting date changed. Deadlines follow the date until
 * someone changes or clears one; from then on both stay as they are.
 */
function followDate<T extends Deadlines & { meetingDate: string }>(
  form: T,
  meetingDate: string,
  suggest: (meetingDate: string) => Deadlines
): T {
  const suggested = suggest(form.meetingDate);
  const untouched =
    form.nominationDeadline === suggested.nominationDeadline &&
    form.votingDeadline === suggested.votingDeadline;
  return { ...form, meetingDate, ...(untouched && suggest(meetingDate)) };
}

/**
 * A new meeting's form with its date changed.
 *
 * @param now when the form opened: the suggestions it has are from then.
 */
export function withMeetingDate<T extends Deadlines & { meetingDate: string }>(
  form: T,
  meetingDate: string,
  meetings: readonly PastMeetingSchedule[],
  now: Date
): T {
  return followDate(form, meetingDate, (date) =>
    suggestDeadlines(date, meetings, now)
  );
}

/** A scheduled meeting as its form opens it. */
export function toScheduleInput(
  meeting: PastMeetingSchedule
): Deadlines & { meetingDate: string } {
  const input = (iso: string | null) => (iso ? toDateTimeInput(iso) : "");
  return {
    meetingDate: input(meeting.meetingDate),
    nominationDeadline: input(meeting.nominationDeadline),
    votingDeadline: input(meeting.votingDeadline),
  };
}

/**
 * Deadlines for a meeting moved to `meetingDate`: as long before it as they
 * were, or else like a new meeting's. Only the ones it has move, and only
 * while they're ahead: a vote that's over isn't reopened. They stay put when
 * the new date leaves no time for a vote.
 */
function movedDeadlines(
  meeting: PastMeetingSchedule & { isFinalized: boolean },
  meetingDate: string,
  now: Date
): Deadlines {
  const { meetingDate: storedDate, ...stored } = toScheduleInput(meeting);
  const { nominationDeadline, votingDeadline } = stored;
  if (!nominationDeadline && !votingDeadline) return stored;
  if (meetingDate === storedDate || isVotingClosed(meeting, now)) return stored;

  const suggested = suggestDeadlines(meetingDate, [meeting], now);
  if (!suggested.nominationDeadline) return stored;
  return {
    nominationDeadline: isNominationClosed(meeting, now)
      ? nominationDeadline
      : suggested.nominationDeadline,
    votingDeadline: votingDeadline && suggested.votingDeadline,
  };
}

/**
 * A scheduled meeting's form with its date changed.
 *
 * @param now when the form opened, as in `withMeetingDate`.
 */
export function withMovedDate<T extends Deadlines & { meetingDate: string }>(
  form: T,
  meetingDate: string,
  meeting: PastMeetingSchedule & { isFinalized: boolean },
  now: Date
): T {
  return followDate(form, meetingDate, (date) =>
    movedDeadlines(meeting, date, now)
  );
}

/** Whether a form's vote would still be open when its meeting starts. */
export function votesTooLate({
  meetingDate,
  votingDeadline,
}: {
  meetingDate: string;
  votingDeadline: string;
}): boolean {
  // Both are "YYYY-MM-DDTHH:mm", which sort by time.
  return !!meetingDate && votingDeadline > meetingDate;
}

/**
 * @param meetings the club's meetings, newest first
 */
export function suggestMeetingSchedule(
  meetings: readonly PastMeetingSchedule[],
  now: Date = new Date()
): MeetingScheduleDefaults {
  const blank = { meetingDate: "", ...NO_DEADLINES };
  const [latest, previous] = meetings;
  if (!latest) return { ...blank, meetingTime: DEFAULT_MEETING_TIME };

  const latestDate = new Date(latest.meetingDate);
  const meetingTime = splitDateTimeInput(
    toDateTimeInput(latest.meetingDate)
  ).time;
  if (!previous) return { ...blank, meetingTime };

  const cadence = calendarDaysBetween(
    new Date(previous.meetingDate),
    latestDate
  );
  if (cadence < MIN_CADENCE_DAYS || cadence > MAX_CADENCE_DAYS) {
    return { ...blank, meetingTime };
  }

  // The first meeting on the cadence after both the latest one and today.
  const periods = Math.max(
    1,
    Math.ceil(calendarDaysBetween(latestDate, now) / cadence)
  );
  let next = shiftDays(latestDate, periods * cadence);
  if (next <= now) next = shiftDays(next, cadence);

  const meetingDate = `${toDateInput(next)}T${meetingTime}`;
  return {
    meetingDate,
    ...suggestDeadlines(meetingDate, meetings, now),
    meetingTime,
  };
}
