import type { ReactNode } from "react";
import type { Meeting } from "@readers-choice/contract/meetings";
import { AdminFinalizeSection } from "./admin-finalize-section";
import { ApprovalBallot } from "./approval-ballot";
import { MeetingRankedVoting } from "./meeting-ranked-voting";
import { VotingMethodToggle } from "./voting-method-toggle";
import { VotingResultsDropdown } from "./voting-results-dropdown";

interface OpenBallotProps {
  meeting: Meeting;
  /** Library availability, keyed by nomination id. */
  availability: Record<string, ReactNode>;
}

/** The reader's ballot while voting is open, in the method they've chosen. */
export function OpenBallot({ meeting, availability }: OpenBallotProps) {
  const { id: meetingId, nominations, canManage, ballot } = meeting;
  const ranked = ballot.method === "ranked";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!ranked && (
          <p className="text-muted-foreground text-sm">
            Vote for every book you&apos;d read. Counts stay hidden until voting
            closes.
          </p>
        )}
        <div className="ml-auto">
          <VotingMethodToggle
            meetingId={meetingId}
            currentMethod={ballot.method}
          />
        </div>
      </div>

      {ranked ? (
        <>
          <MeetingRankedVoting
            meetingId={meetingId}
            bookOptions={nominations}
            initialRanking={ballot.ranking}
            currentUserIsAdmin={canManage}
          />
          <AvailabilityList meeting={meeting} availability={availability} />
        </>
      ) : (
        <ApprovalBallot
          meetingId={meetingId}
          bookOptions={nominations}
          currentUserIsAdmin={canManage}
          availability={availability}
        />
      )}

      {/* Admins can watch the tally while voting is open. */}
      {canManage && <VotingResultsDropdown meetingId={meetingId} live />}
      {canManage && ranked && (
        <AdminFinalizeSection meetingId={meetingId} bookOptions={nominations} />
      )}
    </div>
  );
}

/** The ranked ballot's rows are too tight for availability, so it goes below. */
function AvailabilityList({ meeting, availability }: OpenBallotProps) {
  return (
    <section
      aria-labelledby="ranked-availability-heading"
      className="border-border bg-card rounded-2xl border p-4"
    >
      <h3
        id="ranked-availability-heading"
        className="font-inria text-dark-900 mb-3 text-sm font-bold"
      >
        Library availability
      </h3>
      <ul className="divide-sage-600/15 divide-y">
        {meeting.nominations.map((option) => (
          <li
            key={option.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
          >
            <span className="font-inria text-dark-900 min-w-0 text-sm">
              {option.book.title}
            </span>
            {availability[option.id]}
          </li>
        ))}
      </ul>
    </section>
  );
}
