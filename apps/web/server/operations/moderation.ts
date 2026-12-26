import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/moderation";
import { UserError } from "@readers-choice/core/user-error";
import { isSuperAdmin } from "../authz";
import * as blocks from "../blocks";
import { getMyBookClubs } from "../clubs";
import type { Db } from "../db";
import * as moderation from "../moderation";
import { implement } from "../operation";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";
import * as users from "../users";

const REPORT_LIMIT: RateLimitRule = {
  scope: "report:user",
  limit: 30,
  windowSeconds: 60 * 60,
};

// Blocking shows whose anonymous note disappears, so make trying everyone slow.
const BLOCK_LIMIT: RateLimitRule = {
  scope: "block:user",
  limit: 10,
  windowSeconds: 24 * 60 * 60,
};

async function requireSuperAdmin(db: Db, userId: string): Promise<void> {
  if (!(await isSuperAdmin(db, userId))) {
    throw new UserError("Only super admins can do this");
  }
}

/** Everything about the clubs someone is in. */
async function clubKeys(db: Db, userId: string) {
  const clubs = await getMyBookClubs({ db, userId });
  return clubs.map((club) => keys.club(club.id));
}

export const report = implement(
  contract.report,
  "Failed to send your report",
  async (ctx, { target, reason, details }) => {
    if (!(await consumeRateLimit(ctx.db, REPORT_LIMIT, ctx.userId))) {
      throw new UserError("Too many reports. Please try again later.");
    }
    await moderation.fileReport(ctx.viewer, target, reason, details || null);
    ctx.invalidate(keys.reports());
  }
);

export const listReports = implement(
  contract.listReports,
  "Failed to load reports",
  async (ctx) => {
    await requireSuperAdmin(ctx.db, ctx.userId);
    const [reports, suspended] = await Promise.all([
      moderation.getOpenReports(ctx.db),
      users.getSuspendedAccounts(ctx.db),
    ]);
    return { reports, suspended };
  }
);

export const resolveReport = implement(
  contract.resolveReport,
  "Failed to answer the report",
  async (ctx, { reportId, resolution }) => {
    await requireSuperAdmin(ctx.db, ctx.userId);
    const found = await moderation.getReport(ctx.db, reportId);
    // Erase first: if closing the report fails, it's still there to retry.
    if (resolution === "removed") {
      await moderation.eraseReported(ctx.db, found);
    }
    await moderation.closeReport(ctx.db, reportId, resolution, ctx.userId);
    ctx.invalidate(keys.reports());
    if (resolution === "removed" && found.bookClubId) {
      ctx.invalidate(
        keys.club(found.bookClubId),
        keys.clubDirectory(),
        keys.myClubs()
      );
    }
    if (resolution === "removed" && found.kind === "meeting") {
      ctx.invalidate(keys.meeting(found.targetId));
    }
    if (resolution === "removed" && found.kind === "person") {
      // Their name showed in every club they're in.
      ctx.invalidate(...(await clubKeys(ctx.db, found.targetId)));
    }
  }
);

export const blockPerson = implement(
  contract.blockPerson,
  "Failed to block them",
  async (ctx, person) => {
    if (person.userId === ctx.userId) {
      throw new UserError("You can't block yourself");
    }
    if (!(await consumeRateLimit(ctx.db, BLOCK_LIMIT, ctx.userId))) {
      throw new UserError("Too many blocks today. Please try again tomorrow.");
    }
    // Only someone they can see, so ids can't be tried out.
    await moderation.loadVisiblePerson(ctx.viewer, person);
    await blocks.blockPerson(ctx.db, ctx.userId, person.userId);
    ctx.invalidate(
      keys.blockedPeople(),
      keys.clubDirectory(),
      ...(await clubKeys(ctx.db, ctx.userId))
    );
  }
);

export const unblockPerson = implement(
  contract.unblockPerson,
  "Failed to unblock them",
  async (ctx, { userId }) => {
    await blocks.unblockPerson(ctx.db, ctx.userId, userId);
    ctx.invalidate(
      keys.blockedPeople(),
      keys.clubDirectory(),
      ...(await clubKeys(ctx.db, ctx.userId))
    );
  }
);

export const listBlockedPeople = implement(
  contract.listBlockedPeople,
  "Failed to load who you blocked",
  async (ctx) => ({ people: await blocks.getBlockedPeople(ctx.viewer) })
);

export const suspendAccount = implement(
  contract.suspendAccount,
  "Failed to suspend the account",
  async (ctx, { userId }) => {
    await requireSuperAdmin(ctx.db, ctx.userId);
    const theirs = await clubKeys(ctx.db, userId);
    await users.suspendAccount(ctx.db, userId);
    ctx.invalidate(keys.reports(), keys.clubDirectory(), ...theirs);
  }
);

export const restoreAccount = implement(
  contract.restoreAccount,
  "Failed to restore the account",
  async (ctx, { userId }) => {
    await requireSuperAdmin(ctx.db, ctx.userId);
    await users.restoreAccount(ctx.db, userId);
    ctx.invalidate(keys.reports());
  }
);
