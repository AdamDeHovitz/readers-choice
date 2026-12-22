import "server-only";
import { isWellFormedInviteCode } from "@readers-choice/core/invite-code";
import { generateInviteCode } from "./invite-code";
import type { Db } from "./db";
import {
  consumeRateLimit,
  getClientIp,
  type RateLimitRule,
} from "./rate-limit";

export interface InviteDetails {
  bookClubId: string;
  bookClubName: string;
  bookClubDescription: string | null;
}

/** The club an invite code joins, or null if it's unknown, inactive or expired. */
export async function getInviteDetails(
  db: Db,
  code: string
): Promise<InviteDetails | null> {
  if (!isWellFormedInviteCode(code)) return null;

  const { data: invite, error } = await db
    .from("invite_links")
    .select("is_active, expires_at, book_clubs!inner (id, name, description)")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  if (!invite?.is_active) return null;
  if (invite.expires_at && new Date(invite.expires_at) < new Date())
    return null;

  return {
    bookClubId: invite.book_clubs.id,
    bookClubName: invite.book_clubs.name,
    bookClubDescription: invite.book_clubs.description,
  };
}

const MAX_CODE_ATTEMPTS = 10;

/** The club's active non-expiring invite code, creating one if needed. */
export async function getOrCreateInviteCode(
  db: Db,
  bookClubId: string,
  createdBy: string
): Promise<string> {
  const { data: existing, error } = await db
    .from("invite_links")
    .select("code")
    .eq("book_club_id", bookClubId)
    .eq("is_active", true)
    .is("expires_at", null)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (existing) return existing.code;

  let code = generateInviteCode();
  for (let attempt = 1; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const { data: taken, error: takenError } = await db
      .from("invite_links")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (takenError) throw takenError;
    if (!taken) break;
    code = generateInviteCode();
  }

  const { data: created, error: createError } = await db
    .from("invite_links")
    .insert({ book_club_id: bookClubId, code, created_by: createdBy })
    .select("code")
    .single();
  if (createError) throw createError;
  return created.code;
}

export async function deactivateInvite(
  db: Db,
  bookClubId: string,
  code: string
): Promise<void> {
  const { error } = await db
    .from("invite_links")
    .update({ is_active: false })
    .eq("code", code)
    .eq("book_club_id", bookClubId);
  if (error) throw error;
}

/** Turn off every invite to a club; the next one an admin makes is new. */
export async function deactivateAllInvites(
  db: Db,
  bookClubId: string
): Promise<void> {
  const { error } = await db
    .from("invite_links")
    .update({ is_active: false })
    .eq("book_club_id", bookClubId)
    .eq("is_active", true);
  if (error) throw error;
}

/** Whether someone holding an old invite to the club could still use it. */
export async function hasActiveInvite(
  db: Db,
  bookClubId: string
): Promise<boolean> {
  const { data, error } = await db
    .from("invite_links")
    .select("id")
    .eq("book_club_id", bookClubId)
    .eq("is_active", true)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

/**
 * Generous for a club joining together on one network; stops a script from
 * guessing the older, shorter codes.
 */
const LOOKUP_LIMIT: RateLimitRule = {
  scope: "invite-lookup:ip",
  limit: 60,
  windowSeconds: 15 * 60,
};

/** Count an attempt at an invite code; false once there have been too many. */
export function allowInviteLookup(db: Db, headers: Headers): Promise<boolean> {
  return consumeRateLimit(db, LOOKUP_LIMIT, getClientIp(headers));
}
