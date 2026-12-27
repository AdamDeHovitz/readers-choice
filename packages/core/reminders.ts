import {
  getMeetingPhase,
  isMeetingOver,
  type MeetingSchedule,
} from "./meeting-schedule";
import type { ClubNotificationGroup, NotificationKind } from "./notifications";

/**
 * Pure rules for which reminders a meeting has due. Something asks every few
 * minutes (apps/web/server/notifications/reminders.ts), and records what it
 * sent so that asking again is harmless.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** When in the evening meeting reminders go out, in the reader's own time. */
const REMINDER_HOUR = 18;

interface ReminderRule {
  /** The club's switch for it. Null for what only admins get. */
  club: ClubNotificationGroup | null;
  /**
   * How late it may still go out, after an outage. Past this it would be
   * wrong ("tomorrow") or no use.
   */
  usefulFor: number;
}

export const REMINDERS = {
  nominationsClosingDay: { club: "nominations", usefulFor: 3 * HOUR },
  nominationsClosingHour: { club: "nominations", usefulFor: 30 * MINUTE },
  votingOpen: { club: "voting", usefulFor: 6 * HOUR },
  votingClosingDay: { club: "voting", usefulFor: 3 * HOUR },
  votingClosingHour: { club: "voting", usefulFor: 30 * MINUTE },
  /** For admins, who confirm the book. */
  votingClosed: { club: null, usefulFor: DAY },
  // Both leave before midnight: 6pm and five hours.
  meetingWeek: { club: "meetings", usefulFor: 5 * HOUR },
  meetingTomorrow: { club: "meetings", usefulFor: 5 * HOUR },
} as const satisfies Partial<Record<NotificationKind, ReminderRule>>;

export type ReminderKind = keyof typeof REMINDERS;

/** How far from now a date can be and still have a reminder due. */
export const REMINDER_WINDOW = { back: DAY, ahead: 8 * DAY };

export interface ReminderMeeting extends MeetingSchedule {
  meetingDate: string;
  createdAt: string;
}

export interface DueReminder {
  kind: ReminderKind;
  /**
   * The date it's about. Moving a deadline or a meeting makes it a different
   * reminder, so people hear about the new date too. Moving it back to a date they
   * already heard about doesn't.
   */
  target: string;
}

/**
 * The reminders someone in `timeZone` should have by now, and that are still
 * worth sending. Without a time zone, meeting reminders go out exactly a week
 * and a day before the meeting starts: for an evening meeting, about the same.
 */
export function dueReminders(
  meeting: ReminderMeeting,
  timeZone: string | null,
  now: Date = new Date()
): DueReminder[] {
  if (isMeetingOver(meeting, now)) return [];

  const due: DueReminder[] = [];
  const created = Date.parse(meeting.createdAt);
  /**
   * `at` is when to send it, and `since` when it began to make sense. One
   * that should have gone out before that is skipped: nominations open for
   * half a day don't close "in a day".
   */
  const add = (
    kind: ReminderKind,
    target: string,
    { at, since }: { at: number; since: number }
  ) => {
    const late = now.getTime() - at;
    if (at >= since && late >= 0 && late < REMINDERS[kind].usefulFor) {
      due.push({ kind, target });
    }
  };

  const { nominationDeadline, votingDeadline, meetingDate } = meeting;
  const phase = getMeetingPhase(meeting, now);
  if (phase === "nominating" && nominationDeadline) {
    const closes = Date.parse(nominationDeadline);
    const since = created;
    add("nominationsClosingDay", nominationDeadline, {
      at: closes - DAY,
      since,
    });
    add("nominationsClosingHour", nominationDeadline, {
      at: closes - HOUR,
      since,
    });
  }
  if (phase === "voting" && nominationDeadline) {
    const opened = Date.parse(nominationDeadline);
    add("votingOpen", nominationDeadline, { at: opened, since: created });
    if (votingDeadline) {
      const closes = Date.parse(votingDeadline);
      const since = Math.max(opened, created);
      add("votingClosingDay", votingDeadline, { at: closes - DAY, since });
      add("votingClosingHour", votingDeadline, { at: closes - HOUR, since });
    }
  }
  if (phase === "awaiting_finalization" && votingDeadline) {
    const closed = Date.parse(votingDeadline);
    add("votingClosed", votingDeadline, { at: closed, since: created });
  }

  const starts = Date.parse(meetingDate);
  if (now.getTime() < starts) {
    // "In a week" is no news about a meeting set less than a week ahead.
    if (created <= starts - 7 * DAY) {
      add("meetingWeek", meetingDate, {
        at: eveningBefore(meetingDate, 7, timeZone),
        since: created,
      });
    }
    add("meetingTomorrow", meetingDate, {
      at: eveningBefore(meetingDate, 1, timeZone),
      since: created,
    });
  }
  return due;
}

/** REMINDER_HOUR on the day `days` before a date, on the reader's calendar. */
function eveningBefore(
  iso: string,
  days: number,
  timeZone: string | null
): number {
  const instant = Date.parse(iso);
  if (!timeZone) return instant - days * DAY;
  const local = new Date(wallClock(instant, timeZone));
  const evening = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() - days,
    REMINDER_HOUR
  );
  // The zone's offset that evening. Asking twice settles it when the clocks
  // change in between.
  let at = evening;
  for (let i = 0; i < 2; i++) at = evening - (wallClock(at, timeZone) - at);
  return at;
}

/** What a clock in the zone shows at an instant, as if that were UTC. */
function wallClock(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)])
  );
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
}
