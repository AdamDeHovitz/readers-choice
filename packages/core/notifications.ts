/**
 * The switches each person has, in the order Settings lists them. Installed
 * apps send these names back, so never rename one.
 */
export const NOTIFICATION_CATEGORIES = [
  { category: "newMeetings", label: "New meetings" },
  { category: "bookPicked", label: "Book picked" },
  { category: "joinApproved", label: "You're let into a club" },
  { category: "clubAdmin", label: "Clubs you run" },
] as const;

export type NotificationCategory =
  (typeof NOTIFICATION_CATEGORIES)[number]["category"];

/** What the app notifies people about, and the switch that mutes each. */
export const NOTIFICATION_KINDS = {
  meetingScheduled: "newMeetings",
  bookPicked: "bookPicked",
  joinRequested: "clubAdmin",
  joinApproved: "joinApproved",
} as const satisfies Record<string, NotificationCategory>;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

/** Whether this is a time zone name dates can be formatted in. */
export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
