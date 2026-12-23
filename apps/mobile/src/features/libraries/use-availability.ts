import {
  getMeetingAvailability,
  getMyLibraries,
} from "@readers-choice/contract/libraries";
import {
  summarizeAvailability,
  summaryText,
  type LibraryAvailability,
} from "@readers-choice/core/libraries/overdrive";
import { useOperationQuery } from "@/api/queries";
import type { Availability } from "./availability-line";

/**
 * How soon the member could borrow each of a meeting's books. The ballot and
 * a book's sheet share one lookup. Without libraries, there's nothing to look
 * up, only an invitation to choose some.
 */
export function useAvailability(meetingId: string) {
  const mine = useOperationQuery(getMyLibraries, {});
  const hasLibraries = mine.data && mine.data.libraries.length > 0;
  const lookup = useOperationQuery(
    getMeetingAvailability,
    { meetingId },
    { enabled: !!hasLibraries }
  );
  /** Undefined while looking, if it failed, or for a book added since. */
  const at = (bookOptionId: string): LibraryAvailability[] | undefined =>
    hasLibraries
      ? lookup.data?.books.find((b) => b.bookOptionId === bookOptionId)
          ?.libraries
      : undefined;
  return {
    mine,
    /** Undefined until it's known. */
    hasLibraries,
    lookup,
    /** For a ballot row; null when there's nothing to say. */
    line: (bookOptionId: string): Availability | null => {
      if (!hasLibraries) return null;
      const results = at(bookOptionId);
      if (results) {
        const summary = summarizeAvailability(results);
        return {
          ...summaryText(summary),
          format: "format" in summary ? summary.format : undefined,
          available: summary.kind === "available",
        };
      }
      if (lookup.isLoading) return { headline: "Checking Libby…" };
      return lookup.isError ? { headline: "Couldn't check Libby" } : null;
    },
    at,
  };
}
