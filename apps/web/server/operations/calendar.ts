import "server-only";
import * as contract from "@readers-choice/contract/calendar";
import { requireMember } from "../authz";
import { getOrCreateFeedToken, resetFeedToken } from "../calendar";
import { implement } from "../operation";

const MEMBERS_ONLY = "Only members can subscribe to the club calendar";

export const getCalendarFeed = implement(
  contract.getCalendarFeed,
  "Failed to load calendar link",
  async ({ db, userId }, { bookClubId }) => {
    await requireMember(db, bookClubId, userId, MEMBERS_ONLY);
    return { token: await getOrCreateFeedToken(db, bookClubId, userId) };
  }
);

/** The old link stops working. */
export const resetCalendarFeed = implement(
  contract.resetCalendarFeed,
  "Failed to reset calendar link",
  async ({ db, userId }, { bookClubId }) => {
    await requireMember(db, bookClubId, userId, MEMBERS_ONLY);
    return { token: await resetFeedToken(db, bookClubId, userId) };
  }
);
