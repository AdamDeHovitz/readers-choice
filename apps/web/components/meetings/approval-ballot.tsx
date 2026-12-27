"use client";

import { useState, type ReactNode } from "react";
import { setVote } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Meeting, Nomination } from "@readers-choice/contract/meetings";
import { ApprovalVoteButton, BookOptionCard } from "./book-option-card";
import { PickBookDialog } from "./pick-book-dialog";

interface ApprovalBallotProps {
  meeting: Meeting;
  /** Server-rendered library availability, keyed by book option id. */
  availability: Record<string, ReactNode>;
}

/** Every nominated book, each with a vote button and, for admins, a pick. */
export function ApprovalBallot({ meeting, availability }: ApprovalBallotProps) {
  const vote = useAction(setVote);
  // The option last voted on: its card shows progress and errors.
  const [votingOn, setVotingOn] = useState<string | null>(null);
  const [picking, setPicking] = useState<Nomination["book"] | null>(null);

  return (
    <>
      {meeting.nominations.map((option) => (
        <BookOptionCard
          key={option.id}
          option={option}
          isWinner={false}
          currentUserIsAdmin={meeting.canManage}
          availability={availability[option.id]}
        >
          <ApprovalVoteButton
            voted={option.userHasVoted}
            saving={vote.pending && votingOn === option.id}
            onVote={(voted) => {
              setVotingOn(option.id);
              void vote.run({ bookOptionId: option.id, voted });
            }}
          />
          {meeting.canManage && (
            <Button
              variant="ghost"
              onClick={() => setPicking(option.book)}
              className="flex-1 sm:ml-auto sm:flex-none"
            >
              Select this book
            </Button>
          )}
          {vote.error && votingOn === option.id && (
            <Alert variant="destructive">{vote.error}</Alert>
          )}
        </BookOptionCard>
      ))}
      <PickBookDialog
        meeting={meeting}
        book={picking}
        onClose={() => setPicking(null)}
      />
    </>
  );
}
