import "server-only";
import type { ClubTheme } from "@readers-choice/contract/themes";
import { findFuzzyMatch } from "@readers-choice/core/fuzzy-match";
import { UserError } from "@readers-choice/core/user-error";
import type { Db } from "./db";
import { isUniqueViolation } from "./errors";
import type { Viewer } from "./viewer";

async function findThemeId(
  db: Db,
  bookClubId: string,
  name: string
): Promise<string | null> {
  const { data, error } = await db
    .from("themes")
    .select("id")
    .eq("book_club_id", bookClubId)
    .eq("name", name)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/**
 * Resolve a theme name to a theme id for a meeting, creating the theme if
 * the club doesn't have one by that exact name. Blank names mean "no theme".
 *
 * Themes are shared club-wide (other meetings and votes reference them), so
 * they're matched by name and never renamed.
 */
export async function findOrCreateTheme(
  db: Db,
  bookClubId: string,
  name: string | null | undefined,
  submittedBy: string
): Promise<string | null> {
  const trimmed = name?.trim();
  if (!trimmed) return null;

  const existing = await findThemeId(db, bookClubId, trimmed);
  if (existing) return existing;

  const { data, error } = await db
    .from("themes")
    .insert({
      book_club_id: bookClubId,
      name: trimmed,
      submitted_by: submittedBy,
    })
    .select("id")
    .single();

  if (isUniqueViolation(error)) {
    // Created concurrently; use that row.
    const raced = await findThemeId(db, bookClubId, trimmed);
    if (raced) return raced;
  }
  if (error) throw error;
  return data.id;
}

/**
 * Create a suggested theme unless the club has one with a similar name.
 * A blank pitch is stored as none.
 */
export async function suggestTheme(
  db: Db,
  bookClubId: string,
  { name, pitch }: { name: string; pitch?: string },
  submittedBy: string
): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) throw new UserError("Theme name is required");

  const { data: themes, error } = await db
    .from("themes")
    .select("id, name")
    .eq("book_club_id", bookClubId);
  if (error) throw error;

  const similar = findFuzzyMatch(trimmed, themes);
  if (similar) {
    throw new UserError(
      `Theme "${similar.name}" already exists (similar to "${trimmed}")`
    );
  }

  const { data, error: insertError } = await db
    .from("themes")
    .insert({
      book_club_id: bookClubId,
      name: trimmed,
      description: pitch?.trim() || null,
      submitted_by: submittedBy,
    })
    .select("id")
    .single();
  if (insertError) throw insertError;
  return data.id;
}

/** Theme names for autocomplete: unused themes first, then by upvotes. */
export async function getThemeSuggestions(
  db: Db,
  bookClubId: string
): Promise<string[]> {
  const { data, error } = await db
    .from("themes")
    .select("name, theme_votes (id), meetings (id)")
    .eq("book_club_id", bookClubId);
  if (error) throw error;

  return data
    .map((theme) => ({
      name: theme.name,
      voteCount: theme.theme_votes.length,
      isUsed: theme.meetings.length > 0,
    }))
    .sort((a, b) =>
      a.isUsed !== b.isUsed ? (a.isUsed ? 1 : -1) : b.voteCount - a.voteCount
    )
    .map((theme) => theme.name);
}

/**
 * All of a club's themes with upvotes and usage, newest first. Doesn't
 * check membership or work out `canDelete`; the themes.list operation does.
 */
export async function getBookClubThemes(
  { db, userId }: Viewer,
  bookClubId: string
): Promise<Omit<ClubTheme, "canDelete">[]> {
  const { data, error } = await db
    .from("themes")
    .select(
      `id, name, description, created_at,
       users (id, name, avatar_url),
       theme_votes (user_id),
       meetings (
         id, meeting_date, is_finalized,
         selected_book:books!meetings_selected_book_id_fkey (
           id, title, author, cover_url
         )
       )`
    )
    .eq("book_club_id", bookClubId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  return data.map((theme) => ({
    id: theme.id,
    name: theme.name,
    pitch: theme.description,
    createdAt: theme.created_at,
    submittedBy: theme.users
      ? {
          id: theme.users.id,
          name: theme.users.name,
          image: theme.users.avatar_url,
        }
      : null,
    upvoteCount: theme.theme_votes.length,
    userHasUpvoted: theme.theme_votes.some((vote) => vote.user_id === userId),
    timesUsed: theme.meetings.length,
    meetings: theme.meetings.map((meeting) => ({
      id: meeting.id,
      meetingDate: meeting.meeting_date,
      isFinalized: meeting.is_finalized === true,
      book: meeting.selected_book
        ? {
            id: meeting.selected_book.id,
            title: meeting.selected_book.title,
            author: meeting.selected_book.author,
            coverUrl: meeting.selected_book.cover_url,
          }
        : null,
    })),
  }));
}

export interface ThemeContext {
  id: string;
  bookClubId: string;
  submittedBy: string | null;
  timesUsed: number;
}

/** Load a theme's club, submitter and usage; throws if it doesn't exist. */
export async function getThemeContext(
  db: Db,
  themeId: string
): Promise<ThemeContext> {
  const { data, error } = await db
    .from("themes")
    .select("id, book_club_id, submitted_by, meetings (id)")
    .eq("id", themeId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.book_club_id) throw new UserError("Theme not found");
  return {
    id: data.id,
    bookClubId: data.book_club_id,
    submittedBy: data.submitted_by,
    timesUsed: data.meetings.length,
  };
}

/** Add or remove a user's upvote; returns whether it's now upvoted. */
export async function toggleThemeUpvote(
  db: Db,
  themeId: string,
  userId: string
): Promise<boolean> {
  const { data: existing, error } = await db
    .from("theme_votes")
    .select("id")
    .eq("theme_id", themeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;

  const { error: writeError } = existing
    ? await db.from("theme_votes").delete().eq("id", existing.id)
    : await db
        .from("theme_votes")
        .insert({ theme_id: themeId, user_id: userId });
  if (writeError) throw writeError;
  return !existing;
}

/** Delete a theme no meeting uses; its votes cascade. */
export async function deleteUnusedTheme(
  db: Db,
  theme: ThemeContext
): Promise<void> {
  if (theme.timesUsed > 0) {
    throw new UserError("Cannot delete theme that has been used in meetings");
  }
  const { error } = await db.from("themes").delete().eq("id", theme.id);
  if (error) throw error;
}
