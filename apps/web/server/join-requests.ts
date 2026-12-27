import "server-only";
import type { PendingJoinRequest } from "@readers-choice/contract/clubs";
import type { JoinPolicy } from "@readers-choice/core/join-policy";
import { canRequestAgainAt } from "@readers-choice/core/join-policy";
import { UserError } from "@readers-choice/core/user-error";
import { getBlockedIds } from "./blocks";
import { refuseObjectionable } from "./content-filter";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";
import type { Viewer } from "./viewer";

/** Change who can join. Opening the club admits everyone waiting, atomically. */
export async function setJoinPolicy(
  db: Db,
  bookClubId: string,
  policy: JoinPolicy
): Promise<void> {
  const { error } = await db.rpc("set_club_join_policy", {
    p_book_club_id: bookClubId,
    p_policy: policy,
  });
  throwIfDbError(error);
}

/** Everyone whose request is pending. */
export async function getWaitingUserIds(
  db: Db,
  bookClubId: string
): Promise<string[]> {
  const { data, error } = await db
    .from("join_requests")
    .select("user_id")
    .eq("book_club_id", bookClubId)
    .eq("status", "pending");
  if (error) throw error;
  return data.map((row) => row.user_id);
}

/**
 * Join an open club or ask to join one that takes requests. The database
 * re-checks the policy, membership and decline cooldown atomically.
 */
export async function joinOrRequest(
  db: Db,
  bookClubId: string,
  userId: string,
  message: string | null
): Promise<"joined" | "requested"> {
  refuseObjectionable("club", message);
  const { data, error } = await db.rpc("join_or_request_club", {
    p_book_club_id: bookClubId,
    p_user_id: userId,
    ...(message && { p_message: message }),
  });
  throwIfDbError(error);
  if (data !== "joined" && data !== "requested") {
    throw new Error(`join_or_request_club returned ${String(data)}`);
  }
  return data;
}

/** Withdraw a pending request. A declined one stays, so the cooldown holds. */
export async function cancelJoinRequest(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<void> {
  const { error } = await db
    .from("join_requests")
    .delete()
    .eq("book_club_id", bookClubId)
    .eq("user_id", userId)
    .eq("status", "pending");
  if (error) throw error;
}

/** Make the requester a member, atomically. */
export async function approveJoinRequest(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<void> {
  const { data, error } = await db.rpc("approve_join_request", {
    p_book_club_id: bookClubId,
    p_user_id: userId,
  });
  throwIfDbError(error);
  if (!data) throw new UserError("That request is no longer pending");
}

export async function declineJoinRequest(
  db: Db,
  bookClubId: string,
  userId: string,
  decidedBy: string
): Promise<void> {
  const { data, error } = await db
    .from("join_requests")
    .update({
      status: "declined",
      decided_at: new Date().toISOString(),
      decided_by: decidedBy,
    })
    .eq("book_club_id", bookClubId)
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("id");
  if (error) throw error;
  if (data.length === 0) {
    throw new UserError("That request is no longer pending");
  }
}

/** Drop the user's request, e.g. once an invite link has admitted them. */
export async function clearJoinRequest(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<void> {
  const { error } = await db
    .from("join_requests")
    .delete()
    .eq("book_club_id", bookClubId)
    .eq("user_id", userId);
  if (error) throw error;
}

/** Where the viewer stands with a club they haven't joined. */
export type ViewerJoinRequest =
  | { status: "none" }
  | { status: "pending"; message: string | null }
  /** Declined; they may ask again from `canRequestAgainAt`. */
  | { status: "cooldown"; canRequestAgainAt: string };

export async function getViewerJoinRequest(
  db: Db,
  bookClubId: string,
  userId: string,
  now = new Date()
): Promise<ViewerJoinRequest> {
  const { data, error } = await db
    .from("join_requests")
    .select("status, message, decided_at")
    .eq("book_club_id", bookClubId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ? toViewerJoinRequest(data, now) : { status: "none" };
}

/** Read a `join_requests` row as where its author stands. */
export function toViewerJoinRequest(
  row: {
    status: string;
    message: string | null;
    decided_at: string | null;
  },
  now = new Date()
): ViewerJoinRequest {
  if (row.status === "pending") {
    return { status: "pending", message: row.message };
  }
  const againAt = canRequestAgainAt(new Date(row.decided_at ?? 0));
  return againAt > now
    ? { status: "cooldown", canRequestAgainAt: againAt.toISOString() }
    : { status: "none" };
}

/** A club's pending requests, oldest first. Callers check the viewer is an admin. */
export async function getPendingJoinRequests(
  viewer: Viewer,
  bookClubId: string
): Promise<PendingJoinRequest[]> {
  const requestsQuery = viewer.db
    .from("join_requests")
    .select(
      "message, created_at, users!join_requests_user_id_fkey (id, name, avatar_url)"
    )
    .eq("book_club_id", bookClubId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  const [{ data, error }, blocked] = await Promise.all([
    requestsQuery,
    getBlockedIds(viewer),
  ]);
  if (error) throw error;
  return data.map(({ users: user, message, created_at }) => ({
    userId: user.id,
    name: user.name,
    avatarUrl: user.avatar_url,
    message: blocked.has(user.id) ? null : message,
    isBlocked: blocked.has(user.id),
    requestedAt: created_at,
  }));
}

/**
 * How many requests are waiting, for the admin's Members tab badge. The
 * layouts ask before they know whether the viewer is an admin, so callers
 * must drop the answer when they aren't. No count beats no page, so a failed
 * query is logged and counts as none.
 */
export async function countPendingJoinRequests(
  db: Db,
  bookClubId: string
): Promise<number> {
  const { count, error } = await db
    .from("join_requests")
    .select("id", { count: "exact", head: true })
    .eq("book_club_id", bookClubId)
    .eq("status", "pending");
  if (error) console.error("Counting join requests failed:", error);
  return count ?? 0;
}

/** The same count for the club a meeting belongs to, given only the meeting. */
export async function countPendingJoinRequestsForMeeting(
  db: Db,
  meetingId: string
): Promise<number> {
  const { count, error } = await db
    .from("join_requests")
    .select("id, book_clubs!inner (meetings!inner (id))", {
      count: "exact",
      head: true,
    })
    .eq("status", "pending")
    .eq("book_clubs.meetings.id", meetingId);
  if (error) console.error("Counting join requests failed:", error);
  return count ?? 0;
}
