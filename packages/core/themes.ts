/** The longest pitch a theme can carry: a sentence or two, not an essay. */
export const THEME_PITCH_MAX_LENGTH = 280;

/** Show how many characters a pitch has left once it gets this close to the limit. */
export const THEME_PITCH_COUNTER_AT = 60;

/**
 * Why a member can't delete a theme, or null if they can. The delete
 * operation enforces it, and the themes list uses it to show the button
 * only where deleting would succeed.
 */
export function themeDeletionBlocker(
  theme: { submittedBy: string | null; timesUsed: number },
  member: { userId: string; isAdmin: boolean }
): string | null {
  if (theme.submittedBy !== member.userId && !member.isAdmin) {
    return "You can only delete themes you submitted or be an admin";
  }
  if (theme.timesUsed > 0) {
    return "Cannot delete theme that has been used in meetings";
  }
  return null;
}

/** The themes still up for a vote (no meeting used them), most upvoted first, then newest. */
export function themeBallot<
  T extends {
    upvoteCount: number;
    timesUsed: number;
    createdAt: string | null;
  },
>(themes: readonly T[]): T[] {
  return themes
    .filter((theme) => theme.timesUsed === 0)
    .sort(
      (a, b) =>
        b.upvoteCount - a.upvoteCount ||
        Date.parse(b.createdAt ?? "0") - Date.parse(a.createdAt ?? "0")
    );
}

/** Flip the viewer's upvote on one theme, to show it before the server confirms. */
export function withUpvoteToggled<
  T extends { id: string; upvoteCount: number; userHasUpvoted: boolean },
>(themes: readonly T[], themeId: string): T[] {
  return themes.map((theme) =>
    theme.id === themeId
      ? {
          ...theme,
          userHasUpvoted: !theme.userHasUpvoted,
          upvoteCount: theme.upvoteCount + (theme.userHasUpvoted ? -1 : 1),
        }
      : theme
  );
}

/**
 * Keep rows where the reader first saw them (`firstSeen`, theme ids in
 * order), so a theme doesn't jump away from under their finger when an upvote
 * reorders the list. Themes suggested since go on top, where the suggester
 * sees theirs land.
 */
export function inFirstSeenOrder<T extends { id: string }>(
  themes: readonly T[],
  firstSeen: readonly string[]
): T[] {
  const position = new Map(firstSeen.map((id, index) => [id, index]));
  return [...themes].sort(
    (a, b) => (position.get(a.id) ?? -1) - (position.get(b.id) ?? -1)
  );
}

interface ShelvedTheme<M> {
  id: string;
  name: string;
  meetings: readonly M[];
}

/** One meeting a theme was used for, as the themes shelf shows it. */
export interface ShelfEntry<M> {
  theme: { id: string; name: string };
  meeting: M;
}

/**
 * Every meeting that used a theme, newest first: the club's reading history
 * told through its themes. A theme used twice appears twice.
 */
export function themeShelf<M extends { meetingDate: string }>(
  themes: readonly ShelvedTheme<M>[]
): ShelfEntry<M>[] {
  return themes
    .flatMap((theme) =>
      theme.meetings.map((meeting) => ({
        theme: { id: theme.id, name: theme.name },
        meeting,
      }))
    )
    .sort(
      (a, b) =>
        Date.parse(b.meeting.meetingDate) - Date.parse(a.meeting.meetingDate)
    );
}

/**
 * The theme members most want to read next: the one with strictly more
 * upvotes than any other. Null while nobody has voted or the top is tied.
 */
export function leadingThemeId(
  themes: readonly { id: string; upvoteCount: number }[]
): string | null {
  const [first, second] = [...themes].sort(
    (a, b) => b.upvoteCount - a.upvoteCount
  );
  if (!first || first.upvoteCount === 0) return null;
  if (second && second.upvoteCount === first.upvoteCount) return null;
  return first.id;
}

/** How many theme names to offer at once under the meeting form's theme field. */
const MAX_THEME_SUGGESTIONS = 10;

/**
 * Theme names to offer for what's typed so far: the ones containing it, or
 * the first few when it's blank. Keeps the order given (unused and popular
 * themes first).
 */
export function matchingThemeNames(
  names: readonly string[],
  typed: string
): string[] {
  const query = typed.trim().toLowerCase();
  return names
    .filter((name) => name.toLowerCase().includes(query))
    .slice(0, MAX_THEME_SUGGESTIONS);
}
