import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/rankings";
import { loadForMember, requireMember } from "../authz";
import { implement } from "../operation";
import * as rankings from "../rankings";

export const getMyRanking = implement(
  contract.getMyRanking,
  "Failed to load your ranking",
  async (ctx, { bookClubId, year: requested }) => {
    const { data } = await loadForMember(ctx, bookClubId, () =>
      rankings.getMyRanking(ctx, bookClubId, requested)
    );
    return data;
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
      keys.clubBooks(bookClubId),
      keys.clubYearReview(bookClubId, year)
    );
  }
);

export const getClubRanking = implement(
  contract.getClubRanking,
  "Failed to load the club's ranking",
  async (ctx, { bookClubId, year: requested }) => {
    const { data } = await loadForMember(ctx, bookClubId, () =>
      rankings.getClubRanking(ctx.db, bookClubId, requested)
    );
    return data;
  }
);

export const getBookReaders = implement(
  contract.getBookReaders,
  "Failed to load rankings",
  async (ctx, { bookClubId, bookId, year }) => {
    const { data: years } = await loadForMember(ctx, bookClubId, () =>
      rankings.getBookRankings(ctx.db, bookClubId, [bookId], year)
    );
    return { readers: years.at(0)?.readers ?? [] };
  }
);
