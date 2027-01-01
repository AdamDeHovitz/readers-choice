"use client";

import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { getMeetingResults } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import type { VotingResults } from "@readers-choice/contract/meetings";
import { VotingResultsDisplay } from "./voting-results";

interface VotingResultsDropdownProps {
  meetingId: string;
  /** To open the winner's page; left out while voting is open. */
  bookClubId?: string;
  /** Live: the admin-only tally while voting is open. Otherwise the final one. */
  live?: boolean;
}

/**
 * Collapsible voting results, computed from the stored ballots each time the
 * section is opened so a live tally is never stale.
 */
export function VotingResultsDropdown({
  meetingId,
  bookClubId,
  live = false,
}: VotingResultsDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Null when there's no tally to show.
  const [results, setResults] = useState<VotingResults | null>(null);
  const load = useAction(getMeetingResults, {
    refresh: false,
    onSuccess: (data) => setResults(data.results),
  });

  function toggle() {
    setIsOpen(!isOpen);
    if (isOpen || load.pending) return;
    setResults(null);
    void load.run({ meetingId });
  }

  const noun = live ? "current results" : "voting results";

  return (
    <div className="border-border border-t pt-4">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        className="text-sage-800 hover:text-dark-900 -my-3 flex items-center gap-2 py-3 text-sm font-medium"
      >
        <ChevronRightIcon
          className={cn("size-4 transition-transform", isOpen && "rotate-90")}
          aria-hidden
        />
        {isOpen ? `Hide ${noun}` : `See ${noun}`}
      </button>

      {isOpen && (
        <div className="mt-3 space-y-3">
          {live && (
            <p className="text-muted-foreground text-sm">
              Only admins can see the tally until voting closes.
            </p>
          )}
          {load.pending && (
            <p className="text-subtle-foreground py-4 text-center text-sm">
              Calculating results…
            </p>
          )}
          {!load.pending && !results && (
            <Alert variant="destructive">
              Couldn&apos;t load voting results.
            </Alert>
          )}
          {results && (
            <VotingResultsDisplay
              results={results}
              bookClubId={bookClubId}
              winnerLabel={live ? "Currently leading" : "Vote winner"}
            />
          )}
        </div>
      )}
    </div>
  );
}
