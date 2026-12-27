/**
 * Suggested values for a new meeting's form, from the club's history: the
 * next meeting at the club's usual cadence and time, with deadlines the same
 * number of days before it as the last time there were any. Works in local time, so call it in
 * the browser.
 */
import {
  splitDateTimeInput,
  toDateInput,
  toDateTimeInput,
} from "./datetime-input";

export interface PastMeetingSchedule {
  meetingDate: string;
  nominationDeadline: string | null;
  votingDeadline: string | null;
}

/** Form values as local "YYYY-MM-DDTHH:mm" strings; blank when unknown. */
export interface MeetingScheduleDefaults {
  meetingDate: string;
  nominationDeadline: string;
  votingDeadline: string;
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

/**
 * @param meetings the club's meetings, newest first
 */
export function suggestMeetingSchedule(
  meetings: readonly PastMeetingSchedule[],
  now: Date = new Date()
): MeetingScheduleDefaults {
  const blank = {
    meetingDate: "",
    nominationDeadline: "",
    votingDeadline: "",
  };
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

  // A deadline the same number of days before as last time, at the same time.
  // Meetings without a vote, whose book was already decided, have none.
  const voted = meetings.find((m) => m.nominationDeadline ?? m.votingDeadline);
  const deadline = (iso: string | null | undefined): string => {
    if (!voted || !iso) return "";
    const last = new Date(iso);
    const daysBefore = calendarDaysBetween(last, new Date(voted.meetingDate));
    const shifted = shiftDays(next, -daysBefore, last);
    return shifted > now ? toDateTimeInput(shifted.toISOString()) : "";
  };

  const votingDeadline = deadline(voted?.votingDeadline);
  const nominationDeadline =
    deadline(voted?.nominationDeadline) ||
    (votingDeadline &&
      toDateTimeInput(nominationDeadlineFor(votingDeadline, now)));

  return {
    meetingDate: `${toDateInput(next)}T${meetingTime}`,
    nominationDeadline,
    votingDeadline,
    meetingTime,
  };
}
