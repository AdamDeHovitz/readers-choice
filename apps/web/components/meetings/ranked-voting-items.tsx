"use client";

import { useDroppable } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { RANKED_ZONE_ID } from "@/hooks/use-ranked-ballot";
import { BookCover } from "@/components/books/book-cover";
import { RankingRowButton } from "@/components/rankings/ranking-row-button";
import { BookMeta } from "@/components/books/book-meta";
import { cn } from "@/lib/utils";
import { sanitizeDescription } from "@readers-choice/core/sanitize-description";
import { NominationNote } from "@/components/nominations/nomination-note";
import { EditBookOptionMetadataDialog } from "./edit-book-option-metadata-dialog";
import type { Nomination } from "@readers-choice/contract/meetings";

function BookDetails({
  bookOption,
  muted = false,
}: {
  bookOption: Nomination;
  muted?: boolean;
}) {
  const { book } = bookOption;
  return (
    <div className="min-w-0 flex-1">
      <h4
        className={`font-inria ${muted ? "text-dark-600" : "text-dark-900"} line-clamp-2 text-sm leading-snug font-semibold`}
      >
        {book.title}
      </h4>
      <p
        className={`${muted ? "text-subtle-foreground" : "text-dark-600"} truncate text-xs`}
      >
        {book.author}
      </p>
      <BookMeta
        pageCount={book.pageCount}
        publishedYear={book.publishedYear}
        className="text-subtle-foreground text-xs"
      />
      <NominationNote
        note={bookOption.nominationNote}
        nominatorName={bookOption.nominatorName}
        reportId={bookOption.isViewerNomination ? undefined : bookOption.id}
        compact
        className="mt-1"
      />
      {book.description && (
        <div
          className="text-dark-600 mt-1 line-clamp-2 text-xs"
          dangerouslySetInnerHTML={{
            __html: sanitizeDescription(book.description),
          }}
        />
      )}
    </div>
  );
}

const ACTION_LABELS = { add: "Add to ranking", remove: "Remove" };

function BookOptionActions({
  bookOption,
  currentUserIsAdmin,
  action,
  onAction,
}: {
  bookOption: Nomination;
  currentUserIsAdmin: boolean;
  action: keyof typeof ACTION_LABELS;
  onAction: (id: string) => void;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:items-center">
      {currentUserIsAdmin && (
        <EditBookOptionMetadataDialog
          bookOptionId={bookOption.id}
          bookTitle={bookOption.book.title}
          currentDescription={bookOption.book.description}
          currentPageCount={bookOption.book.pageCount}
        />
      )}
      <RankingRowButton
        action={action}
        label={ACTION_LABELS[action]}
        bookTitle={bookOption.book.title}
        onClick={() => onAction(bookOption.id)}
      />
    </div>
  );
}

export function SortableRankedBookItem({
  bookOption,
  rank,
  onRemove,
  currentUserIsAdmin,
}: {
  bookOption: Nomination;
  rank: number;
  onRemove: (id: string) => void;
  currentUserIsAdmin: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: bookOption.id,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border-border bg-card flex items-center gap-2 rounded-2xl border p-3 sm:gap-3"
    >
      {/* Drag handle */}
      <div
        aria-label={`Move ${bookOption.book.title}`}
        {...attributes}
        {...listeners}
        className="-m-3 cursor-grab touch-none p-3 active:cursor-grabbing"
      >
        <GripVertical className="text-subtle-foreground h-5 w-5" />
      </div>

      {/* Rank badge */}
      <div className="bg-sage-100 text-dark-900 font-inria flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold">
        {rank}
      </div>

      <BookCover
        coverUrl={bookOption.book.coverUrl}
        title={bookOption.book.title}
        size="thumb"
      />
      <BookDetails bookOption={bookOption} />
      <BookOptionActions
        bookOption={bookOption}
        currentUserIsAdmin={currentUserIsAdmin}
        action="remove"
        onAction={onRemove}
      />
    </div>
  );
}

export function SortableUnrankedBookItem({
  bookOption,
  onAdd,
  currentUserIsAdmin,
}: {
  bookOption: Nomination;
  onAdd: (id: string) => void;
  currentUserIsAdmin: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: bookOption.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "bg-cream-100 border-border flex items-center gap-2 rounded-2xl border p-3 sm:gap-3",
        isDragging && "opacity-50"
      )}
    >
      {/* Drag handle */}
      <div
        aria-label={`Move ${bookOption.book.title}`}
        {...attributes}
        {...listeners}
        className="-m-3 cursor-grab touch-none p-3 active:cursor-grabbing"
      >
        <GripVertical className="text-subtle-foreground h-5 w-5" />
      </div>

      <BookCover
        coverUrl={bookOption.book.coverUrl}
        title={bookOption.book.title}
        size="thumb"
      />
      <BookDetails bookOption={bookOption} muted />
      <BookOptionActions
        bookOption={bookOption}
        currentUserIsAdmin={currentUserIsAdmin}
        action="add"
        onAction={onAdd}
      />
    </div>
  );
}

export function BookDragOverlay({ bookOption }: { bookOption: Nomination }) {
  return (
    <div className="border-border bg-card flex items-center gap-2 rounded-2xl border p-3 shadow-lg sm:gap-3">
      <GripVertical className="text-subtle-foreground h-5 w-5" />
      <BookCover
        coverUrl={bookOption.book.coverUrl}
        title={bookOption.book.title}
        size="thumb"
      />
      <div className="min-w-0 flex-1">
        <h4 className="font-inria text-dark-900 truncate text-sm font-semibold">
          {bookOption.book.title}
        </h4>
        <p className="text-dark-600 truncate text-xs">
          {bookOption.book.author}
        </p>
      </div>
    </div>
  );
}

export function DroppableRankedZone({
  children,
  isEmpty,
}: {
  children: React.ReactNode;
  isEmpty: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: RANKED_ZONE_ID,
  });

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[60px] rounded-lg transition-colors ${
        isOver ? "bg-sage-100/50 ring-sage-500/30 ring-2" : ""
      } ${isEmpty ? "bg-cream-100 border-border border py-6 text-center" : ""}`}
    >
      {children}
    </div>
  );
}
