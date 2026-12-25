/**
 * Hybrid Instant Runoff Voting Algorithm
 *
 * Combines approval voting and ranked choice voting using IRV-style elimination.
 *
 * Algorithm:
 * 1. Count "support" for each book = approvals + first-choice rankings
 * 2. If any book has support from >50% of non-exhausted voters, it wins
 *    (approval voters can give several books a majority: the most support
 *    wins, and a tie for most is broken as below)
 * 3. Otherwise, eliminate book with lowest support
 *    - Tiebreakers depend on the meeting's TallyRules (see
 *      tie-break.ts)
 * 4. Transfer ranked voters whose top choice was eliminated to their next choice
 * 5. Approval voters whose book is eliminated lose that support (no transfer)
 * 6. Voters with no remaining approved/ranked books are "exhausted"
 * 7. Repeat until winner or one book remains
 */

import {
  breakTie,
  breakTieV1,
  type BallotPositions,
  type TiebreakReason,
} from "./tie-break";
import { seededRandom } from "./seeded-random";

export interface ApprovalBallot {
  voterId: string;
  approvedBookIds: string[];
}

export interface RankedBallot {
  voterId: string;
  rankings: { bookId: string; rank: number }[];
}

/**
 * Which tie-breaking rules a meeting is counted with. A meeting keeps the
 * rules it was voted under, so changing them never rewrites a past result.
 * - 1: ties for last are broken by approval votes (approval ballots only),
 *   then at random; a tie for the most support goes to the first candidate.
 * - 2: ties for last and for the most support are broken by whole ballots
 *   from both pools (see breakTie).
 */
export type TallyRules = 1 | 2;
export const CURRENT_TALLY_RULES: TallyRules = 2;

export type EliminationReason = "lowest_support" | TiebreakReason;

export interface EliminationRound {
  round: number;
  bookSupport: {
    bookId: string;
    support: number;
  }[];
  eliminated: {
    bookId: string;
    reason: EliminationReason;
  } | null;
  transfers: {
    fromBookId: string;
    toBookId: string;
    count: number;
  }[];
  exhaustedVoters: number;
  activeVoters: number;
  majorityThreshold: number;
  winner: string | null;
  /** How the winner was chosen among books tied for the most support */
  winnerTiebreak: TiebreakReason | null;
}

export interface VotingResult {
  winner: string | null;
  rounds: EliminationRound[];
  voterBreakdown: {
    approvalVoters: number;
    rankedVoters: number;
    totalVoters: number;
  };
}

/** The ballots by voter, with votes for books that aren't candidates dropped. */
interface CandidateBallots {
  approved: Map<string, Set<string>>;
  /** Book ids, best first. */
  ranked: Map<string, string[]>;
}

function toCandidateBallots(
  bookIds: string[],
  approvalBallots: ApprovalBallot[],
  rankedBallots: RankedBallot[]
): CandidateBallots {
  const candidates = new Set(bookIds);
  return {
    approved: new Map(
      approvalBallots.map((ballot) => [
        ballot.voterId,
        new Set(ballot.approvedBookIds.filter((id) => candidates.has(id))),
      ])
    ),
    ranked: new Map(
      rankedBallots.map((ballot) => {
        const byRank = ballot.rankings
          .filter((r) => candidates.has(r.bookId))
          // Equal ranks go by candidate position, so the outcome never
          // depends on the order rows were loaded in.
          .sort(
            (a, b) =>
              a.rank - b.rank ||
              bookIds.indexOf(a.bookId) - bookIds.indexOf(b.bookId)
          );
        // A book ranked more than once only counts at its best rank.
        return [ballot.voterId, [...new Set(byRank.map((r) => r.bookId))]];
      })
    ),
  };
}

/**
 * Whole-ballot preferences, to break ties: every approved book is position 0
 * (approval voters like them equally), ranked books their index.
 */
function toPositions({ approved, ranked }: CandidateBallots) {
  return [
    ...[...approved.values()].map(
      (books): BallotPositions => new Map([...books].map((id) => [id, 0]))
    ),
    ...[...ranked.values()].map(
      (books): BallotPositions => new Map(books.map((id, i) => [id, i]))
    ),
  ];
}

/**
 * Support for each active book, most first: one from every ballot approving
 * it, and one from every ranked ballot with it as the top remaining choice.
 * Voters with no active books left are added to `exhausted`.
 */
function countSupport(
  activeBookIds: ReadonlySet<string>,
  { approved, ranked }: CandidateBallots,
  exhausted: Set<string>
): EliminationRound["bookSupport"] {
  const support = new Map([...activeBookIds].map((id) => [id, 0]));
  const backings = [
    ...[...approved].map(([voterId, books]) => ({
      voterId,
      backed: [...books].filter((id) => activeBookIds.has(id)),
    })),
    ...[...ranked].map(([voterId, books]) => ({
      voterId,
      backed: books.filter((id) => activeBookIds.has(id)).slice(0, 1),
    })),
  ];
  for (const { voterId, backed } of backings) {
    if (exhausted.has(voterId)) continue;
    if (backed.length === 0) exhausted.add(voterId);
    for (const id of backed) support.set(id, (support.get(id) ?? 0) + 1);
  }
  return [...support]
    .map(([bookId, votes]) => ({ bookId, support: votes }))
    .sort((a, b) => b.support - a.support);
}

/** Where ranked voters go when their top remaining choice is eliminated. */
function countTransfers(
  eliminated: string,
  activeBookIds: ReadonlySet<string>,
  ranked: CandidateBallots["ranked"],
  exhausted: ReadonlySet<string>
): EliminationRound["transfers"] {
  const transfers = new Map<string, number>();
  for (const [voterId, books] of ranked) {
    if (exhausted.has(voterId)) continue;
    const [top, next] = books.filter((id) => activeBookIds.has(id));
    if (top === eliminated && next) {
      transfers.set(next, (transfers.get(next) ?? 0) + 1);
    }
  }
  return [...transfers].map(([toBookId, count]) => ({
    fromBookId: eliminated,
    toBookId,
    count,
  }));
}

/**
 * Run the Hybrid IRV algorithm on the given ballots.
 *
 * @param bookIds - List of all book IDs being voted on
 * @param approvalBallots - Approval voting ballots (each voter approves multiple books)
 * @param rankedBallots - Ranked choice ballots (each voter ranks books in preference order)
 * @param randomSeed - Optional seed for deterministic tiebreaker (for testing)
 * @param rules - Tie-breaking rules; defaults to the current ones
 * @returns VotingResult with winner and round-by-round breakdown
 */
export function runHybridIRV(
  bookIds: string[],
  approvalBallots: ApprovalBallot[],
  rankedBallots: RankedBallot[],
  randomSeed?: number,
  rules: TallyRules = CURRENT_TALLY_RULES
): VotingResult {
  // Votes for books that aren't candidates are ignored; a voter left with no
  // candidate votes is exhausted in round 1.
  const ballots = toCandidateBallots(bookIds, approvalBallots, rankedBallots);
  const positions = toPositions(ballots);
  const random = seededRandom(
    randomSeed ?? Math.floor(Math.random() * 0x100000000)
  );
  const totalVoters = new Set([
    ...ballots.approved.keys(),
    ...ballots.ranked.keys(),
  ]).size;

  const electFrom = (tied: string[]) =>
    tied.length === 1 || rules === 1
      ? { bookId: tied[0], reason: null }
      : breakTie(tied, positions, random, "strongest");

  const eliminateFrom = (
    tied: string[]
  ): NonNullable<EliminationRound["eliminated"]> => {
    if (tied.length === 1) return { bookId: tied[0], reason: "lowest_support" };
    return rules === 1
      ? breakTieV1(tied, [...ballots.approved.values()], random)
      : breakTie(tied, positions, random, "weakest");
  };

  const activeBookIds = new Set(bookIds);
  const exhausted = new Set<string>();
  const rounds: EliminationRound[] = [];
  let winner: string | null = null;

  while (activeBookIds.size > 1 && !winner) {
    const bookSupport = countSupport(activeBookIds, ballots, exhausted);
    const activeVoters = totalVoters - exhausted.size;
    const round: EliminationRound = {
      round: rounds.length + 1,
      bookSupport,
      eliminated: null,
      transfers: [],
      exhaustedVoters: exhausted.size,
      activeVoters,
      // More than half of the voters who still have a book in the running.
      majorityThreshold: Math.floor(activeVoters / 2) + 1,
      winner: null,
      winnerTiebreak: null,
    };
    rounds.push(round);

    const booksWith = (support: number) =>
      bookSupport.filter((s) => s.support === support).map((s) => s.bookId);

    const mostSupport = bookSupport[0].support;
    if (mostSupport >= round.majorityThreshold) {
      const elected = electFrom(booksWith(mostSupport));
      winner = elected.bookId;
      round.winner = elected.bookId;
      round.winnerTiebreak = elected.reason;
      break;
    }

    const leastSupport = bookSupport[bookSupport.length - 1].support;
    round.eliminated = eliminateFrom(booksWith(leastSupport));
    const { bookId } = round.eliminated;
    round.transfers = countTransfers(
      bookId,
      activeBookIds,
      ballots.ranked,
      exhausted
    );
    activeBookIds.delete(bookId);
  }

  // If only one book is left, it wins by default.
  if (!winner && activeBookIds.size === 1) {
    [winner] = activeBookIds;
    const lastRound = rounds.at(-1);
    if (lastRound) lastRound.winner = winner;
  }

  return {
    winner,
    rounds,
    voterBreakdown: {
      approvalVoters: ballots.approved.size,
      rankedVoters: ballots.ranked.size,
      totalVoters,
    },
  };
}
