/** Choosing among books tied on support in a round of the vote count. */

export type TiebreakReason =
  | "tiebreaker_head_to_head"
  | "tiebreaker_ballot_mentions"
  | "tiebreaker_approval"
  | "tiebreaker_random";

export interface TiebreakPick {
  bookId: string;
  reason: TiebreakReason;
}

/** A voter's books by preference position (lower is better); absent = unlisted. */
export type BallotPositions = ReadonlyMap<string, number>;

/** Whether a ballot prefers book a to book b. Any listed book beats an unlisted one. */
function prefers(ballot: BallotPositions, a: string, b: string): boolean {
  const pa = ballot.get(a);
  if (pa === undefined) return false;
  const pb = ballot.get(b);
  return pb === undefined || pa < pb;
}

/**
 * Choose the weakest (to eliminate) or strongest (to elect) of books tied on
 * support, looking at whole ballots from both pools rather than the round's
 * support counts:
 * 1. Head-to-head record against the other tied books: matchups won minus
 *    matchups lost, where a matchup is won when more voters prefer the book.
 * 2. Number of ballots the book is on (approved, or ranked anywhere).
 * 3. Random, among books still tied.
 * Ties are kept in candidate order so the seeded draw is reproducible.
 */
export function breakTie(
  tied: string[],
  ballots: BallotPositions[],
  random: () => number,
  pick: "weakest" | "strongest"
): TiebreakPick {
  const sign = pick === "strongest" ? 1 : -1;
  const best = (books: string[], score: (bookId: string) => number) => {
    const scores = books.map((bookId) => sign * score(bookId));
    const target = Math.max(...scores);
    return books.filter((_, i) => scores[i] === target);
  };

  const byHeadToHead = best(tied, (a) =>
    tied.reduce((record, b) => {
      if (a === b) return record;
      const forA = ballots.filter((v) => prefers(v, a, b)).length;
      const forB = ballots.filter((v) => prefers(v, b, a)).length;
      return record + Math.sign(forA - forB);
    }, 0)
  );
  if (byHeadToHead.length === 1) {
    return { bookId: byHeadToHead[0], reason: "tiebreaker_head_to_head" };
  }

  const byMentions = best(
    byHeadToHead,
    (bookId) => ballots.filter((v) => v.has(bookId)).length
  );
  if (byMentions.length === 1) {
    return { bookId: byMentions[0], reason: "tiebreaker_ballot_mentions" };
  }

  return drawLots(byMentions, random);
}

/**
 * Rules 1: eliminate the tied book with the fewest approvals on approval
 * ballots, then at random. (These rules also had a "fewest first-choice
 * votes" step, but that count always equalled support, so it never decided.)
 */
export function breakTieV1(
  tied: string[],
  approvalBallots: ReadonlySet<string>[],
  random: () => number
): TiebreakPick {
  const approvals = tied.map(
    (bookId) => approvalBallots.filter((b) => b.has(bookId)).length
  );
  const fewest = Math.min(...approvals);
  const byApproval = tied.filter((_, i) => approvals[i] === fewest);
  return byApproval.length === 1
    ? { bookId: byApproval[0], reason: "tiebreaker_approval" }
    : drawLots(byApproval, random);
}

function drawLots(tied: string[], random: () => number): TiebreakPick {
  return {
    bookId: tied[Math.floor(random() * tied.length)],
    reason: "tiebreaker_random",
  };
}
