/**
 * The raw facts of a club's year, and the per-meeting numbers every award
 * reads. Pure and deterministic: the same rows always give the same review.
 */

import { seedFromString } from "../meeting-ballots";
import {
  runHybridIRV,
  type ApprovalBallot,
  type RankedBallot,
  type TallyRules,
} from "../voting-algorithm";

export interface YearMember {
  userId: string;
  name: string;
  joinedAt: string | null;
}

export interface YearOption {
  optionId: string;
  bookId: string;
  title: string;
  author: string;
  coverUrl: string | null;
  pageCount: number | null;
  addedBy: string | null;
  createdAt: string | null;
}

/** A book the club picked, whether or not it was voted on. */
export interface YearPick {
  bookId: string;
  title: string;
  coverUrl: string | null;
  pageCount: number | null;
}

export interface YearMeeting {
  id: string;
  meetingDate: string;
  votingDeadline: string | null;
  tallyRules: TallyRules;
  /** The finalized pick; null until an admin finalizes the meeting. */
  pick: YearPick | null;
  /** Who suggested the meeting's theme, if it had one. */
  themeSubmittedBy: string | null;
  options: YearOption[];
  /** Built with buildMeetingBallots, so only current members count. */
  approvalBallots: ApprovalBallot[];
  rankedBallots: RankedBallot[];
  /**
   * When each voter last changed their ballot. Saving a ranked ballot
   * rewrites its rows, so the first vote time isn't recorded anywhere.
   */
  lastVoteAt: { userId: string; at: string }[];
}

export interface YearRanking {
  userId: string;
  bookId: string;
  rank: number | null;
}

/** A book in members' year rankings. */
export interface RankedBook {
  bookId: string;
  title: string;
  coverUrl: string | null;
}

export interface YearReviewInput {
  year: number;
  /** Current members. Awards for people only go to them. */
  members: YearMember[];
  /** Meetings whose voting has closed. */
  meetings: YearMeeting[];
  /** Personal year rankings for `year`, the rows the Club ranking reads. */
  rankings: YearRanking[];
  /**
   * The books in `rankings`. Awards from rankings name books from here, not
   * from the year's nominations, so they match the Club ranking even for a
   * book picked without a vote.
   */
  rankedBooks: RankedBook[];
}

export interface Ballot {
  userId: string;
  method: "approval" | "ranked";
  /** Options the voter approved or ranked at all. */
  included: Set<string>;
  /** Ranked option ids, best first (empty for approval ballots). */
  order: string[];
  /** Per option: 1 for an approval, (N - position) / N for a ranking, else 0. */
  scores: Map<string, number>;
}

export interface RoundSummary {
  /** Round-1 support, highest first. */
  first: { optionId: string; support: number }[];
  /** Support in the round the winner was declared, highest first. */
  final: { optionId: string; support: number }[];
  activeVoters: number;
  roundCount: number;
}

export interface MeetingStats {
  meeting: YearMeeting;
  /** Sorted by option id, the order the tally uses. */
  options: YearOption[];
  optionById: Map<string, YearOption>;
  ballots: Ballot[];
  /** How many ballots include each option. */
  coverage: Map<string, number>;
  /** The finalized pick's option. */
  winner: YearOption | null;
  /** The replayed tally, when it agrees with the finalized pick. */
  rounds: RoundSummary | null;
}

export interface YearStats {
  year: number;
  members: Map<string, YearMember>;
  /**
   * Meetings with at least one ballot, oldest first. Meetings entered after
   * the fact (no votes) are left out of every award.
   */
  meetings: MeetingStats[];
  rankings: YearRanking[];
  rankedBooks: Map<string, RankedBook>;
  /** Every book nominated in the year, including meetings without votes. */
  books: Map<string, YearOption>;
  /**
   * Every finalized pick in the year, oldest first, including meetings
   * without votes (a book chosen outright, or entered after the fact). A
   * book picked at two meetings counts twice.
   */
  picks: YearPick[];
}

export function buildYearStats(input: YearReviewInput): YearStats {
  const meetings = input.meetings
    .map(meetingStats)
    .filter((m) => m.ballots.length > 0 && m.options.length > 0)
    .sort((a, b) =>
      compare(
        a.meeting.meetingDate,
        b.meeting.meetingDate,
        a.meeting.id,
        b.meeting.id
      )
    );
  return {
    year: input.year,
    members: new Map(input.members.map((m) => [m.userId, m])),
    meetings,
    rankings: input.rankings,
    rankedBooks: new Map(input.rankedBooks.map((b) => [b.bookId, b])),
    books: new Map(
      input.meetings.flatMap((m) => m.options.map((o) => [o.bookId, o]))
    ),
    picks: [...input.meetings]
      .sort((a, b) => compare(a.meetingDate, b.meetingDate, a.id, b.id))
      .flatMap((m) => m.pick ?? []),
  };
}

function meetingStats(meeting: YearMeeting): MeetingStats {
  const options = [...meeting.options].sort((a, b) =>
    compare(a.optionId, b.optionId)
  );
  const optionById = new Map(options.map((o) => [o.optionId, o]));
  const n = options.length;

  const ballots: Ballot[] = [];
  for (const b of meeting.approvalBallots) {
    const included = new Set(
      b.approvedBookIds.filter((id) => optionById.has(id))
    );
    if (included.size === 0) continue;
    ballots.push({
      userId: b.voterId,
      method: "approval",
      included,
      order: [],
      scores: new Map([...included].map((id) => [id, 1])),
    });
  }
  for (const b of meeting.rankedBallots) {
    const order = [...b.rankings]
      .sort((x, y) => x.rank - y.rank)
      .map((r) => r.bookId)
      .filter((id, i, all) => optionById.has(id) && all.indexOf(id) === i);
    if (order.length === 0) continue;
    ballots.push({
      userId: b.voterId,
      method: "ranked",
      included: new Set(order),
      order,
      scores: new Map(order.map((id, i) => [id, (n - i) / n])),
    });
  }

  const coverage = new Map(options.map((o) => [o.optionId, 0]));
  for (const ballot of ballots) {
    for (const id of ballot.included) coverage.set(id, coverage.get(id)! + 1);
  }

  const winner = options.find((o) => o.bookId === meeting.pick?.bookId) ?? null;

  return {
    meeting,
    options,
    optionById,
    ballots,
    coverage,
    winner,
    rounds: winner ? replayRounds(meeting, options, winner) : null,
  };
}

function replayRounds(
  meeting: YearMeeting,
  options: YearOption[],
  winner: YearOption
): RoundSummary | null {
  if (meeting.approvalBallots.length + meeting.rankedBallots.length === 0) {
    return null;
  }
  const result = runHybridIRV(
    options.map((o) => o.optionId),
    meeting.approvalBallots,
    meeting.rankedBallots,
    seedFromString(meeting.id),
    meeting.tallyRules
  );
  // An admin can finalize a different book than the tally picked; round
  // stats would then describe a race the winner didn't win.
  if (result.winner !== winner.optionId) return null;
  const first = result.rounds[0];
  const final = result.rounds.find((r) => r.winner === winner.optionId);
  if (!first || !final) return null;
  const bySupport = (s: { bookId: string; support: number }[]) =>
    s
      .map(({ bookId, support }) => ({ optionId: bookId, support }))
      .sort((a, b) => b.support - a.support || compare(a.optionId, b.optionId));
  return {
    first: bySupport(first.bookSupport),
    final: bySupport(final.bookSupport),
    activeVoters: first.activeVoters,
    roundCount: final.round,
  };
}

/** Compare strings pairwise, left to right. */
export function compare(...pairs: string[]): number {
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    if (pairs[i] < pairs[i + 1]) return -1;
    if (pairs[i] > pairs[i + 1]) return 1;
  }
  return 0;
}
