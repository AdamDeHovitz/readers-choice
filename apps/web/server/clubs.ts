import "server-only";
import { cache } from "react";
import type { ClubMember, MyClub } from "@readers-choice/contract/clubs";
import { isListed, type JoinPolicy } from "@readers-choice/core/join-policy";
import type { ClubNotificationGroup } from "@readers-choice/core/notifications";
import { UserError } from "@readers-choice/core/user-error";
import { getBlockedIds } from "./blocks";
import { createAdminClient, type Db } from "./db";
import { throwIfDbError } from "./errors";
import { toViewerJoinRequest } from "./join-requests";
import type { Viewer } from "./viewer";

/** Clubs the viewer belongs to, most recently joined first. */
export async function getMyBookClubs({
  db,
  userId,
}: Pick<Viewer, "db" | "userId">): Promise<MyClub[]> {
  const { data, error } = await db
    .from("members")
    .select("is_admin, joined_at, book_clubs!inner (id, name, description)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false });
  if (error) throw error;

  return data.map(({ book_clubs: club, is_admin, joined_at }) => ({
    id: club.id,
    name: club.name,
    description: club.description,
    isAdmin: is_admin === true,
    joinedAt: joined_at,
  }));
}

/** Who a signed-out visitor blocked. */
const NOBODY: ReadonlySet<string> = new Set();

export interface BookClubDetails {
  id: string;
  name: string;
  description: string | null;
  joinPolicy: JoinPolicy;
  notifications: Record<ClubNotificationGroup, boolean>;
  memberCount: number;
  /** Who's in the club, for fellow members only; empty for anyone else. */
  members: ClubMember[];
  currentUserIsAdmin: boolean;
  currentUserIsMember: boolean;
}

/**
 * A club and its members. Public (the club page shows non-members how to
 * join), so visitors get a member count and never who the members are.
 * Cached per request, so the club layout and its pages share one lookup.
 */
export const getBookClubDetails = cache(async function getBookClubDetails(
  viewer: Viewer | null,
  bookClubId: string
): Promise<BookClubDetails | null> {
  const db = viewer?.db ?? createAdminClient();

  const [clubResult, membersResult, blocked] = await Promise.all([
    db
      .from("book_clubs")
      .select(
        "id, name, description, join_policy, notify_nominations, notify_voting, notify_meetings"
      )
      .eq("id", bookClubId)
      .maybeSingle(),
    db
      .from("members")
      .select(
        "user_id, is_admin, joined_at, users!inner (id, name, email, avatar_url)"
      )
      .eq("book_club_id", bookClubId)
      .order("joined_at", { ascending: true }),
    viewer ? getBlockedIds(viewer) : NOBODY,
  ]);
  if (clubResult.error) throw clubResult.error;
  if (membersResult.error) throw membersResult.error;

  const club = clubResult.data;
  if (!club) return null;

  const members = membersResult.data;
  const self = viewer
    ? members.find((m) => m.user_id === viewer.userId)
    : undefined;

  return {
    id: club.id,
    name: club.name,
    description: club.description,
    joinPolicy: club.join_policy,
    notifications: {
      nominations: club.notify_nominations,
      voting: club.notify_voting,
      meetings: club.notify_meetings,
    },
    memberCount: members.length,
    members: self
      ? members.map(({ users: user, is_admin, joined_at }) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatar_url,
          isAdmin: is_admin === true,
          joinedAt: joined_at,
          isBlocked: blocked.has(user.id),
        }))
      : [],
    currentUserIsAdmin: self?.is_admin === true,
    currentUserIsMember: !!self,
  };
});

const NOTIFICATION_COLUMNS = {
  nominations: "notify_nominations",
  voting: "notify_voting",
  meetings: "notify_meetings",
} as const satisfies Record<ClubNotificationGroup, string>;

/** Turn one group of a club's notifications on or off for its members. */
export async function setClubNotifications(
  db: Db,
  bookClubId: string,
  group: ClubNotificationGroup,
  enabled: boolean
): Promise<void> {
  // Typed here because TypeScript turns a computed key into any string.
  const change: Partial<
    Record<(typeof NOTIFICATION_COLUMNS)[ClubNotificationGroup], boolean>
  > = { [NOTIFICATION_COLUMNS[group]]: enabled };
  const { error } = await db
    .from("book_clubs")
    .update(change)
    .eq("id", bookClubId);
  if (error) throw error;
}

export interface BrowsableBookClub {
  id: string;
  name: string;
  description: string | null;
  createdAt: string | null;
  joinPolicy: JoinPolicy;
  memberCount: number;
  isMember: boolean;
  /** The viewer has asked to join and is waiting on an admin. */
  hasPendingRequest: boolean;
  /** An admin declined the viewer's request: when they may ask again. */
  canRequestAgainAt: string | null;
}

/**
 * The clubs Browse lists, newest first: listed clubs (open or taking
 * requests) plus the viewer's own. `includeUnlisted` (super admins, who
 * moderate every club) lists invite-only clubs too; it may still be loading.
 */
export async function getBrowsableBookClubs(
  viewer: Viewer | null,
  {
    includeUnlisted = false,
  }: { includeUnlisted?: boolean | Promise<boolean> } = {}
): Promise<BrowsableBookClub[]> {
  const db = viewer?.db ?? createAdminClient();
  const none = Promise.resolve({ data: [], error: null });

  const [
    clubsResult,
    membershipsResult,
    requestsResult,
    listUnlisted,
    blocked,
  ] = await Promise.all([
    db
      .from("book_clubs")
      .select(
        "id, name, description, created_at, created_by, join_policy, members(count)"
      )
      .order("created_at", { ascending: false }),
    viewer
      ? db.from("members").select("book_club_id").eq("user_id", viewer.userId)
      : none,
    viewer
      ? db
          .from("join_requests")
          .select("book_club_id, status, message, decided_at")
          .eq("user_id", viewer.userId)
      : none,
    includeUnlisted,
    viewer ? getBlockedIds(viewer) : NOBODY,
  ]);
  if (clubsResult.error) throw clubsResult.error;
  if (membershipsResult.error) throw membershipsResult.error;
  if (requestsResult.error) throw requestsResult.error;

  const memberOf = new Set(
    (membershipsResult.data ?? []).map((m) => m.book_club_id)
  );
  const requests = new Map(
    (requestsResult.data ?? []).map((r) => [
      r.book_club_id,
      toViewerJoinRequest(r),
    ])
  );

  return clubsResult.data
    .filter(
      (club) =>
        listUnlisted ||
        memberOf.has(club.id) ||
        (isListed(club.join_policy) &&
          !(club.created_by && blocked.has(club.created_by)))
    )
    .map((club) => ({ club, request: requests.get(club.id) }))
    .map(({ club, request }) => ({
      id: club.id,
      name: club.name,
      description: club.description,
      createdAt: club.created_at,
      joinPolicy: club.join_policy,
      memberCount: club.members[0]?.count ?? 0,
      isMember: memberOf.has(club.id),
      hasPendingRequest: request?.status === "pending",
      canRequestAgainAt:
        request?.status === "cooldown" ? request.canRequestAgainAt : null,
    }));
}

/** Create a club with its creator as the first admin, atomically; returns its id. */
export async function createBookClub(
  db: Db,
  club: { name: string; description: string | null },
  creatorId: string
): Promise<string> {
  const { data, error } = await db.rpc("create_book_club", {
    p_name: club.name,
    p_creator_id: creatorId,
    ...(club.description && { p_description: club.description }),
  });
  throwIfDbError(error);
  if (!data) throw new Error("create_book_club returned no id");
  return data;
}

export async function addMember(
  db: Db,
  bookClubId: string,
  userId: string,
  { isAdmin = false } = {}
): Promise<void> {
  const { error } = await db
    .from("members")
    .insert({ book_club_id: bookClubId, user_id: userId, is_admin: isAdmin });
  throwIfDbError(error);
}

/** Atomic; the database refuses to demote the club's last admin. */
export async function setMemberAdmin(
  db: Db,
  bookClubId: string,
  userId: string,
  isAdmin: boolean
): Promise<void> {
  const { error } = await db.rpc("set_member_admin", {
    p_book_club_id: bookClubId,
    p_user_id: userId,
    p_is_admin: isAdmin,
  });
  throwIfDbError(error);
}

/** Atomic; the database refuses to remove the club's last admin. */
export async function removeMember(
  db: Db,
  bookClubId: string,
  userId: string
): Promise<void> {
  const { error } = await db.rpc("remove_club_member", {
    p_book_club_id: bookClubId,
    p_user_id: userId,
  });
  throwIfDbError(error);
}

/** SQLSTATE of a plain RAISE EXCEPTION in a database function. */
const RAISED_EXCEPTION = "P0001";

/**
 * Delete a club and everything in it. The database function re-checks that
 * the actor is a super admin and that `confirmationName` matches exactly.
 */
export async function deleteBookClub(
  db: Db,
  bookClubId: string,
  actorId: string,
  confirmationName: string
): Promise<void> {
  const { error } = await db.rpc("delete_book_club", {
    p_book_club_id: bookClubId,
    p_actor_id: actorId,
    p_confirmation_name: confirmationName,
  });
  // Its RAISE EXCEPTIONs (wrong name, not found) are written for users.
  if (error?.code === RAISED_EXCEPTION) throw new UserError(error.message);
  if (error) throw error;
}
