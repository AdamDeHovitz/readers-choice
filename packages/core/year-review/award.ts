/** What an award is, and how its candidates become winners. */

import { compare, type YearStats } from "./stats";

export interface AwardEntry {
  /** 1 for the winners; ties share a place (1, 1, 3). */
  place: number;
  name: string;
  stat: string;
  detail: string | null;
  coverUrl: string | null;
  /** The book an award for books went to. */
  bookId: string | null;
}

export type AwardOutcome =
  | { status: "ready"; winners: AwardEntry[]; runnersUp: AwardEntry[] }
  | { status: "not_enough_data"; reason: string };

export type AwardKind = "club" | "book" | "member";

/**
 * How to present the result: "podium" ranks 1st, 2nd and 3rd; "winner"
 * features the winners and mentions runners-up in passing.
 */
export type AwardDisplay = "podium" | "winner";

export interface AwardDefinition {
  key: string;
  title: string;
  /** How it's worked out, in a sentence readers can check. */
  description: string;
  kind: AwardKind;
  /**
   * What publishing it tells members that the site otherwise keeps private:
   * who nominated what, or how people voted. Admins see a warning.
   */
  reveals?: AwardReveals;
  /** Defaults to "winner". */
  display?: AwardDisplay;
  compute: (stats: YearStats) => AwardOutcome;
}

export type AwardReveals = "nominations" | "ballots";

/** Minimum samples, so one lucky pick can't take a title. */
export const THRESHOLDS = {
  /** Meetings an award comparing meetings needs. */
  meetings: 2,
  /** Nominations a member needs for per-nomination rates. */
  nominations: 3,
  /** Ballots a member needs for per-ballot habits. */
  ballots: 4,
  /** Meetings a pair needs in common to be compared. */
  sharedMeetings: 4,
  /** Members who ranked the year's books, for ranking awards. */
  rankers: 3,
  /** Books a pair needs to have both ranked to be compared. */
  sharedBooks: 5,
} as const;

export type Direction = "high" | "low";

export interface Candidate {
  score: number;
  entry: AwardEntry;
}

/**
 * Winners are every candidate tied for the best score. Runners-up are
 * everyone else who places 2nd or 3rd (ties share a place, so 1, 1, 3), or
 * nobody when `runnersUp` is false. A tie is never split. Too few
 * candidates means there isn't enough data.
 */
export function podium(
  candidates: Candidate[],
  direction: Direction,
  reason: string,
  minCandidates: number = THRESHOLDS.meetings,
  runnersUp = true
): AwardOutcome {
  if (candidates.length < minCandidates || candidates.length === 0) {
    return notEnough(reason);
  }
  const sign = direction === "high" ? -1 : 1;
  const sorted = [...candidates].sort(
    (a, b) => sign * (a.score - b.score) || compare(a.entry.name, b.entry.name)
  );
  const placed = sorted.map((c) => ({
    ...c.entry,
    place: 1 + sorted.findIndex((d) => Math.abs(d.score - c.score) < 1e-9),
  }));
  return ready(
    placed.filter((e) => e.place === 1),
    runnersUp ? placed.filter((e) => e.place > 1 && e.place <= 3) : []
  );
}

export function ready(
  winners: AwardEntry[],
  runnersUp: AwardEntry[] = []
): AwardOutcome {
  return { status: "ready", winners, runnersUp };
}

export function notEnough(reason: string): AwardOutcome {
  return { status: "not_enough_data", reason };
}

export function entry(
  name: string,
  stat: string,
  detail: string | null = null
): AwardEntry {
  return { place: 1, name, stat, detail, coverUrl: null, bookId: null };
}

export function book(
  o: { bookId: string; title: string; coverUrl: string | null },
  stat: string,
  detail: string | null
): AwardEntry {
  return {
    place: 1,
    name: o.title,
    stat,
    detail,
    coverUrl: o.coverUrl,
    bookId: o.bookId,
  };
}

export function memberName(s: YearStats, userId: string): string {
  return s.members.get(userId)?.name ?? "A former member";
}
