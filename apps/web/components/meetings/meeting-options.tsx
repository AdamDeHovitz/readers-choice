import { Suspense } from "react";
import {
  BookAvailability,
  BookAvailabilityFallback,
} from "@/components/libraries/book-availability";
import { Section } from "@/components/ui/page-header";
import type { Meeting, VotingResults } from "@readers-choice/contract/meetings";
import type { Library } from "@readers-choice/core/libraries/overdrive";
import { count } from "@readers-choice/core/plural";
import { AdminFinalizeSection } from "./admin-finalize-section";
import { BookOptionCard } from "./book-option-card";
import { OpenBallot } from "./open-ballot";
import { VotingResultsDisplay } from "./voting-results";
import { VotingResultsDropdown } from "./voting-results-dropdown";

/** Voting is open: the reader's ballot. */
export async function VotingSection({
  meeting,
  libraries,
}: {
  meeting: Meeting;
  /** Already on its way, so the ballot waits as little as possible. */
  libraries: Promise<Library[]>;
}) {
  const myLibraries = await libraries;
  // Library availability streams in per book, so slow lookups never hold up
  // the ballot. With no libraries chosen, each book offers to set them up.
  const availability = Object.fromEntries(
    meeting.nominations.map(({ id, book }) => [
      id,
      <Suspense key={id} fallback={<BookAvailabilityFallback />}>
        <BookAvailability
          title={book.title}
          author={book.author}
          libraries={myLibraries}
        />
      </Suspense>,
    ])
  );
  return (
    <Section title="Vote for a book" description={bookCount(meeting)}>
      <OpenBallot meeting={meeting} availability={availability} />
    </Section>
  );
}

/** Voting has closed, and an admin hasn't picked the book yet. */
export function ResultsSection({
  meeting,
  results,
}: {
  meeting: Meeting;
  results: VotingResults;
}) {
  return (
    <Section title="Voting results" description={bookCount(meeting)}>
      <VotingResultsDisplay results={results} />
      {meeting.canManage && (
        <AdminFinalizeSection
          meetingId={meeting.id}
          bookOptions={meeting.nominations}
        />
      )}
    </Section>
  );
}

/** The book is picked: it comes first, then the ones it beat. */
export function FinalizedSection({ meeting }: { meeting: Meeting }) {
  const isWinner = (option: Meeting["nominations"][number]) =>
    option.book.id === meeting.selectedBook?.id;
  const options = [
    ...meeting.nominations.filter(isWinner),
    ...meeting.nominations.filter((option) => !isWinner(option)),
  ];
  return (
    <Section title="Book options" description={bookCount(meeting)}>
      <div className="space-y-4">
        {options.map((option) => (
          <BookOptionCard
            key={option.id}
            option={option}
            isWinner={isWinner(option)}
            currentUserIsAdmin={meeting.canManage}
          />
        ))}
        <VotingResultsDropdown meetingId={meeting.id} />
      </div>
    </Section>
  );
}

function bookCount({ nominations }: Meeting): string {
  return count(nominations.length, "book");
}
