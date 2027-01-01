import { Suspense } from "react";
import {
  BookAvailability,
  BookAvailabilityFallback,
} from "@/components/libraries/book-availability";
import { BookCover } from "@/components/books/book-cover";
import { BookLink } from "@/components/books/book-link";
import { BookMeta } from "@/components/books/book-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Section } from "@/components/ui/page-header";
import type { Meeting, VotingResults } from "@readers-choice/contract/meetings";
import type { Library } from "@readers-choice/core/libraries/overdrive";
import { count } from "@readers-choice/core/plural";
import { AdminFinalizeSection } from "./admin-finalize-section";
import { BookDescription } from "./book-description";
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
      <VotingResultsDisplay results={results} bookClubId={meeting.club.id} />
      {meeting.canManage && <AdminFinalizeSection meeting={meeting} />}
    </Section>
  );
}

/** The book is picked: it comes first, then the ones it beat. */
export function FinalizedSection({ meeting }: { meeting: Meeting }) {
  const { selectedBook, nominations } = meeting;
  // An admin can set a book nobody nominated, so no option shows it.
  const setByAdmin =
    selectedBook && !nominations.some((n) => n.book.id === selectedBook.id);
  return (
    <>
      {setByAdmin && (
        <Section title="The book">
          <SelectedBookCard book={selectedBook} bookClubId={meeting.club.id} />
        </Section>
      )}
      {nominations.length > 0 && <FinalizedOptions meeting={meeting} />}
    </>
  );
}

function SelectedBookCard({
  book,
  bookClubId,
}: {
  book: NonNullable<Meeting["selectedBook"]>;
  bookClubId: string;
}) {
  return (
    <Card className="py-0">
      <CardContent className="flex gap-4 p-4">
        <div className="shrink-0">
          <BookLink
            bookClubId={bookClubId}
            bookId={book.id}
            tabIndex={-1}
            aria-hidden
          >
            <BookCover coverUrl={book.coverUrl} title={book.title} size="md" />
          </BookLink>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-inria text-dark-900 mb-1 font-semibold">
            <BookLink
              bookClubId={bookClubId}
              bookId={book.id}
              className="hover:underline"
            >
              {book.title}
            </BookLink>
          </h3>
          <p className="text-dark-600 mb-1 text-sm">by {book.author}</p>
          <BookMeta
            pageCount={book.pageCount}
            publishedYear={book.publishedYear}
            className="text-subtle-foreground mb-3 text-xs"
          />
          {book.description && <BookDescription html={book.description} />}
        </div>
      </CardContent>
    </Card>
  );
}

function FinalizedOptions({ meeting }: { meeting: Meeting }) {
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
            bookClubId={meeting.club.id}
          />
        ))}
        <VotingResultsDropdown
          meetingId={meeting.id}
          bookClubId={meeting.club.id}
        />
      </div>
    </Section>
  );
}

function bookCount({ nominations }: Meeting): string {
  return count(nominations.length, "book");
}
