import { count } from "./plural";
import type { TiebreakReason } from "./tie-break";
import type { EliminationReason, TallyRules } from "./voting-algorithm";

/** Wording for a meeting's vote count, the same in both apps. */

/** Why a round dropped a book. */
export const ELIMINATION_REASONS: Record<EliminationReason, string> = {
  lowest_support: "lowest support",
  tiebreaker_head_to_head: "worst head-to-head record (tiebreaker)",
  tiebreaker_ballot_mentions: "on the fewest ballots (tiebreaker)",
  tiebreaker_approval: "fewest approval votes (tiebreaker)",
  tiebreaker_random: "random selection (tiebreaker)",
};

/** How a tie for most votes was settled. */
export const WINNER_TIEBREAKS: Record<TiebreakReason, string> = {
  tiebreaker_head_to_head: "best head-to-head record",
  tiebreaker_ballot_mentions: "on the most ballots",
  tiebreaker_approval: "most approval votes",
  tiebreaker_random: "random selection",
};

/** How votes are counted, step by step. */
export function tallySteps(rules: TallyRules): string[] {
  return [
    "Count support for each book (approval votes + first-choice rankings)",
    "If a book has >50% of active voters, it wins",
    "Otherwise, eliminate the book with lowest support",
    rules === 1
      ? "Ties for lowest are broken by fewest approval votes, then at random"
      : "Ties are broken by head-to-head record across every ballot (how many books each one beats), then by how many ballots include it, then at random",
    "Ranked voters whose top choice was eliminated transfer to their next choice",
    "Repeat until a winner emerges",
  ];
}

/** "1 vote", "3 votes". */
export function voteCountLabel(votes: number): string {
  return count(votes, "vote");
}
