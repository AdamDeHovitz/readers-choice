import Link from "next/link";
import { TrophyIcon, UsersIcon } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { bookHref } from "@/components/books/book-link";
import { RepeatNominations } from "@/components/books/repeat-nominations";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";
import {
  clubScore,
  explainClubRanking,
} from "@readers-choice/core/club-ranking";
import type { RepeatNomination } from "@readers-choice/contract/books";
import type {
  ClubRanking,
  ClubRankingBook,
} from "@readers-choice/contract/rankings";

interface GlobalRankingsListProps {
  bookClubId: string;
  ranking: ClubRanking;
  repeats: RepeatNomination[];
}

export function GlobalRankingsList({
  bookClubId,
  ranking,
  repeats,
}: GlobalRankingsListProps) {
  const { placed, tooFewReaders, members, minReaders } = ranking;

  return (
    <div className="space-y-6">
      {placed.length === 0 && tooFewReaders.length === 0 ? (
        <EmptyState
          icon={<TrophyIcon />}
          title={`No rankings yet for ${ranking.year}`}
          description="The club ranking appears once members rank their favorite books."
        />
      ) : (
        <div className="space-y-3">
          {placed.map((book, index) => (
            <RankingRow
              key={book.bookId}
              book={book}
              place={index + 1}
              members={members}
              bookClubId={bookClubId}
            />
          ))}
        </div>
      )}

      {tooFewReaders.length > 0 && (
        <Section
          title="Not enough readers"
          description={`A book needs at least ${minReaders} members to rank it before it gets a place.`}
        >
          <div className="space-y-3">
            {tooFewReaders.map((book) => (
              <RankingRow
                key={book.bookId}
                book={book}
                members={members}
                bookClubId={bookClubId}
              />
            ))}
          </div>
        </Section>
      )}

      {/* Explanation */}
      <div className="bg-muted/60 rounded-2xl p-4">
        <h4 className="font-inria text-foreground mb-1 font-bold">
          How it works
        </h4>
        <p className="text-dark-900 text-sm">
          {explainClubRanking(minReaders)}
        </p>
      </div>

      <RepeatNominations bookClubId={bookClubId} books={repeats} />
    </div>
  );
}

function RankingRow({
  book,
  place,
  members,
  bookClubId,
}: {
  book: ClubRankingBook;
  /** Omitted for books with too few readers to place. */
  place?: number;
  members: number;
  bookClubId: string;
}) {
  return (
    <Link
      href={bookHref(bookClubId, book.bookId)}
      className="border-border bg-card hover:border-dark-900/25 active:bg-muted flex w-full items-center gap-3 rounded-2xl border p-3 text-left shadow-xs transition-colors sm:gap-4 sm:p-4"
    >
      <div
        className={`font-inria flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${place ? getMedalColor(place) : "text-subtle-foreground"}`}
      >
        {place ? getPlaceDisplay(place) : "–"}
      </div>

      <div className="flex-shrink-0">
        <BookCover coverUrl={book.coverUrl} title={book.title} size="sm" />
      </div>

      <div className="min-w-0 flex-1 overflow-hidden">
        <h3 className="font-inria text-dark-900 line-clamp-2 text-lg leading-snug font-semibold">
          {book.title}
        </h3>
        <p className="text-dark-600 truncate text-sm">{book.author}</p>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {place && (
            <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
              <TrophyIcon className="text-sage-700 h-4 w-4 flex-shrink-0" />
              <span className="font-inria text-dark-900 font-semibold">
                {clubScore(book)}
              </span>
              <span className="text-subtle-foreground">score</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
            <UsersIcon className="text-subtle-foreground h-4 w-4 flex-shrink-0" />
            <span className="text-dark-600">
              {book.readers} of {members} read
            </span>
          </div>

          <div className="text-subtle-foreground text-sm whitespace-nowrap">
            Avg rank: {book.averageRank.toFixed(1)}
          </div>
        </div>
      </div>
    </Link>
  );
}

// Medal colors for the top 3
function getMedalColor(place: number) {
  if (place === 1) return "text-sage-600";
  if (place === 2) return "text-subtle-foreground";
  if (place === 3) return "text-rust-500";
  return "text-dark-600";
}

function getPlaceDisplay(place: number) {
  if (place === 1) return "🥇";
  if (place === 2) return "🥈";
  if (place === 3) return "🥉";
  return `#${place}`;
}
