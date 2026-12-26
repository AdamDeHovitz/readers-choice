/** Why someone reports something, in the order both apps list them. */
export const REPORT_REASONS = [
  { value: "hate", label: "Hateful" },
  { value: "harassment", label: "Harassment or threats" },
  { value: "sexual", label: "Sexual content" },
  { value: "spam", label: "Spam or pretending to be someone else" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const REPORT_DETAILS_MAX = 1000;

/** What both apps say once a report is in. */
export const REPORT_THANKS =
  "Thanks for telling us. We'll look at it soon, and we won't say who reported it.";

/** What both apps say before blocking someone. */
export const BLOCK_EXPLAINED =
  "You won't see their notes, theme ideas or clubs in Browse. They won't be told, and their votes still count. You can unblock them in Settings.";
