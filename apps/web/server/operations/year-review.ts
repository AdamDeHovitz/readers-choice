import "server-only";
import { keys } from "@readers-choice/contract/keys";
import { year as yearSchema } from "@readers-choice/contract/schemas";
import * as contract from "@readers-choice/contract/year-review";
import { UserError } from "@readers-choice/core/user-error";
import {
  AWARDS,
  computeYearReview,
} from "@readers-choice/core/year-review/awards";
import {
  defaultYearReviewYear,
  yearReviewBlocker,
} from "@readers-choice/core/year-review/season";
import { loadForMember, requireAdmin } from "../authz";
import { implement } from "../operation";
import { getBookClubYears } from "../rankings";
import { refuseObjectionableEdit } from "../content-filter";
import * as yearReview from "../year-review";

const AWARD_KEYS = new Set(AWARDS.map((a) => a.key));

/** Past years are always open; this year only in Nov–Dec; never the future. */
function requireOpen(year: number): void {
  const blocker = yearReviewBlocker(year);
  if (blocker) throw new UserError(blocker);
}

/**
 * The year in review, computed live. Members see nothing until an admin
 * publishes it, and then only the visible awards that have enough data.
 */
export const getYearReview = implement(
  contract.getYearReview,
  "Failed to load the year in review",
  async (ctx, { bookClubId, year }) => {
    requireOpen(year);
    const {
      membership,
      data: [row, pickYears],
    } = await loadForMember(ctx, bookClubId, () =>
      Promise.all([
        yearReview.getYearReviewRow(ctx.db, bookClubId, year),
        getBookClubYears(ctx.db, bookClubId),
      ])
    );
    const canEdit = membership.isAdmin;
    const years = [...new Set([...pickYears, defaultYearReviewYear(), year])]
      .filter(
        (y) => yearSchema.safeParse(y).success && yearReviewBlocker(y) === null
      )
      .sort((a, b) => b - a);

    if (!canEdit && !row.publishedAt) {
      return {
        year,
        years,
        canEdit,
        publishedAt: null,
        canPublish: false,
        awards: [],
      };
    }

    const input = await yearReview.loadYearReviewInput(
      ctx.db,
      bookClubId,
      year
    );
    const awards = computeYearReview(input)
      .map((award) => {
        const settings =
          row.awardSettings.get(award.key) ?? yearReview.DEFAULT_AWARD_SETTINGS;
        return {
          key: award.key,
          title: settings.title ?? award.title,
          defaultTitle: award.title,
          description: award.description,
          kind: award.kind,
          reveals: award.reveals,
          display: award.display,
          note: settings.note,
          hidden: settings.hidden,
          outcome: award.outcome,
        };
      })
      .filter(
        (award) =>
          canEdit || (!award.hidden && award.outcome.status === "ready")
      );
    return {
      year,
      years,
      canEdit,
      publishedAt: row.publishedAt,
      canPublish: canEdit && input.meetings.some((m) => m.pick !== null),
      awards,
    };
  }
);

export const updateYearReviewAward = implement(
  contract.updateYearReviewAward,
  "Failed to update the award",
  async (ctx, { bookClubId, year, awardKey, hidden, title, note }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can edit the year in review"
    );
    requireOpen(year);
    if (!AWARD_KEYS.has(awardKey)) throw new UserError("Unknown award");
    const current = async () =>
      (
        await yearReview.getYearReviewRow(ctx.db, bookClubId, year)
      ).awardSettings.get(awardKey);
    await refuseObjectionableEdit(
      "club",
      title,
      async () => (await current())?.title ?? null
    );
    await refuseObjectionableEdit(
      "club",
      note,
      async () => (await current())?.note ?? null
    );
    // An empty title or note goes back to the default; a missing one is
    // left as it is.
    await yearReview.setYearReviewAward(ctx.db, bookClubId, year, awardKey, {
      ...(hidden !== undefined && { hidden }),
      ...(title !== undefined && { title: title || null }),
      ...(note !== undefined && { note: note || null }),
    });
    ctx.invalidate(keys.clubYearReview(bookClubId, year));
  }
);

export const setYearReviewPublished = implement(
  contract.setYearReviewPublished,
  "Failed to update the year in review",
  async (ctx, { bookClubId, year, published }) => {
    await requireAdmin(
      ctx.db,
      bookClubId,
      ctx.userId,
      "Only admins can publish the year in review"
    );
    requireOpen(year);
    await yearReview.setYearReviewPublished(
      ctx.db,
      bookClubId,
      year,
      published ? ctx.userId : null
    );
    ctx.invalidate(keys.clubYearReview(bookClubId, year));
  }
);
