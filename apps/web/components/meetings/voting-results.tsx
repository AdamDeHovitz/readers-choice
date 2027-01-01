"use client";

import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { plural } from "@readers-choice/core/plural";
import { voteCountLabel } from "@readers-choice/core/voting-results-text";
import { BookLink } from "@/components/books/book-link";
import type { VotingResults } from "@readers-choice/contract/meetings";
import { VotingRounds } from "./voting-rounds";

interface VotingResultsDisplayProps {
  results: VotingResults;
  /** Heading for the winner box; finalized meetings may have picked a different book. */
  winnerLabel?: string;
  /** To open the winner's page; left out while voting is open. */
  bookClubId?: string;
}

export function VotingResultsDisplay({
  results,
  winnerLabel = "Winner",
  bookClubId,
}: VotingResultsDisplayProps) {
  const [showDetails, setShowDetails] = useState(false);
  const { winner, rounds } = results;
  const winnerBook = results.bookDetails.find(
    (b) => b.bookOptionId === winner?.bookOptionId
  );
  const { totalVoters, approvalVoters, rankedVoters } = results.voterBreakdown;

  if (!winner && rounds.length === 0) {
    return (
      <div className="text-subtle-foreground py-6 text-center">
        <p>No votes have been cast.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {winner && (
        <div className="bg-rust-50 border-rust-200 rounded-lg border p-4">
          <div className="mb-1 flex items-center gap-2">
            <span className="text-2xl">🏆</span>
            <h3 className="font-inria text-dark-900 text-lg font-bold">
              {winnerLabel}
            </h3>
          </div>
          <p className="text-dark-900 font-semibold">
            {winnerBook ? (
              <BookLink
                bookClubId={bookClubId}
                bookId={winnerBook.bookId}
                className="hover:underline"
              >
                {winner.bookTitle}
              </BookLink>
            ) : (
              winner.bookTitle
            )}
          </p>
          <p className="text-dark-600 mt-1 text-sm">
            Reached a majority in round {winner.wonInRound} with{" "}
            {voteCountLabel(winner.finalSupport)}
          </p>
        </div>
      )}

      <div className="bg-cream-100 border-border rounded-lg border p-3">
        <p className="text-dark-700 text-sm">
          <span className="font-semibold">{totalVoters}</span>{" "}
          {plural(totalVoters, "member")} voted
          {approvalVoters > 0 && rankedVoters > 0 && (
            <span className="text-subtle-foreground">
              {" "}
              ({approvalVoters} approval, {rankedVoters} ranked choice)
            </span>
          )}
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          aria-expanded={showDetails}
          className="text-sage-800 hover:text-dark-900 -my-3 flex items-center gap-2 py-3 text-sm font-medium"
        >
          <ChevronRightIcon
            className={cn(
              "size-4 transition-transform",
              showDetails && "rotate-90"
            )}
            aria-hidden
          />
          How was this calculated?
        </button>
        {showDetails && <VotingRounds results={results} />}
      </div>
    </div>
  );
}
