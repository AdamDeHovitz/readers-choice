import "server-only";
import * as contract from "@readers-choice/contract/clubs";
import { keys } from "@readers-choice/contract/keys";
import { UserError } from "@readers-choice/core/user-error";
import { isSuperAdmin, loadForMember, requireAdmin } from "../authz";
import * as clubs from "../clubs";
import { refuseObjectionable } from "../content-filter";
import { deactivateAllInvites, hasActiveInvite } from "../invites";
import * as joinRequests from "../join-requests";
import { implement } from "../operation";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";

/** The viewer's own clubs: no membership check beyond being signed in. */
export const listMyClubs = implement(
  contract.listMyClubs,
  "Failed to load your book clubs",
  async (ctx) => ({ clubs: await clubs.getMyBookClubs(ctx) })
);

/** Browse, for the app. The website's page reads the same list itself: it also works signed out, and shows super admins every club. */
export const browseClubs = implement(
  contract.browseClubs,
  "Failed to load clubs",
  async (ctx) => ({ clubs: await clubs.getBrowsableBookClubs(ctx) })
);

export const getClubMembers = implement(
  contract.getClubMembers,
  "Failed to load the club's members",
  async (ctx, { bookClubId }) => {
    // The membership decides what's shown, not the club lookup: an AI app
    // connected without admin powers must not see requests either (authz.ts).
    const {
      membership: { isAdmin },
      data: club,
    } = await loadForMember(ctx, bookClubId, () =>
      clubs.getBookClubDetails(ctx.viewer, bookClubId)
    );
    const [requests, inviteActive] = await Promise.all([
      isAdmin
        ? joinRequests.getPendingJoinRequests(ctx.viewer, bookClubId)
        : [],
      isAdmin ? hasActiveInvite(ctx.db, bookClubId) : false,
    ]);
    if (!club) throw new UserError("Book club not found");
    return {
      club,
      members: club.members,
      admin: isAdmin
        ? {
            joinPolicy: club.joinPolicy,
            requests,
            inviteActive,
            notifications: club.notifications,
          }
        : null,
    };
  }
);

export const createClub = implement(
  contract.createClub,
  "Failed to create book club",
  async (ctx, input) => {
    refuseObjectionable("public", input.name, input.description);
    const bookClubId = await clubs.createBookClub(ctx.db, input, ctx.userId);
    ctx.invalidate(keys.myClubs(), keys.clubDirectory());
    return { bookClubId };
  }
);

export const setMemberAdmin = implement(
  contract.setMemberAdmin,
  "Failed to update member role",
  async (ctx, { bookClubId, userId, isAdmin }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can manage member roles"
    );
    await clubs.setMemberAdmin(ctx.db, bookClubId, userId, isAdmin);
    ctx.invalidate(keys.club(bookClubId));
  }
);

export const removeMember = implement(
  contract.removeMember,
  "Failed to remove member",
  async (ctx, { bookClubId, userId, resetInvites }) => {
    if (userId !== ctx.userId || resetInvites) {
      await requireAdmin(
        ctx.db,
        bookClubId,
        ctx.userId,
        "Only admins can remove other members"
      );
    }
    // Invites first: they can't rejoin in between, and if this fails, they're
    // still a member and the admin can try again.
    if (resetInvites) await deactivateAllInvites(ctx.db, bookClubId);
    await clubs.removeMember(ctx.db, bookClubId, userId);
    ctx.invalidate(keys.club(bookClubId), keys.clubDirectory());
    if (userId === ctx.userId) ctx.invalidate(keys.myClubs());
  }
);

export const deleteClub = implement(
  contract.deleteClub,
  "Failed to delete book club",
  async (ctx, { bookClubId, confirmationName }) => {
    if (!(await isSuperAdmin(ctx.db, ctx.userId))) {
      throw new UserError("Only super admins can delete book clubs");
    }
    await clubs.deleteBookClub(
      ctx.db,
      bookClubId,
      ctx.userId,
      confirmationName
    );
    ctx.invalidate(keys.myClubs(), keys.clubDirectory(), keys.club(bookClubId));
  }
);

export const setJoinPolicy = implement(
  contract.setJoinPolicy,
  "Failed to update who can join",
  async (ctx, { bookClubId, policy }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can change who can join"
    );
    // Opening the club lets them in. Only for telling them, so it can fail.
    const waiting =
      policy === "open"
        ? await joinRequests
            .getWaitingUserIds(ctx.db, bookClubId)
            .catch((error: unknown) => {
              console.error("Finding who to tell failed:", error);
              return [];
            })
        : [];
    await joinRequests.setJoinPolicy(ctx.db, bookClubId, policy);
    if (waiting.length > 0) {
      ctx.notify({ kind: "joinApproved", bookClubId, userIds: waiting });
    }
    ctx.invalidate(keys.club(bookClubId), keys.clubDirectory());
  }
);

export const setClubNotifications = implement(
  contract.setClubNotifications,
  "Failed to update the club's notifications",
  async (ctx, { bookClubId, group, enabled }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can change the club's notifications"
    );
    await clubs.setClubNotifications(ctx.db, bookClubId, group, enabled);
    ctx.invalidate(keys.clubMembers(bookClubId));
  }
);

/** Generous for people; stops a script from spamming admins with requests. */
const JOIN_RATE_LIMIT: RateLimitRule = {
  scope: "club-join:user",
  limit: 20,
  windowSeconds: 60 * 60,
};

export const joinClub = implement(
  contract.joinClub,
  "Failed to join book club",
  async (ctx, { bookClubId, message }) => {
    if (!(await consumeRateLimit(ctx.db, JOIN_RATE_LIMIT, ctx.userId))) {
      throw new UserError("Too many attempts. Try again later.");
    }
    const status = await joinRequests.joinOrRequest(
      ctx.db,
      bookClubId,
      ctx.userId,
      message
    );
    ctx.invalidate(keys.club(bookClubId), keys.clubDirectory());
    if (status === "joined") ctx.invalidate(keys.myClubs());
    else ctx.notify({ kind: "joinRequested", bookClubId });
    return { status };
  }
);

export const cancelJoinRequest = implement(
  contract.cancelJoinRequest,
  "Failed to cancel your request",
  async (ctx, { bookClubId }) => {
    await joinRequests.cancelJoinRequest(ctx.db, bookClubId, ctx.userId);
    ctx.invalidate(keys.club(bookClubId), keys.clubDirectory());
  }
);

export const approveJoinRequest = implement(
  contract.approveJoinRequest,
  "Failed to approve the request",
  async (ctx, { bookClubId, userId }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can approve requests"
    );
    await joinRequests.approveJoinRequest(ctx.db, bookClubId, userId);
    ctx.notify({ kind: "joinApproved", bookClubId, userIds: [userId] });
    ctx.invalidate(keys.club(bookClubId), keys.clubDirectory());
  }
);

export const declineJoinRequest = implement(
  contract.declineJoinRequest,
  "Failed to decline the request",
  async (ctx, { bookClubId, userId }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can decline requests"
    );
    await joinRequests.declineJoinRequest(
      ctx.db,
      bookClubId,
      userId,
      ctx.userId
    );
    ctx.invalidate(keys.club(bookClubId));
  }
);
