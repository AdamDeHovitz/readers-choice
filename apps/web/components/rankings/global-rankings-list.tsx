"use client";

import { useState } from "react";
import Image from "next/image";
import { TrophyIcon, UsersIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BookCover } from "@/components/books/book-cover";
import { EmptyState } from "@/components/ui/empty-state";
import { getIndividualBookRankings } from "@/app/actions/rankings";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Section } from "@/components/ui/page-header";
import type {
  GlobalRankingBook,
  GlobalRankings,
  IndividualRanking,
} from "@/server/rankings";

interface GlobalRankingsListProps {
  bookClubId: string;
  rankings: GlobalRankings;
  selectedYear: number;
}

export function GlobalRankingsList({
  bookClubId,
  rankings,
  selectedYear: currentYear,
}: GlobalRankingsListProps) {
  const [selectedBook, setSelectedBook] = useState<GlobalRankingBook | null>(
    null
  );
  const [individualRankings, setIndividualRankings] = useState<
    IndividualRanking[]
  >([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function handleBookClick(book: GlobalRankingBook) {
    setSelectedBook(book);
    setIsDialogOpen(true);
    setIsLoading(true);

    try {
      const result = await getIndividualBookRankings(
        bookClubId,
        book.bookId,
        currentYear
      );
      setIndividualRankings(result.success ? result.data : []);
    } catch (error) {
      console.error("Error fetching individual rankings:", error);
    } finally {
      setIsLoading(false);
    }
  }

  const { placed, tooFewReaders, members, minReaders } = rankings;

  return (
    <div className="space-y-6">
      {placed.length === 0 && tooFewReaders.length === 0 ? (
        <EmptyState
          icon={<TrophyIcon />}
          title={`No rankings yet for ${currentYear}`}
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
              onClick={() => handleBookClick(book)}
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
                onClick={() => handleBookClick(book)}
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
          Each member&apos;s ranking gives their favorite book a score near 100
          and their least favorite a score near 0. A book a member didn&apos;t
          read counts as a neutral 50 from them. A book&apos;s score is the
          average across all members who ranked, so a book isn&apos;t helped or
          hurt by how many people read it, and each member counts the same
          however many books they ranked. Books need at least {minReaders}{" "}
          readers to get a place.
        </p>
      </div>

      {/* Individual Rankings Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-inria text-dark-900">
              Individual Rankings
            </DialogTitle>
            {selectedBook && (
              <div className="border-border mt-3 flex gap-3 border-b pb-3">
                {selectedBook.coverUrl && (
                  <Image
                    src={selectedBook.coverUrl}
                    alt={selectedBook.title}
                    width={60}
                    height={90}
                    className="rounded object-cover shadow-sm"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-dark-900 text-base font-semibold">
                    {selectedBook.title}
                  </h3>
                  <p className="text-dark-600 text-sm">{selectedBook.author}</p>
                </div>
              </div>
            )}
          </DialogHeader>

          <div className="mt-4">
            {isLoading ? (
              <div className="text-dark-500 py-8 text-center">
                Loading rankings...
              </div>
            ) : individualRankings.length === 0 ? (
              <div className="text-dark-500 py-8 text-center">
                No members have ranked this book yet.
              </div>
            ) : (
              <div className="max-h-96 space-y-3 overflow-y-auto">
                {individualRankings.map((ranking) => (
                  <div
                    key={ranking.userId}
                    className="bg-cream-100 border-border flex items-center gap-3 rounded-lg border p-3"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={ranking.userImage || undefined} />
                      <AvatarFallback className="bg-sage-200 text-dark-900 font-medium">
                        {ranking.userName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1">
                      <p className="text-dark-900 truncate font-medium">
                        {ranking.userName}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-dark-500 text-sm">Ranked:</span>
                      <span className="font-inria text-dark-900 text-lg font-bold">
                        #{ranking.rank}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RankingRow({
  book,
  place,
  members,
  onClick,
}: {
  book: GlobalRankingBook;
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
                {Math.round(book.score * 100)}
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
