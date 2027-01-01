import { cn } from "@/lib/utils";
import { plural } from "@readers-choice/core/plural";
import {
  ELIMINATION_REASONS,
  tallySteps,
  voteCountLabel,
  WINNER_TIEBREAKS,
} from "@readers-choice/core/voting-results-text";
import type { VotingResults } from "@readers-choice/contract/meetings";

type Round = VotingResults["rounds"][number];
type TitleOf = (bookOptionId: string) => string;

/** How the winner came out: the method, then every round of the count. */
export function VotingRounds({ results }: { results: VotingResults }) {
  const titles = new Map(
    results.bookDetails.map((book) => [book.bookOptionId, book.title])
  );
  const titleOf: TitleOf = (id) => titles.get(id) ?? "Unknown";

  return (
    <div className="mt-3 space-y-4">
      <div className="border-border bg-card rounded-lg border p-4">
        <h4 className="font-inria text-dark-900 mb-2 font-semibold">
          How it&apos;s counted
        </h4>
        <p className="text-dark-600 mb-3 text-sm">
          This meeting used <strong>hybrid instant runoff</strong>:
        </p>
        <ol className="text-dark-600 list-inside list-decimal space-y-1 text-sm">
          {tallySteps(results.tallyRules).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <div className="space-y-3">
        <h4 className="font-inria text-dark-900 font-semibold">
          Round by round
        </h4>
        {results.rounds.map((round) => (
          <RoundCard key={round.round} round={round} titleOf={titleOf} />
        ))}
      </div>
    </div>
  );
}

function RoundCard({ round, titleOf }: { round: Round; titleOf: TitleOf }) {
  return (
    <div className="border-border bg-card rounded-lg border p-3">
      <div className="mb-2 flex items-center justify-between">
        <h5 className="text-dark-900 text-sm font-semibold">
          Round {round.round}
        </h5>
        <span className="text-subtle-foreground text-xs">
          {round.activeVoters} active {plural(round.activeVoters, "voter")}{" "}
          (need {round.majorityThreshold} for majority)
        </span>
      </div>

      <div className="mb-2 space-y-1">
        {round.bookSupport.map(({ bookOptionId, support }, index) => (
          <div
            key={bookOptionId}
            className={cn(
              "flex items-center justify-between rounded px-2 py-1 text-sm",
              supportTone(round, bookOptionId, index)
            )}
          >
            <span className="flex-1 truncate">{titleOf(bookOptionId)}</span>
            <span className="ml-2 font-mono">{voteCountLabel(support)}</span>
          </div>
        ))}
      </div>

      <RoundOutcome round={round} titleOf={titleOf} />
    </div>
  );
}

function supportTone(round: Round, bookOptionId: string, index: number) {
  if (round.winner === bookOptionId) return "bg-rust-50 text-rust-800";
  if (round.eliminated?.bookOptionId === bookOptionId) {
    return "bg-destructive/5 text-destructive line-through";
  }
  return index === 0 && "bg-sage-50";
}

function RoundOutcome({ round, titleOf }: { round: Round; titleOf: TitleOf }) {
  if (round.winner) {
    return (
      <p className="text-rust-700 text-sm font-medium">
        ✓ {titleOf(round.winner)} reached majority!
        {round.winnerTiebreak && (
          <span className="text-subtle-foreground font-normal">
            {" "}
            (won a tie for most votes: {WINNER_TIEBREAKS[round.winnerTiebreak]})
          </span>
        )}
      </p>
    );
  }
  if (!round.eliminated) return null;

  const { exhaustedVoters } = round;
  return (
    <div className="text-dark-600 text-sm">
      <p>
        ❌ Eliminated:{" "}
        <span className="font-medium">
          {titleOf(round.eliminated.bookOptionId)}
        </span>
        <span className="text-subtle-foreground">
          {" "}
          ({ELIMINATION_REASONS[round.eliminated.reason]})
        </span>
      </p>

      {round.transfers.length > 0 && (
        <div className="text-subtle-foreground mt-1 pl-4 text-xs">
          {round.transfers.map((transfer) => (
            <p key={transfer.toBookOptionId}>
              {voteCountLabel(transfer.count)} transferred to{" "}
              {titleOf(transfer.toBookOptionId)}
            </p>
          ))}
        </div>
      )}

      {exhaustedVoters > 0 && (
        <p className="text-subtle-foreground mt-1 text-xs">
          {exhaustedVoters} {plural(exhaustedVoters, "voter")} exhausted (no
          remaining choices)
        </p>
      )}
    </div>
  );
}
