/**
 * The year-in-review awards. Each award reads YearStats and names its
 * winners (ties share the award) and runners-up, or says why there isn't
 * enough data yet. Admins curate the list; nothing here is stored.
 *
 * Every award counts only meetings that had votes (see YearStats.meetings),
 * and awards for people only go to current members. Keep awards kind: an
 * admin reviews each one, but there are no "least likely to win" prizes.
 */

import {
  notEnough,
  type AwardDefinition,
  type AwardDisplay,
  type AwardKind,
  type AwardOutcome,
  type AwardReveals,
} from "./award";
import { BOOK_AWARDS } from "./book-awards";
import { CLUB_AWARDS } from "./club-awards";
import { MEMBER_AWARDS } from "./member-awards";
import { buildYearStats, type YearReviewInput } from "./stats";

export interface ComputedAward {
  key: string;
  title: string;
  description: string;
  kind: AwardKind;
  reveals: AwardReveals | null;
  display: AwardDisplay;
  outcome: AwardOutcome;
}

/** In the order the page shows them. */
export const AWARDS: AwardDefinition[] = [
  ...CLUB_AWARDS,
  ...MEMBER_AWARDS,
  ...BOOK_AWARDS,
];

export function computeYearReview(input: YearReviewInput): ComputedAward[] {
  const stats = buildYearStats(input);
  return AWARDS.map(({ compute, reveals, display, ...award }) => ({
    ...award,
    reveals: reveals ?? null,
    display: display ?? "winner",
    // The club's numbers also count picks made without a vote.
    outcome:
      stats.meetings.length === 0 && award.kind !== "club"
        ? notEnough(`No meetings had votes in ${stats.year}.`)
        : compute(stats),
  }));
}
