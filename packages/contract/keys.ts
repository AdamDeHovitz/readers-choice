/**
 * Cache keys: queries are cached under them (`cacheKey` on a contract), and
 * writes return the ones they make stale. They're arrays so they work as
 * TanStack Query keys and prefixes on mobile; the web maps each one to the
 * pages to revalidate (apps/web/app/_operations/revalidate.ts).
 *
 * Installed apps match these against what the server sends, so their shapes
 * are part of the API: the contract snapshot records them.
 */
export const keys = {
  /** The signed-in member's clubs. */
  myClubs: () => ["me", "clubs"] as const,
  /** An invite, and whether the user is in its club: stale whenever `myClubs` is. */
  invite: (code: string) => ["me", "clubs", "invite", code] as const,
  /** Apps the signed-in user connected through the MCP server. */
  connectedApps: () => ["me", "connectedApps"] as const,
  /** The libraries the signed-in member borrows from. */
  myLibraries: () => ["me", "libraries"] as const,
  /** A meeting's books at those libraries: stale whenever `myLibraries` is. */
  meetingAvailability: (meetingId: string) =>
    ["me", "libraries", "meeting", meetingId] as const,
  /** People the signed-in user blocked. */
  blockedPeople: () => ["me", "blocked"] as const,
  /** The signed-in user's email address, and whether they verified it. */
  emailStatus: () => ["me", "email"] as const,
  /** Which notifications the signed-in user gets. */
  notificationPreferences: () => ["me", "notifications"] as const,
  /** The clubs anyone can find and join or ask to join. */
  clubDirectory: () => ["clubs"] as const,
  /** Reports waiting for a super admin. */
  reports: () => ["moderation", "reports"] as const,
  /** Everything about one club: its details, members, requests, meetings. */
  club: (clubId: string) => ["club", clubId] as const,
  /** Who's in a club, and for admins, who's asking and how people join. */
  clubMembers: (clubId: string) => ["club", clubId, "members"] as const,
  /** A club's meetings: its home and schedule. */
  clubMeetings: (clubId: string) => ["club", clubId, "meetings"] as const,
  /** One meeting: its nominations, the viewer's ballot and its results. */
  meeting: (meetingId: string) => ["meeting", meetingId] as const,
  /** The tally, which goes stale with every vote. */
  meetingResults: (meetingId: string) =>
    ["meeting", meetingId, "results"] as const,
  /** A club's themes. */
  clubThemes: (clubId: string) => ["club", clubId, "themes"] as const,
  /** The themes a member hasn't answered; stale whenever `clubThemes` is. */
  clubThemeDeck: (clubId: string) =>
    ["club", clubId, "themes", "deck"] as const,
  /** A club's yearly book rankings: each member's own, and everyone's combined. */
  clubRankings: (clubId: string) => ["club", clubId, "rankings"] as const,
  /** One view of them, for one year ("latest" when the client didn't say). */
  clubRankingsView: (clubId: string, view: string, year?: number) =>
    ["club", clubId, "rankings", view, String(year ?? "latest")] as const,
  /** What a club did with its books: nominations, votes, reads and ranks. */
  clubBooks: (clubId: string) => ["club", clubId, "books"] as const,
  /** One book's history in a club. */
  clubBook: (clubId: string, bookId: string) =>
    ["club", clubId, "books", bookId] as const,
  /** Every year of a club's year in review. */
  clubYearReviews: (clubId: string) => ["club", clubId, "yearReview"] as const,
  /** A club's year in review for one year. */
  clubYearReview: (clubId: string, year: number) =>
    ["club", clubId, "yearReview", String(year)] as const,
};

export type InvalidationKey = ReturnType<(typeof keys)[keyof typeof keys]>;
