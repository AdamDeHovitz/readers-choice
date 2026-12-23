import "server-only";
import { AsyncLocalStorage } from "async_hooks";
import { cache } from "react";
import type { Db } from "./db";
import type { Viewer } from "./viewer";
import { UserError } from "@readers-choice/core/user-error";

export interface Membership {
  isAdmin: boolean;
}

/**
 * Admin powers can be switched off for a stretch of work: an AI app the
 * user connected without the `admin` scope acts as them, but as an ordinary
 * member (app/_operations/mcp.ts). Every admin and super-admin decision
 * goes through getMembership or isSuperAdmin below, so switching them off
 * here covers every operation, including ones that are partly admin-only
 * (removing someone else, deleting someone else's theme).
 */
const adminPowers = new AsyncLocalStorage<{ withheld: boolean }>();

/**
 * Run `work` with the caller's admin powers off. `withheld` says whether
 * any check found admin powers and ignored them, so the caller can explain
 * a refusal.
 */
export async function withoutAdminPowers<T>(
  work: () => Promise<T>
): Promise<{ result: T; withheld: boolean }> {
  const state = { withheld: false };
  const result = await adminPowers.run(state, work);
  return { result, withheld: state.withheld };
}

/** Whether a real admin power counts here, noting it when it doesn't. */
function adminPowerCounts(hasPower: boolean): boolean {
  const state = adminPowers.getStore();
  if (!state) return hasPower;
  if (hasPower) state.withheld = true;
  return false;
}

/**
 * Cached per page, whose reads each check membership. The raw row, because
 * whether admin powers count depends on the caller.
 */
const getMemberRow = cache(async function getMemberRow(
  db: Db,
  bookClubId: string,
  userId: string
) {
  const { data, error } = await db
    .from("members")
    .select("is_admin")
    .eq("book_club_id", bookClubId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
});

/** The user's membership in a club, or null if they aren't a member. */
export async function getMembership(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<Membership | null> {
  const data = await getMemberRow(db, bookClubId, userId);
  return data ? { isAdmin: adminPowerCounts(data.is_admin === true) } : null;
}

export async function isMember(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<boolean> {
  return (await getMembership(db, bookClubId, userId)) !== null;
}

/** Throws a UserError with `message` unless the user is a club member. */
export async function requireMember(
  db: Db,
  bookClubId: string,
  userId: string,
  message = "You must be a member of this book club"
): Promise<Membership> {
  const membership = await getMembership(db, bookClubId, userId);
  if (!membership) throw new UserError(message);
  return membership;
}

/**
 * Read club data for a member. The reads start alongside the membership
 * check, which saves a trip to the database, but nobody else ever gets the
 * result: a non-member is always refused, even if `read` fails first.
 *
 * Only for reads any member may see. Check first (`requireMember`,
 * `requireAdmin`) before a write, or before reading what only admins see.
 */
export async function loadForMember<T>(
  { db, userId }: Viewer,
  bookClubId: string,
  read: () => Promise<T>
): Promise<{ membership: Membership; data: T }> {
  const [membership, data] = await Promise.allSettled([
    requireMember(db, bookClubId, userId),
    read(),
  ]);
  if (membership.status === "rejected") throw membership.reason;
  if (data.status === "rejected") throw data.reason;
  return { membership: membership.value, data: data.value };
}

/** Throws a UserError with `message` unless the user is a club admin. */
export async function requireAdmin(
  db: Db,
  bookClubId: string,
  userId: string,
  message = "Only admins can do this"
): Promise<void> {
  const membership = await getMembership(db, bookClubId, userId);
  if (!membership?.isAdmin) throw new UserError(message);
}

/** Reads the current database role rather than trusting a stale session. */
export async function isSuperAdmin(db: Db, userId: string): Promise<boolean> {
  const { data, error } = await db
    .from("users")
    .select("is_super_admin")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return adminPowerCounts(data?.is_super_admin === true);
}

/** Whether to show super-admin controls; false if signed out or unknown. */
export async function viewerIsSuperAdmin(
  viewer: Viewer | null
): Promise<boolean> {
  if (!viewer) return false;
  try {
    return await isSuperAdmin(viewer.db, viewer.userId);
  } catch (error) {
    console.error("Super admin lookup failed:", error);
    return false;
  }
}
