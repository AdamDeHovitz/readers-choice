/**
 * The year in review is a year-end event: it's open only in November and
 * December (UTC), so nobody sees a nearly empty review in January.
 */

/** First month (0-based) the year in review is open: November. */
const FIRST_MONTH = 10;

export function isYearReviewSeason(now: Date = new Date()): boolean {
  return now.getUTCMonth() >= FIRST_MONTH;
}

/**
 * Why a year's review can't be opened now, or null if it can. Past years
 * can be revisited during the season; the current year only once it opens.
 */
export function yearReviewBlocker(
  year: number,
  now: Date = new Date()
): string | null {
  if (!isYearReviewSeason(now)) {
    return "The year in review opens in November.";
  }
  if (year > now.getUTCFullYear()) {
    return `The ${year} year in review isn't open yet.`;
  }
  return null;
}
