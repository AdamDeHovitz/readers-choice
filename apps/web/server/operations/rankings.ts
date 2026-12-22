import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/rankings";
import { requireMember } from "../authz";
import { implement } from "../operation";
import * as rankings from "../rankings";

export const getMyRanking = implement(
  contract.getMyRanking,
  "Failed to load your ranking",
  async (ctx, { bookClubId, year: requested }) => {
    await requireMember(ctx.db, bookClubId, ctx.userId);
    const years = await rankings.getBookClubYears(ctx, bookClubId);
    const year = years.find((y) => y === requested) ?? years[0] ?? null;
    const books =
      year === null ? [] : await rankings.getYearBooks(ctx, bookClubId, year);
    return { year, years, books };
  }
);

export const saveMyRanking = implement(
  contract.saveMyRanking,
  "Failed to save your ranking",
  async (ctx, { bookClubId, year, ranking, notRead }) => {
    await requireMember(
      ctx.db,
      bookClubId,
      ctx.userId,
      "You must be a member to save rankings"
    );
    await rankings.saveYearRankings(
      ctx.db,
      ctx.userId,
      bookClubId,
      year,
      ranking,
      notRead
    );
    // Some awards are worked out from rankings.
    ctx.invalidate(
      keys.clubRankings(bookClubId),
      keys.clubYearReview(bookClubId, year)
    );
  }
);

export const getClubRanking = implement(
  contract.getClubRanking,
  "Failed to load the club's ranking",
  async (ctx, { bookClubId, year: requested }) => {
    await requireMember(ctx.db, bookClubId, ctx.userId);
    const years = await rankings.getYearsWithRankings(ctx, bookClubId);
    const thisYear = new Date().getUTCFullYear();
    const year =
      years.find((y) => y === requested) ??
      years.find((y) => y === thisYear) ??
      years[0] ??
      thisYear;
    return {
      year,
      years,
      ...(await rankings.getGlobalRankings(ctx, bookClubId, year)),
    };
  }
);

export const getBookReaders = implement(
  contract.getBookReaders,
  "Failed to load rankings",
  async (ctx, { bookClubId, bookId, year }) => {
    await requireMember(ctx.db, bookClubId, ctx.userId);
    return {
      readers: await rankings.getIndividualBookRankings(
        ctx,
        bookClubId,
        bookId,
        year
      ),
    };
  }
);
