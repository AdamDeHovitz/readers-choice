import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/libraries";
import {
  getBookAvailability,
  isLibraryKey,
  MAX_LIBRARIES,
  searchLibraryDirectory,
} from "@readers-choice/core/libraries/overdrive";
import { UserError } from "@readers-choice/core/user-error";
import { requireMember } from "../authz";
import * as libraries from "../libraries";
import { getMeetingContext, getNominatedBooks } from "../meetings";
import { implement } from "../operation";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";

// Each search proxies a request to Libby's directory; keep that polite.
const SEARCH_LIMIT: RateLimitRule = {
  scope: "library-search:user",
  limit: 30,
  windowSeconds: 60,
};

export const getMyLibraries = implement(
  contract.getMyLibraries,
  "Failed to load your libraries",
  async ({ viewer }) => ({ libraries: await libraries.getMyLibraries(viewer) })
);

export const searchLibraries = implement(
  contract.searchLibraries,
  "Library search is unavailable right now.",
  async ({ db, userId }, { query }) => {
    if (query.length < 2) return { libraries: [] };
    if (!(await consumeRateLimit(db, SEARCH_LIMIT, userId))) {
      throw new UserError("Too many searches. Try again in a minute.");
    }
    return { libraries: (await searchLibraryDirectory(query)).slice(0, 10) };
  }
);

export const saveMyLibraries = implement(
  contract.saveMyLibraries,
  "Couldn't save your libraries. Please try again.",
  async (ctx, input) => {
    if (!input.keys.every(isLibraryKey)) {
      throw new UserError("Please choose libraries from the search results.");
    }
    const unique = [...new Set(input.keys)];
    if (unique.length > MAX_LIBRARIES) {
      throw new UserError(`You can add up to ${MAX_LIBRARIES} libraries.`);
    }
    const resolved = await libraries.resolveLibraries(ctx.viewer, unique);
    if (!resolved) {
      throw new UserError("One of those libraries isn't available on Libby.");
    }
    await libraries.setMyLibraries(ctx.viewer, resolved);
    ctx.invalidate(keys.myLibraries());
  }
);

/** One lookup per book and library, all at once; none of them can fail it. */
export const getMeetingAvailability = implement(
  contract.getMeetingAvailability,
  "Failed to check your libraries",
  async ({ db, userId, viewer }, { meetingId }) => {
    const { bookClubId } = await getMeetingContext(db, meetingId);
    await requireMember(db, bookClubId, userId);
    const [mine, books] = await Promise.all([
      libraries.getMyLibraries(viewer),
      getNominatedBooks(db, meetingId),
    ]);
    return {
      books: await Promise.all(
        books.map(async ({ bookOptionId, title, author }) => ({
          bookOptionId,
          libraries: await getBookAvailability(title, author, mine),
        }))
      ),
    };
  }
);
