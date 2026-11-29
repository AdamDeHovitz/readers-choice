/**
 * When a year's review can be opened. Past years are always open, so admins
 * can review and publish 2025 at any time. The current year opens only in
 * November and December (UTC), so nobody sees a nearly empty review in
 * January. Future years never open.
 */

/** First month (0-based) the current year's review opens: November. */
const FIRST_MONTH = 10;

export function isYearReviewSeason(now: Date = new Date()): boolean {
  return now.getUTCMonth() >= FIRST_MONTH;
}

/** Why a year's review can't be opened now, or null if it can. */
export function yearReviewBlocker(
  year: number,
  now: Date = new Date()
): string | null {
  const thisYear = now.getUTCFullYear();
  if (year > thisYear) return `The ${year} year in review isn't open yet.`;
  if (year === thisYear && !isYearReviewSeason(now)) {
    return `The ${year} year in review opens in November.`;
  }
  return null;
}

/** The year to show by default: this year in season, else last year. */
export function defaultYearReviewYear(now: Date = new Date()): number {
  const thisYear = now.getUTCFullYear();
  return isYearReviewSeason(now) ? thisYear : thisYear - 1;
}
