/**
 * The switches each person has, in the order Settings lists them. Installed
 * apps send these names back, so never rename one.
 */
export const NOTIFICATION_CATEGORIES = [
  { category: "newMeetings", label: "New and moved meetings" },
  { category: "nominations", label: "Nominations closing" },
  { category: "voting", label: "Voting" },
  { category: "bookPicked", label: "Book picked" },
  { category: "meetingReminders", label: "Upcoming meetings" },
  { category: "joinApproved", label: "You're let into a club" },
  { category: "clubAdmin", label: "Clubs you run" },
] as const;

export type NotificationCategory =
  (typeof NOTIFICATION_CATEGORIES)[number]["category"];

/** What the app notifies people about, and the switch that mutes each. */
export const NOTIFICATION_KINDS = {
  meetingScheduled: "newMeetings",
  meetingMoved: "newMeetings",
  bookPicked: "bookPicked",
  joinRequested: "clubAdmin",
  joinApproved: "joinApproved",
  // Reminders: when each is due is in reminders.ts.
  nominationsClosingDay: "nominations",
  nominationsClosingHour: "nominations",
  votingOpen: "voting",
  votingClosingDay: "voting",
  votingClosingHour: "voting",
  votingClosed: "clubAdmin",
  meetingWeek: "meetingReminders",
  meetingTomorrow: "meetingReminders",
} as const satisfies Record<string, NotificationCategory>;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

/**
 * What a club's admins can turn off for everyone in it. Someone's own switch
 * still mutes what the club leaves on.
 */
export const CLUB_NOTIFICATIONS = [
  {
    group: "nominations",
    label: "Nominations",
    description: "When they open, and a day and an hour before they close",
  },
  {
    group: "voting",
    label: "Voting",
    description:
      "When it opens, and a day and an hour before it closes for anyone who hasn't voted",
  },
  {
    group: "meetings",
    label: "Meeting reminders",
    description: "A week before, the day before, and if the date changes",
  },
] as const;

export type ClubNotificationGroup =
  (typeof CLUB_NOTIFICATIONS)[number]["group"];

/** Whether this is a time zone name dates can be formatted in. */
export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
