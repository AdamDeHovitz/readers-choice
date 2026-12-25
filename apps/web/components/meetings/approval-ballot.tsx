"use client";

import { useState, type ReactNode } from "react";
import { setVote } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Nomination } from "@readers-choice/contract/meetings";
import { ApprovalVoteButton, BookOptionCard } from "./book-option-card";
import { useFinalizeMeeting } from "./use-finalize-meeting";

interface ApprovalBallotProps {
  meetingId: string;
  bookOptions: Nomination[];
  currentUserIsAdmin: boolean;
  /** Server-rendered library availability, keyed by book option id. */
  availability: Record<string, ReactNode>;
}

/** Every nominated book, each with a vote button and, for admins, a pick. */
export function ApprovalBallot({
  meetingId,
  bookOptions,
  currentUserIsAdmin,
  availability,
}: ApprovalBallotProps) {
  const vote = useAction(setVote);
  const { finalize, finalizingBookId, error, reset } =
    useFinalizeMeeting(meetingId);
  // The option last voted on or picked: its card shows progress and errors.
  const [actingOn, setActingOn] = useState<string | null>(null);
  const problem = vote.error ?? error;

  return (
    <>
      {bookOptions.map((option) => (
        <BookOptionCard
          key={option.id}
          option={option}
          isWinner={false}
          currentUserIsAdmin={currentUserIsAdmin}
          availability={availability[option.id]}
        >
          <ApprovalVoteButton
            voted={option.userHasVoted}
            saving={vote.pending && actingOn === option.id}
            onVote={(voted) => {
              setActingOn(option.id);
              reset();
              void vote.run({ bookOptionId: option.id, voted });
            }}
          />
          {currentUserIsAdmin && (
            <Button
              variant="ghost"
              onClick={() => {
                setActingOn(option.id);
                vote.reset();
                finalize(option.book.id);
              }}
              disabled={finalizingBookId === option.book.id}
              className="flex-1 sm:ml-auto sm:flex-none"
            >
              {finalizingBookId === option.book.id
                ? "Finalizing…"
                : "Select this book"}
            </Button>
          )}
          {problem && actingOn === option.id && (
            <Alert variant="destructive">{problem}</Alert>
          )}
        </BookOptionCard>
      ))}
    </>
  );
}
