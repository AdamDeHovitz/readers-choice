import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/libraries";
import {
  getBookAvailability,
  lookupLibrary,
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

// Each check is a request per book and library. Opening a meeting makes one.
const AVAILABILITY_LIMIT: RateLimitRule = {
  scope: "library-availability:user",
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

export const addLibrary = implement(
  contract.addLibrary,
  "Couldn't add the library. Please try again.",
  async (ctx, { key }) => {
    const mine = await libraries.getMyLibraries(ctx.viewer);
    if (mine.some((library) => library.key === key)) return;
    if (mine.length >= MAX_LIBRARIES) {
      throw new UserError(`You can add up to ${MAX_LIBRARIES} libraries.`);
    }
    // OverDrive's name for it, never one from the client.
    const library = await lookupLibrary(key);
    if (!library) {
      throw new UserError("That library isn't available on Libby.");
    }
    await libraries.setMyLibraries(ctx.viewer, [...mine, library]);
    ctx.invalidate(keys.myLibraries());
  }
);

export const removeLibrary = implement(
  contract.removeLibrary,
  "Couldn't remove the library. Please try again.",
  async (ctx, { key }) => {
    const mine = await libraries.getMyLibraries(ctx.viewer);
    await libraries.setMyLibraries(
      ctx.viewer,
      mine.filter((library) => library.key !== key)
    );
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
    const [mine, books, allowed] = await Promise.all([
      libraries.getMyLibraries(viewer),
      getNominatedBooks(db, meetingId),
      consumeRateLimit(db, AVAILABILITY_LIMIT, userId),
    ]);
    if (!allowed) {
      throw new UserError("Too many library checks. Try again in a minute.");
    }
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
