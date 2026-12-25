"use client";

import { useState } from "react";
import { TrophyIcon, UsersIcon } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { EmptyState } from "@/components/ui/empty-state";
import { getBookReaders } from "@/app/actions/rankings";
import { useAction } from "@/hooks/use-action";
import { Section } from "@/components/ui/page-header";
import {
  clubScore,
  explainClubRanking,
} from "@readers-choice/core/club-ranking";
import type { ActionResult } from "@readers-choice/contract/result";
import type {
  BookReader,
  ClubRanking,
  ClubRankingBook,
} from "@readers-choice/contract/rankings";
import { BookReadersDialog } from "./book-readers-dialog";

interface GlobalRankingsListProps {
  bookClubId: string;
  ranking: ClubRanking;
}

export function GlobalRankingsList({
  bookClubId,
  ranking,
}: GlobalRankingsListProps) {
  const [selectedBook, setSelectedBook] = useState<ClubRankingBook | null>(
    null
  );
  // By book id, so a slow answer or failure never shows under another book.
  const [answers, setAnswers] = useState<
    Partial<Record<string, ActionResult<{ readers: BookReader[] }>>>
  >({});
  const { run: load } = useAction(getBookReaders, { refresh: false });

  async function showReaders(book: ClubRankingBook) {
    const { bookId } = book;
    setSelectedBook(book);
    setAnswers((all) => ({ ...all, [bookId]: undefined }));
    const answer = await load({ bookClubId, bookId, year: ranking.year });
    setAnswers((all) => ({ ...all, [bookId]: answer }));
  }

  const answer = selectedBook && answers[selectedBook.bookId];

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
              onClick={() => void showReaders(book)}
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
                onClick={() => void showReaders(book)}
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

      <BookReadersDialog
        book={selectedBook}
        readers={answer?.success ? answer.data.readers : null}
        error={answer?.success === false ? answer.error : null}
        onClose={() => setSelectedBook(null)}
      />
    </div>
  );
}

function RankingRow({
  book,
  place,
  members,
  onClick,
}: {
  book: ClubRankingBook;
  /** Omitted for books with too few readers to place. */
  place?: number;
  members: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="border-border bg-card hover:border-dark-900/25 active:bg-muted flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left shadow-xs transition-colors sm:gap-4 sm:p-4"
    >
      <div
        className={`font-inria flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${place ? getMedalColor(place) : "text-dark-500"}`}
      >
        {place ? getPlaceDisplay(place) : "–"}
      </div>

      <div className="flex-shrink-0">
        <BookCover coverUrl={book.coverUrl} title={book.title} size="sm" />
      </div>

      <div className="min-w-0 flex-1 overflow-hidden">
        <h3 className="font-inria text-dark-900 truncate text-lg font-semibold">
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
              <span className="text-dark-500">score</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
            <UsersIcon className="text-dark-500 h-4 w-4 flex-shrink-0" />
            <span className="text-dark-600">
              {book.readers} of {members} read
            </span>
          </div>

          <div className="text-dark-500 text-sm whitespace-nowrap">
            Avg rank: {book.averageRank.toFixed(1)}
          </div>
        </div>
      </div>
    </button>
  );
}

// Medal colors for the top 3
function getMedalColor(place: number) {
  if (place === 1) return "text-sage-600";
  if (place === 2) return "text-dark-500";
  if (place === 3) return "text-rust-500";
  return "text-dark-600";
}

function getPlaceDisplay(place: number) {
  if (place === 1) return "🥇";
  if (place === 2) return "🥈";
  if (place === 3) return "🥉";
  return `#${place}`;
}
