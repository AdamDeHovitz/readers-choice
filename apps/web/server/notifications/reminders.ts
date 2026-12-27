import "server-only";
import { formatDate } from "@readers-choice/core/date-format";
import { MEETING_DURATION_MINUTES } from "@readers-choice/core/meeting-schedule";
import {
  dueReminders,
  REMINDER_WINDOW,
  REMINDERS,
  type ReminderKind,
} from "@readers-choice/core/reminders";
import type { Db } from "../db";
import { tallyMeeting } from "../voting";
import { getLatestTimeZones } from "./devices";
import type { Notification } from "./events";
import { sendNotification } from "./send";

type Meeting = Awaited<ReturnType<typeof findMeetings>>[number];

interface Reminder {
  meeting: Meeting;
  kind: ReminderKind;
  /** The deadline or meeting date it's about. */
  target: string;
  userIds: string[];
}

/**
 * Send every reminder that's due and hasn't been sent. Safe to run again at
 * any time, or twice at once. One that fails doesn't stop the others.
 */
export async function sendDueReminders(
  db: Db,
  now = new Date()
): Promise<{ sent: number; failed: number }> {
  const meetings = await findMeetings(db, now);
  const timeZones = await getLatestTimeZones(db, [
    ...new Set(meetings.flatMap((meeting) => membersOf(meeting))),
  ]);
  const outcomes = await Promise.allSettled(
    meetings
      .flatMap((meeting) => remindersFor(meeting, timeZones, now))
      .map((reminder) => sendReminder(db, reminder))
  );
  let sent = 0;
  let failed = 0;
  for (const outcome of outcomes) {
    if (outcome.status === "fulfilled") {
      sent += outcome.value;
    } else {
      failed++;
      console.error("Sending a reminder failed:", outcome.reason);
    }
  }
  return { sent, failed };
}

/** Meetings with a date near enough for a reminder, and what was sent. */
async function findMeetings(db: Db, now: Date) {
  const from = (ms: number) =>
    `"${new Date(now.getTime() + ms).toISOString()}"`;
  const near = (column: string) =>
    `and(${column}.gt.${from(-REMINDER_WINDOW.back)},${column}.lt.${from(REMINDER_WINDOW.ahead)})`;
  const { data, error } = await db
    .from("meetings")
    .select(
      `id, meeting_date, created_at, nomination_deadline, voting_deadline,
       is_finalized, books:books!meetings_selected_book_id_fkey (title),
       book_options (id), sent_reminders (user_id, kind, target),
       book_clubs!inner (
         id, name, is_demo, notify_nominations, notify_voting, notify_meetings,
         members (user_id, is_admin)
       )`
    )
    .eq("book_clubs.is_demo", false)
    .gt(
      "meeting_date",
      new Date(now.getTime() - MEETING_DURATION_MINUTES * 60_000).toISOString()
    )
    .or(
      ["meeting_date", "nomination_deadline", "voting_deadline"]
        .map(near)
        .join(",")
    );
  if (error) throw error;
  return data;
}

/** The members a reminder is for: everyone, or only admins. */
function membersOf(meeting: Meeting, { admins = false } = {}): string[] {
  return meeting.book_clubs.members.flatMap(({ user_id, is_admin }) =>
    user_id && (is_admin || !admins) ? [user_id] : []
  );
}

/** What's due about a meeting, for members who have a phone to remind. */
function remindersFor(
  meeting: Meeting,
  timeZones: Map<string, string | null>,
  now: Date
): Reminder[] {
  const club = meeting.book_clubs;
  const clubSends = {
    nominations: club.notify_nominations,
    voting: club.notify_voting,
    meetings: club.notify_meetings,
  };
  const admins = new Set(membersOf(meeting, { admins: true }));
  const id = (userId: string, kind: string, target: string) =>
    `${userId} ${kind} ${Date.parse(target)}`;
  const sent = new Set(
    meeting.sent_reminders.map((row) => id(row.user_id, row.kind, row.target))
  );

  const byKind = new Map<ReminderKind, Reminder>();
  for (const userId of membersOf(meeting)) {
    const timeZone = timeZones.get(userId);
    if (timeZone === undefined) continue;
    const due = dueReminders(
      {
        meetingDate: meeting.meeting_date,
        createdAt: meeting.created_at ?? meeting.meeting_date,
        nominationDeadline: meeting.nomination_deadline,
        votingDeadline: meeting.voting_deadline,
        isFinalized: meeting.is_finalized,
      },
      timeZone,
      now
    );
    for (const { kind, target } of due) {
      const { club: group } = REMINDERS[kind];
      const wanted = group ? clubSends[group] : admins.has(userId);
      if (!wanted || sent.has(id(userId, kind, target))) continue;
      const reminder = byKind.get(kind) ?? {
        meeting,
        kind,
        target,
        userIds: [],
      };
      reminder.userIds.push(userId);
      byKind.set(kind, reminder);
    }
  }
  return [...byKind.values()];
}

/** Returns how many people it went to, before their own switches. */
async function sendReminder(db: Db, reminder: Reminder): Promise<number> {
  const { meeting, kind, target } = reminder;
  const news = await describeReminder(db, reminder);
  if (!news || news.userIds.length === 0) return 0;

  // Claim them, then send. If this dies in between, a reminder is lost, which
  // beats sending it again every five minutes.
  const { data: claimed, error } = await db
    .from("sent_reminders")
    .upsert(
      news.userIds.map((userId) => ({
        user_id: userId,
        meeting_id: meeting.id,
        kind,
        target,
      })),
      { ignoreDuplicates: true }
    )
    .select("user_id");
  if (error) throw error;
  if (claimed.length === 0) return 0;

  const { id: bookClubId, name: title } = meeting.book_clubs;
  await sendNotification(db, {
    kind,
    userIds: claimed.map((row) => row.user_id),
    title,
    body: news.body,
    data: { kind, bookClubId, meetingId: meeting.id },
  });
  return claimed.length;
}

/** What a reminder says, and to whom. Null when there's nothing to say. */
async function describeReminder(
  db: Db,
  { meeting, kind, target, userIds }: Reminder
): Promise<Pick<Notification, "userIds" | "body"> | null> {
  /** ": Friday, January 15 at 7:00 PM", or nothing without a time zone. */
  const when = (timeZone: string | null) =>
    timeZone ? `: ${formatDate(target, "meeting", timeZone)}` : "";

  switch (kind) {
    case "nominationsClosingDay":
      return {
        userIds,
        body: (zone) => `Nominations close in about a day${when(zone)}.`,
      };
    case "nominationsClosingHour":
      return { userIds, body: () => "Nominations close within the hour." };
    case "votingOpen": {
      if (meeting.book_options.length === 0) return null;
      const closes = meeting.voting_deadline;
      return {
        userIds,
        body: (zone) =>
          closes && zone
            ? `Voting is open until ${formatDate(closes, "meeting", zone)}.`
            : "Voting is open.",
      };
    }
    case "votingClosingDay":
    case "votingClosingHour": {
      const tally = await tallyMeeting(db, meeting.id);
      // Nothing was nominated, so there's nothing to vote on.
      if (!tally) return null;
      const voted = new Set(tally.voterIds);
      return {
        userIds: userIds.filter((userId) => !voted.has(userId)),
        body: (zone) =>
          kind === "votingClosingDay"
            ? `You haven't voted yet. Voting closes in about a day${when(zone)}.`
            : "You haven't voted yet. Voting closes within the hour.",
      };
    }
    case "votingClosed": {
      const tally = await tallyMeeting(db, meeting.id);
      const winner = tally?.results.winner?.bookTitle;
      let news =
        "Voting is closed, but nobody voted. Pick a book to tell the club.";
      if (!tally) {
        news =
          "Voting is closed, but no books were nominated. Set one to tell the club.";
      } else if (winner) {
        news = `Voting is closed. ${winner} won. Confirm the book to tell the club.`;
      }
      return { userIds, body: () => news };
    }
    case "meetingWeek":
    case "meetingTomorrow": {
      const day = kind === "meetingWeek" ? "in a week" : "tomorrow";
      const book = meeting.books;
      const reading = book ? ` We're reading ${book.title}.` : "";
      return {
        userIds,
        body: (zone) => `Book club is ${day}${when(zone)}.${reading}`,
      };
    }
  }
}
