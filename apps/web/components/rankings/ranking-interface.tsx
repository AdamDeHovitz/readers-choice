"use client";

import { useId, useState } from "react";
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { saveMyRanking } from "@/app/actions/rankings";
import { useAction } from "@/hooks/use-action";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GripVertical } from "lucide-react";
import Image from "next/image";
import { BookLink } from "@/components/books/book-link";
import { Alert } from "@/components/ui/alert";
import { SaveStatus, useLastSaved } from "@/components/ui/save-status";
import { LocalDate } from "@/components/ui/local-date";
import { count } from "@readers-choice/core/plural";
import type { YearBook } from "@readers-choice/contract/rankings";

interface RankingInterfaceProps {
  bookClubId: string;
  year: number;
  initialBooks: YearBook[];
}

function BookInfo({
  bookClubId,
  book,
  muted = false,
}: {
  bookClubId: string;
  book: YearBook;
  muted?: boolean;
}) {
  return (
    <BookLink
      bookClubId={bookClubId}
      bookId={book.id}
      className="flex min-w-0 flex-1 items-center gap-3"
    >
      {book.coverUrl && (
        <Image
          src={book.coverUrl}
          alt={book.title}
          width={48}
          height={72}
          className="shrink-0 rounded shadow-sm"
        />
      )}

      <div className="min-w-0 flex-1">
        <h3
          className={cn(
            "font-inria truncate font-semibold",
            muted ? "text-dark-600" : "text-dark-900"
          )}
        >
          {book.title}
        </h3>
        <p className="text-dark-600 truncate text-sm">{book.author}</p>
        <p className="text-subtle-foreground mt-1 text-xs">
          <LocalDate iso={book.meetingDate} format="shortMonthYear" />
        </p>
      </div>
    </BookLink>
  );
}

function SortableBookItem({
  bookClubId,
  book,
  rank,
  onMarkUnread,
}: {
  bookClubId: string;
  book: YearBook;
  rank: number;
  onMarkUnread: (bookId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: book.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border-border bg-card flex items-center gap-3 rounded-2xl border p-3 shadow-xs"
    >
      {/* Drag handle */}
      <div
        aria-label={`Move ${book.title}`}
        {...attributes}
        {...listeners}
        className="-m-2 cursor-grab touch-none p-2 active:cursor-grabbing"
      >
        <GripVertical className="text-subtle-foreground h-5 w-5" />
      </div>

      {/* Rank badge */}
      <div className="bg-sage-100 text-dark-900 font-inria flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold">
        {rank}
      </div>

      <BookInfo bookClubId={bookClubId} book={book} />

      {/* Mark as unread button */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onMarkUnread(book.id)}
        className="shrink-0"
      >
        Mark Unread
      </Button>
    </div>
  );
}

function UnreadBookItem({
  bookClubId,
  book,
  onMarkRead,
}: {
  bookClubId: string;
  book: YearBook;
  onMarkRead: (bookId: string) => void;
}) {
  return (
    <div className="bg-muted/50 border-border flex items-center gap-3 rounded-2xl border p-3">
      <BookInfo bookClubId={bookClubId} book={book} muted />

      {/* Add to ranking button */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onMarkRead(book.id)}
        className="shrink-0"
      >
        Add to Ranking
      </Button>
    </div>
  );
}

export function RankingInterface({
  bookClubId,
  year,
  initialBooks,
}: RankingInterfaceProps) {
  const dndId = useId();
  const [rankedBooks, setRankedBooks] = useState<YearBook[]>(
    initialBooks
      .filter((b) => b.rank !== null)
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  );
  const [unreadBooks, setUnreadBooks] = useState<YearBook[]>(
    initialBooks.filter((b) => b.rank === null)
  );
  const { lastSaved, markSaved } = useLastSaved();
  const {
    run: save,
    pending: isSaving,
    error,
  } = useAction(saveMyRanking, {
    refresh: false,
    onSuccess: markSaved,
  });

  const sensors = useSortableSensors();

  /** Show the new ranking immediately and auto-save it. */
  function update(ranked: YearBook[], unread: YearBook[]) {
    setRankedBooks(ranked);
    setUnreadBooks(unread);
    void save({
      bookClubId,
      year,
      ranking: ranked.map((book) => book.id),
      notRead: unread.map((book) => book.id),
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = rankedBooks.findIndex((book) => book.id === active.id);
    const to = rankedBooks.findIndex((book) => book.id === over.id);
    update(arrayMove(rankedBooks, from, to), unreadBooks);
  }

  function handleMarkUnread(bookId: string) {
    const book = rankedBooks.find((b) => b.id === bookId);
    if (!book) return;
    update(
      rankedBooks.filter((b) => b.id !== bookId),
      [...unreadBooks, book]
    );
  }

  function handleMarkRead(bookId: string) {
    const book = unreadBooks.find((b) => b.id === bookId);
    if (!book) return;
    update(
      [...rankedBooks, book],
      unreadBooks.filter((b) => b.id !== bookId)
    );
  }

  return (
    <div className="space-y-6">
      {/* Ranked books section */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-inria text-dark-900 text-lg font-semibold">
            Your Ranking
            {rankedBooks.length > 0 && (
              <span className="text-subtle-foreground ml-2 text-base font-normal">
                ({count(rankedBooks.length, "book")})
              </span>
            )}
          </h3>
          <SaveStatus saving={isSaving} lastSaved={lastSaved} />
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            {error}
          </Alert>
        )}

        {rankedBooks.length === 0 ? (
          <div className="border-border rounded-2xl border border-dashed py-12 text-center">
            <p className="text-dark-600">
              No books in your ranking yet. Add books from below to get started!
            </p>
          </div>
        ) : (
          <DndContext
            // dnd-kit's own ids differ between the server and the browser.
            id={dndId}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={rankedBooks.map((b) => b.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {rankedBooks.map((book, index) => (
                  <SortableBookItem
                    bookClubId={bookClubId}
                    key={book.id}
                    book={book}
                    rank={index + 1}
                    onMarkUnread={handleMarkUnread}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Unread books section */}
      {unreadBooks.length > 0 && (
        <div>
          <h3 className="font-inria text-dark-900 mb-4 text-lg font-semibold">
            Not Read
            <span className="text-subtle-foreground ml-2 text-base font-normal">
              ({count(unreadBooks.length, "book")})
            </span>
          </h3>
          <div className="space-y-2">
            {unreadBooks.map((book) => (
              <UnreadBookItem
                bookClubId={bookClubId}
                key={book.id}
                book={book}
                onMarkRead={handleMarkRead}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
