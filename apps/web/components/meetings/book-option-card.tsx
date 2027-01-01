import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BookCover } from "@/components/books/book-cover";
import { BookLink } from "@/components/books/book-link";
import { BookMeta } from "@/components/books/book-meta";
import { NominationNote } from "@/components/nominations/nomination-note";
import type { Nomination } from "@readers-choice/contract/meetings";
import { BookDescription } from "./book-description";
import { EditBookOptionMetadataDialog } from "./edit-book-option-metadata-dialog";

interface BookOptionCardProps {
  option: Nomination;
  isWinner: boolean;
  currentUserIsAdmin: boolean;
  /** Opens the book's page; left out while voting, when a tap is a vote. */
  bookClubId?: string;
  /** Library availability for this book, rendered on the server. */
  availability?: ReactNode;
  /** Buttons under the book. */
  children?: ReactNode;
}

/** A single book option on the approval-voting / finalized meeting view. */
export function BookOptionCard({
  option,
  isWinner,
  currentUserIsAdmin,
  bookClubId,
  availability,
  children,
}: BookOptionCardProps) {
  const { book } = option;
  return (
    <Card
      className={cn(
        "gap-0 py-0",
        isWinner && "bg-rust-50 ring-rust-600 ring-2"
      )}
    >
      <CardContent className="p-4">
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <BookLink
              bookClubId={bookClubId}
              bookId={book.id}
              tabIndex={-1}
              aria-hidden
            >
              <BookCover
                coverUrl={book.coverUrl}
                title={book.title}
                size="md"
              />
            </BookLink>
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                {isWinner && (
                  <Badge variant="primary" className="mb-1">
                    Picked
                  </Badge>
                )}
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
                  className="text-subtle-foreground text-xs"
                />
              </div>

              {currentUserIsAdmin && (
                <div className="-mt-2 -mr-2">
                  <EditBookOptionMetadataDialog
                    bookOptionId={option.id}
                    bookTitle={book.title}
                    currentDescription={book.description}
                    currentPageCount={book.pageCount}
                  />
                </div>
              )}
            </div>

            <NominationNote
              note={option.nominationNote}
              nominatorName={option.nominatorName}
              reportId={option.isViewerNomination ? undefined : option.id}
              className="mb-3"
            />
            {book.description && <BookDescription html={book.description} />}
            {availability && <div className="mb-3">{availability}</div>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 empty:hidden">
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

/** Casts or takes back the reader's approval vote. */
export function ApprovalVoteButton({
  voted,
  saving,
  onVote,
}: {
  voted: boolean;
  saving: boolean;
  onVote: (voted: boolean) => void;
}) {
  const label = voted ? "Voted" : "Vote";
  return (
    <Button
      variant={voted ? "default" : "outline"}
      aria-pressed={voted}
      title={voted ? "Tap to remove your vote" : undefined}
      onClick={() => onVote(!voted)}
      disabled={saving}
      className="min-w-28 flex-1 sm:flex-none"
    >
      {voted && <CheckIcon aria-hidden />}
      {saving ? "Saving…" : label}
    </Button>
  );
}
