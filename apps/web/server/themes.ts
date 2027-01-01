import "server-only";
import { cache } from "react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import {
  findFuzzyMatch,
  isSameThemeName,
} from "@readers-choice/core/fuzzy-match";
import type { ThemeRef } from "@readers-choice/core/theme-deck";
import {
  isClubTheme,
  themeScore,
  type ThemeVote,
} from "@readers-choice/core/themes";
import { UserError } from "@readers-choice/core/user-error";
import { getBlockedIds } from "./blocks";
import { refuseObjectionable } from "./content-filter";
import type { Db } from "./db";
import { isUniqueViolation } from "./errors";
import { findStarterTheme } from "./starter-themes";
import type { Viewer } from "./viewer";

/**
 * Whether a theme is still just a starter. Once a member suggests it, it's
 * theirs, but keeps `starter_key` so the starter isn't offered as well.
 */
function isStarter(theme: {
  starter_key: string | null;
  submitted_by: string | null;
}): boolean {
  return theme.starter_key !== null && theme.submitted_by === null;
}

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
 * they're matched by name. Only `editTheme` renames one.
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
  refuseObjectionable("club", trimmed);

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
 * Refuse a theme name too like one the club already has. A starter others
 * turned down isn't on the club's list, so "already exists" would make no
 * sense: it's returned instead, for the new theme to replace.
 */
async function refuseSimilarName(
  db: Db,
  bookClubId: string,
  name: string,
  userId: string,
  /** The theme being renamed, which may be like itself. */
  exceptId?: string
): Promise<{ id: string; starterKey: string | null } | null> {
  const { data, error } = await db
    .from("themes")
    .select(
      "id, name, starter_key, submitted_by, theme_votes (interested), meetings (id)"
    )
    .eq("book_club_id", bookClubId);
  if (error) throw error;

  const themes = data.filter((theme) => theme.id !== exceptId);
  const similar = findFuzzyMatch(name, themes);
  const existing = themes.find((theme) => theme.id === similar?.id);
  if (!existing) return null;

  const isListed = isClubTheme({
    isStarter: isStarter(existing),
    upvoteCount: existing.theme_votes.filter((v) => v.interested).length,
    timesUsed: existing.meetings.length,
  });
  if (!isListed) return { id: existing.id, starterKey: existing.starter_key };

  const blocked = await getBlockedIds({ db, userId });
  if (existing.submitted_by && blocked.has(existing.submitted_by)) {
    throw new UserError("The club already has a theme like that");
  }
  throw new UserError(
    `Theme "${existing.name}" already exists (similar to "${name}")`
  );
}

/**
 * Create a suggested theme unless the club has one with a similar name, and
 * count its suggester as interested. A blank pitch is stored as none.
 */
export async function suggestTheme(
  db: Db,
  bookClubId: string,
  { name, pitch }: { name: string; pitch?: string },
  submittedBy: string
): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) throw new UserError("Theme name is required");
  refuseObjectionable("club", trimmed, pitch);

  const declined = await refuseSimilarName(
    db,
    bookClubId,
    trimmed,
    submittedBy
  );
  const suggestion = {
    name: trimmed,
    description: pitch?.trim() || null,
    submitted_by: submittedBy,
  };
  // A starter others turned down becomes this member's suggestion.
  const { data, error: writeError } = await (
    declined
      ? db
          .from("themes")
          .update(suggestion)
          .eq("id", declined.id)
          .is("submitted_by", null)
      : db.from("themes").insert({ ...suggestion, book_club_id: bookClubId })
  )
    .select("id")
    .single();
  if (writeError) throw writeError;

  if (declined) {
    // Those noes were to the bare idea. Members get asked about this pitch.
    const { error: resetError } = await db
      .from("theme_votes")
      .delete()
      .eq("theme_id", data.id)
      .eq("interested", false);
    if (resetError) throw resetError;
  }

  try {
    await setThemeVote(db, data.id, submittedBy, "interested");
  } catch (cause) {
    // The theme is in; its suggester will just be asked about it themselves.
    console.error("Failed to record the suggester's vote", cause);
  }
  return data.id;
}

/** Theme names for autocomplete: unused themes first, then by score. */
export async function getThemeSuggestions(
  viewer: Viewer,
  bookClubId: string
): Promise<string[]> {
  const themesQuery = viewer.db
    .from("themes")
    .select(
      "name, starter_key, submitted_by, theme_votes (interested), meetings (id)"
    )
    .eq("book_club_id", bookClubId);
  const [{ data, error }, blocked] = await Promise.all([
    themesQuery,
    getBlockedIds(viewer),
  ]);
  if (error) throw error;

  return data
    .filter(
      (theme) =>
        theme.meetings.length > 0 ||
        !(theme.submitted_by && blocked.has(theme.submitted_by))
    )
    .map((theme) => ({
      name: theme.name,
      isStarter: isStarter(theme),
      upvoteCount: theme.theme_votes.filter((v) => v.interested).length,
      voteCount: theme.theme_votes.length,
      timesUsed: theme.meetings.length,
    }))
    .filter(isClubTheme)
    .sort(
      (a, b) =>
        Number(a.timesUsed > 0) - Number(b.timesUsed > 0) ||
        themeScore(b) - themeScore(a)
    )
    .map((theme) => theme.name);
}

/** A theme row for the operations: `canDelete` and `canEdit` depend on the member. */
export type ThemeRecord = Omit<ClubTheme, "canDelete" | "canEdit"> & {
  starterKey: string | null;
  /** Someone the viewer blocked suggested it. Never show it to them. */
  isHidden: boolean;
};

/**
 * Every theme row a club has, with votes and usage, newest first. That
 * includes starters nobody wants (see `isClubTheme`) and themes to hide. Doesn't check
 * membership; the operations do. Cached per request: the Themes page shows
 * the same rows as a deck and as a list.
 */
export const getBookClubThemes = cache(async function getBookClubThemes(
  viewer: Viewer,
  bookClubId: string
): Promise<ThemeRecord[]> {
  const { db, userId } = viewer;
  const themesQuery = db
    .from("themes")
    .select(
      `id, name, description, created_at, starter_key, submitted_by,
       users (id, name, avatar_url),
       theme_votes (user_id, interested),
       meetings (
         id, meeting_date, is_finalized,
         selected_book:books!meetings_selected_book_id_fkey (
           id, title, author, cover_url
         )
       )`
    )
    .eq("book_club_id", bookClubId)
    .order("created_at", { ascending: false });
  const [{ data, error }, blocked] = await Promise.all([
    themesQuery,
    getBlockedIds(viewer),
  ]);
  if (error) throw error;

  // A theme a meeting used is part of the club's history, so its name stays.
  const byBlocked = (theme: (typeof data)[number]) =>
    theme.submitted_by !== null && blocked.has(theme.submitted_by);
  return data.map((theme) => {
    const own = theme.theme_votes.find((vote) => vote.user_id === userId);
    const answer: ThemeVote = own?.interested ? "interested" : "not_interested";
    const userVote = own ? answer : null;
    return {
      id: theme.id,
      name: theme.name,
      pitch: byBlocked(theme) ? null : theme.description,
      createdAt: theme.created_at,
      submittedBy:
        theme.users && !byBlocked(theme)
          ? {
              id: theme.users.id,
              name: theme.users.name,
              image: theme.users.avatar_url,
            }
          : null,
      isStarter: isStarter(theme),
      starterKey: theme.starter_key,
      isHidden: theme.meetings.length === 0 && byBlocked(theme),
      upvoteCount: theme.theme_votes.filter((vote) => vote.interested).length,
      voteCount: theme.theme_votes.length,
      userVote,
      userHasUpvoted: userVote === "interested",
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
    };
  });
});

export interface ThemeContext {
  id: string;
  bookClubId: string;
  name: string;
  pitch: string | null;
  submittedBy: string | null;
  isStarter: boolean;
  timesUsed: number;
}

/** Load a theme's club, submitter and usage; throws if it doesn't exist. */
export async function getThemeContext(
  db: Db,
  themeId: string
): Promise<ThemeContext> {
  const { data, error } = await db
    .from("themes")
    .select(
      "id, book_club_id, name, description, submitted_by, starter_key, meetings (id)"
    )
    .eq("id", themeId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.book_club_id) throw new UserError("Theme not found");
  return {
    id: data.id,
    bookClubId: data.book_club_id,
    name: data.name,
    pitch: data.description,
    submittedBy: data.submitted_by,
    isStarter: isStarter(data),
    timesUsed: data.meetings.length,
  };
}

/** Record a member's answer to a theme, replacing any earlier one. */
export async function setThemeVote(
  db: Db,
  themeId: string,
  userId: string,
  vote: ThemeVote | null
): Promise<void> {
  const votes = db.from("theme_votes");
  const { error } =
    vote === null
      ? await votes.delete().eq("theme_id", themeId).eq("user_id", userId)
      : await votes.upsert(
          {
            theme_id: themeId,
            user_id: userId,
            interested: vote === "interested",
          },
          { onConflict: "theme_id,user_id" }
        );
  if (error) throw error;
}

/** Add or remove a user's upvote; returns whether it's now upvoted. */
export async function toggleThemeUpvote(
  db: Db,
  themeId: string,
  userId: string
): Promise<boolean> {
  const { data: existing, error } = await db
    .from("theme_votes")
    .select("interested")
    .eq("theme_id", themeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;

  const upvoted = !existing?.interested;
  await setThemeVote(db, themeId, userId, upvoted ? "interested" : null);
  return upvoted;
}

/**
 * The theme a member is answering, as an id in this club. A starter gets its
 * row the first time anyone answers it. Null when there's no row and
 * `create` is false.
 */
export async function resolveTheme(
  db: Db,
  bookClubId: string,
  ref: ThemeRef,
  { create }: { create: boolean }
): Promise<string | null> {
  if ("themeId" in ref) {
    const theme = await getThemeContext(db, ref.themeId);
    if (theme.bookClubId !== bookClubId) throw new UserError("Theme not found");
    return theme.id;
  }

  const starter = findStarterTheme(ref.starterKey);
  if (!starter) throw new UserError("Theme not found");

  const findRow = async () => {
    const { data, error } = await db
      .from("themes")
      .select("id")
      .eq("book_club_id", bookClubId)
      .eq("starter_key", starter.key)
      .maybeSingle();
    if (error) throw error;
    return data?.id ?? null;
  };
  const existing = await findRow();
  if (existing || !create) return existing;

  const { data, error } = await db
    .from("themes")
    .insert({
      book_club_id: bookClubId,
      name: starter.name,
      description: starter.pitch,
      starter_key: starter.key,
    })
    .select("id")
    .single();
  if (isUniqueViolation(error)) {
    // Another member just answered it too, or suggested a theme by its name.
    const raced = await findRow();
    if (raced) return raced;
    const named = await findThemeId(db, bookClubId, starter.name);
    if (named) {
      // Link the two, so this member's undo finds the same theme.
      const { error: linkError } = await db
        .from("themes")
        .update({ starter_key: starter.key })
        .eq("id", named);
      if (linkError) throw linkError;
      return named;
    }
  }
  if (error) throw error;
  return data.id;
}

/**
 * Change a theme's name or pitch, whichever is given, and return how many
 * answers that cleared. Answers are to the name, so unless only a typo was
 * fixed (`isSameThemeName`), other members' are deleted and they're asked
 * again. The editor's own stays.
 */
export async function editTheme(
  db: Db,
  theme: ThemeContext,
  { name = theme.name, pitch }: { name?: string; pitch?: string },
  userId: string
): Promise<number> {
  const renamed = name !== theme.name;
  const changes: { name: string; description?: string | null } = { name };
  if (pitch !== undefined) changes.description = pitch.trim() || null;
  refuseObjectionable(
    "club",
    renamed ? name : null,
    changes.description === theme.pitch ? null : changes.description
  );

  const declined =
    renamed &&
    (await refuseSimilarName(db, theme.bookClubId, name, userId, theme.id));
  const isNewTheme = !isSameThemeName(theme.name, name);
  if (declined) {
    const { error } = await db
      .from("themes")
      .delete()
      .eq("id", declined.id)
      .is("submitted_by", null);
    if (error) throw error;
  }

  // Before the rename: if that fails, members are only asked again. The other
  // way round, a retry would see no new name and keep answers to the old one.
  let answersCleared = 0;
  if (isNewTheme) {
    const { data, error } = await db
      .from("theme_votes")
      .delete()
      .eq("theme_id", theme.id)
      .neq("user_id", userId)
      .select("id");
    if (error) throw error;
    answersCleared = data.length;
  }

  const { data, error } = await db
    .from("themes")
    .update({
      ...changes,
      // The starter it replaces isn't offered as well. One it no longer is,
      // is offered again.
      ...(declined && { starter_key: declined.starterKey }),
      ...(!declined && isNewTheme && { starter_key: null }),
    })
    .eq("id", theme.id)
    .select("id")
    .maybeSingle();
  if (isUniqueViolation(error)) {
    throw new UserError("The club already has a theme like that");
  }
  if (error) throw error;
  if (!data) throw new UserError("Theme not found");
  return answersCleared;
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
