import { z } from "zod";
import { MAX_LIBRARIES } from "@readers-choice/core/libraries/overdrive";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { rowId } from "./schemas";

const library = z.object({
  /** OverDrive's id for the library, e.g. "nypl". */
  key: z.string(),
  name: z.string(),
});

export const getMyLibraries = defineContract({
  name: "libraries.mine",
  kind: "query",
  description:
    "Get the public libraries the user borrows from on Libby, in their chosen order.",
  input: z.object({}),
  output: z.object({ libraries: z.array(library) }),
  cacheKey: () => keys.myLibraries(),
});

export const searchLibraries = defineContract({
  name: "libraries.search",
  kind: "query",
  description:
    "Search the libraries that lend on Libby by name, city or ZIP code. Returns up to ten. Pass a result's key to libraries.save.",
  input: z.object({ query: z.string().trim().max(100) }),
  output: z.object({
    libraries: z.array(
      library.extend({
        /** e.g. "Public Library", "College Library". */
        type: z.string(),
        /** "Brooklyn, NY". */
        location: z.string().nullable(),
      })
    ),
  }),
});

export const saveMyLibraries = defineContract({
  name: "libraries.save",
  kind: "mutation",
  description: `Replace the user's libraries with these keys from libraries.search, in order. Up to ${MAX_LIBRARIES}; an empty list removes them all.`,
  input: z.object({ keys: z.array(z.string()) }),
  output: z.void(),
});

export const getMeetingAvailability = defineContract({
  name: "libraries.meetingAvailability",
  kind: "query",
  description:
    "See how long the wait is on Libby, at each of the user's libraries, for every book nominated for a meeting. Members only.",
  input: z.object({ meetingId: rowId }),
  output: z.object({
    books: z.array(
      z.object({
        bookOptionId: z.string(),
        /** One per library, in the user's order. */
        libraries: z.array(
          z.object({
            library,
            /** Editions to borrow; empty if the library has none. */
            formats: z.array(
              z.object({
                format: z.enum(["ebook", "audiobook"]),
                url: z.string(),
                status: z.enum(["available", "waitlist"]),
                /** Null when the library doesn't say. */
                estimatedWaitDays: z.number().int().nullable(),
              })
            ),
            /** The library's catalog, searched for this book. */
            searchUrl: z.string(),
          })
        ),
      })
    ),
  }),
  cacheKey: ({ meetingId }) => keys.meetingAvailability(meetingId),
});
