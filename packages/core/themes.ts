import { isSameThemeName } from "./fuzzy-match";
import { count } from "./plural";

/** The longest pitch a theme can carry: a sentence or two, not an essay. */
export const THEME_PITCH_MAX_LENGTH = 280;

/** Show how many characters a pitch has left once it gets this close to the limit. */
export const THEME_PITCH_COUNTER_AT = 60;

/** A member's answer to a theme. */
export type ThemeVote = "interested" | "not_interested";

/** The words for each answer, on buttons and cards in both apps. */
export const THEME_VOTE_LABELS: Record<ThemeVote, string> = {
  interested: "Interested",
  not_interested: "Not for me",
};

/** How many top themes to list before "Show all". */
export const TOP_THEMES_SHOWN = 10;

interface Votes {
  /** Members interested in it. */
  upvoteCount: number;
  /** Members who answered, either way. */
  voteCount: number;
}

/** How a club's themes rank: members interested, minus members who aren't. */
export function themeScore({ upvoteCount, voteCount }: Votes): number {
  return upvoteCount - (voteCount - upvoteCount);
}

/** A theme's result in words: "6 of 8 interested". */
export function themeVoteSummary({ upvoteCount, voteCount }: Votes): string {
  if (voteCount === 0) return "No answers yet";
  return `${upvoteCount} of ${voteCount} interested`;
}

/**
 * Whether a theme is one of the club's. A starter only joins the list once
 * somebody is interested or a meeting uses it; until then the row just
 * records who turned it down.
 */
export function isClubTheme(theme: {
  isStarter: boolean;
  upvoteCount: number;
  timesUsed: number;
}): boolean {
  return !theme.isStarter || theme.upvoteCount > 0 || theme.timesUsed > 0;
}

/**
 * Why a member can't delete a theme, or null if they can. The delete
 * operation enforces it, and the themes list uses it to show the button
 * only where deleting would succeed.
 */
export function themeDeletionBlocker(
  theme: {
    submittedBy: string | null;
    isStarter: boolean;
    timesUsed: number;
  },
  member: { userId: string; isAdmin: boolean }
): string | null {
  // Deleting the row would only deal the card to everyone again.
  if (theme.isStarter) {
    return "This theme came with Readers' Choice. It leaves the list when nobody is interested";
  }
  if (theme.submittedBy !== member.userId && !member.isAdmin) {
    return "You can only delete themes you submitted or be an admin";
  }
  if (theme.timesUsed > 0) {
    return "Cannot delete theme that has been used in meetings";
  }
  return null;
}

/**
 * Why a member can't edit a theme, or null if they can. Like
 * `themeDeletionBlocker`, for the edit operation and its button. Admins can't:
 * it would put words in the suggester's mouth.
 */
export function themeEditBlocker(
  theme: {
    submittedBy: string | null;
    isStarter: boolean;
    timesUsed: number;
  },
  userId: string
): string | null {
  if (theme.isStarter || theme.submittedBy !== userId) {
    return "You can only edit themes you suggested";
  }
  // Its name is part of the club's history.
  if (theme.timesUsed > 0) {
    return "A meeting uses this theme, so you can't edit it";
  }
  return null;
}

/**
 * How many other members' answers an edit would clear. Answers are to the
 * theme's name, so a new one starts over and asks everyone again. A typo fix
 * or a new pitch keeps them.
 */
export function answersLostByRenaming(
  theme: { name: string; voteCount: number; userVote: ThemeVote | null },
  newName: string
): number {
  if (!newName.trim() || isSameThemeName(theme.name, newName)) return 0;
  return theme.voteCount - (theme.userVote ? 1 : 0);
}

/** The warning while a new name would clear answers (`lost` isn't 0). */
export function renamingWarning(lost: number): string {
  return `That's a different theme, so the ${count(lost, "answer")} from other members will be cleared and they'll be asked again.`;
}

/** The themes still up for a vote (no meeting used them), best score first, then most interest, then newest. */
export function themeBallot<
  T extends Votes & { timesUsed: number; createdAt: string | null },
>(themes: readonly T[]): T[] {
  return themes
    .filter((theme) => theme.timesUsed === 0)
    .sort(
      (a, b) =>
        themeScore(b) - themeScore(a) ||
        b.upvoteCount - a.upvoteCount ||
        Date.parse(b.createdAt ?? "0") - Date.parse(a.createdAt ?? "0")
    );
}

/** Set the viewer's answer to one theme, to show it before the server confirms. */
export function withVote<
  T extends Votes & {
    id: string;
    userVote: ThemeVote | null;
    userHasUpvoted: boolean;
  },
>(themes: readonly T[], themeId: string, vote: ThemeVote | null): T[] {
  const yes = (v: ThemeVote | null) => (v === "interested" ? 1 : 0);
  const any = (v: ThemeVote | null) => (v === null ? 0 : 1);
  return themes.map((theme) =>
    theme.id === themeId
      ? {
          ...theme,
          userVote: vote,
          userHasUpvoted: vote === "interested",
          upvoteCount: theme.upvoteCount + yes(vote) - yes(theme.userVote),
          voteCount: theme.voteCount + any(vote) - any(theme.userVote),
        }
      : theme
  );
}

/**
 * Keep rows where the reader first saw them (`firstSeen`, theme ids in
 * order), so a theme doesn't jump away from under their finger when their answer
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
 * The theme members most want to read next: the one with a strictly better
 * score than any other. Null while no theme has more yeses than noes, or the
 * top is tied.
 */
export function leadingThemeId(
  themes: readonly (Votes & { id: string })[]
): string | null {
  const [first, second] = [...themes].sort(
    (a, b) => themeScore(b) - themeScore(a)
  );
  if (!first || themeScore(first) <= 0) return null;
  if (second && themeScore(second) === themeScore(first)) return null;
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
