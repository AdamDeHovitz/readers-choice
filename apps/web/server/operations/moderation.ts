import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/moderation";
import { UserError } from "@readers-choice/core/user-error";
import { isSuperAdmin } from "../authz";
import { getMyBookClubs } from "../clubs";
import type { Db } from "../db";
import * as moderation from "../moderation";
import { implement } from "../operation";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";

const REPORT_LIMIT: RateLimitRule = {
  scope: "report:user",
  limit: 30,
  windowSeconds: 60 * 60,
};

async function requireSuperAdmin(db: Db, userId: string): Promise<void> {
  if (!(await isSuperAdmin(db, userId))) {
    throw new UserError("Only super admins can do this");
  }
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
    return { reports: await moderation.getOpenReports(ctx.db) };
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
      const person = { db: ctx.db, userId: found.targetId };
      const theirClubs = await getMyBookClubs(person);
      ctx.invalidate(...theirClubs.map((club) => keys.club(club.id)));
    }
  }
);
