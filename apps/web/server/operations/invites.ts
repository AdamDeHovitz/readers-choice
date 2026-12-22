import "server-only";
import * as contract from "@readers-choice/contract/invites";
import { keys } from "@readers-choice/contract/keys";
import { UserError } from "@readers-choice/core/user-error";
import { isMember, requireAdmin } from "../authz";
import { addMember } from "../clubs";
import * as invites from "../invites";
import { clearJoinRequest } from "../join-requests";
import { implement } from "../operation";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";

const INVALID_INVITE = "Invalid or expired invite link";

/** Stops a script from guessing the older, shorter invite codes. */
const JOIN_RATE_LIMIT: RateLimitRule = {
  scope: "invite-join:user",
  limit: 20,
  windowSeconds: 60 * 60,
};

/** Generous for opening links; stops a script from guessing codes. */
const LOOKUP_RATE_LIMIT: RateLimitRule = {
  scope: "invite-lookup:user",
  limit: 60,
  windowSeconds: 15 * 60,
};

/** For the app's join screen. The website's page also works signed out, so it looks the code up itself. */
export const getInvite = implement(
  contract.getInvite,
  "Failed to open the invite link",
  async (ctx, { code }) => {
    if (!(await consumeRateLimit(ctx.db, LOOKUP_RATE_LIMIT, ctx.userId))) {
      throw new UserError("Too many attempts. Try again later.");
    }
    const invite = await invites.getInviteDetails(ctx.db, code);
    if (!invite) throw new UserError(INVALID_INVITE);
    return {
      ...invite,
      isMember: await isMember(ctx.db, invite.bookClubId, ctx.userId),
    };
  }
);

export const createInviteLink = implement(
  contract.createInviteLink,
  "Failed to create invite link",
  async (ctx, { bookClubId }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can create invite links"
    );
    const code = await invites.getOrCreateInviteCode(
      ctx.db,
      bookClubId,
      ctx.userId
    );
    // The members page says whether a link works.
    ctx.invalidate(keys.clubMembers(bookClubId));
    return { code };
  }
);

export const joinViaInvite = implement(
  contract.joinViaInvite,
  "Failed to join book club",
  async (ctx, { code }) => {
    if (!(await consumeRateLimit(ctx.db, JOIN_RATE_LIMIT, ctx.userId))) {
      throw new UserError("Too many attempts. Try again later.");
    }
    const invite = await invites.getInviteDetails(ctx.db, code);
    if (!invite) throw new UserError(INVALID_INVITE);
    if (await isMember(ctx.db, invite.bookClubId, ctx.userId)) {
      throw new UserError("You are already a member of this book club");
    }

    await addMember(ctx.db, invite.bookClubId, ctx.userId);
    // The invite admitted them, so a request they'd made is moot.
    await clearJoinRequest(ctx.db, invite.bookClubId, ctx.userId);

    ctx.invalidate(
      keys.myClubs(),
      keys.club(invite.bookClubId),
      keys.clubDirectory()
    );
    return { bookClubId: invite.bookClubId, bookClubName: invite.bookClubName };
  }
);

export const deactivateInviteLink = implement(
  contract.deactivateInviteLink,
  "Failed to deactivate invite link",
  async (ctx, { bookClubId, code }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can deactivate invite links"
    );
    await invites.deactivateInvite(ctx.db, bookClubId, code);
    ctx.invalidate(keys.clubMembers(bookClubId));
  }
);
