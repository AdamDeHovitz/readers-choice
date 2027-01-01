import { ChevronRightIcon } from "lucide-react";
import { Section } from "@/components/ui/page-header";
import { nominationsLabel } from "@readers-choice/core/book-history";
import type { RepeatNomination } from "@readers-choice/contract/books";
import { BookCover } from "./book-cover";
import { BookLink } from "./book-link";

/** Books the club keeps nominating, across every year. */
export function RepeatNominations({
  bookClubId,
  books,
}: {
  bookClubId: string;
  books: RepeatNomination[];
}) {
  if (books.length === 0) return null;
  return (
    <Section title="Nominated more than once" description="Across every year">
      <ul className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {books.map((book) => (
          <li key={book.bookId}>
            <BookLink
              bookClubId={bookClubId}
              bookId={book.bookId}
              className="hover:bg-muted/50 active:bg-muted flex items-center gap-3 p-3 sm:p-4"
            >
              <BookCover
                coverUrl={book.coverUrl}
                title={book.title}
                size="xs"
              />
              <div className="min-w-0 flex-1">
                <p className="text-foreground truncate font-bold">
                  {book.title}
                </p>
                <p className="text-muted-foreground truncate text-sm">
                  {book.author}
                </p>
                <p className="text-subtle-foreground text-sm">
                  {nominationsLabel(book.times, book.picks)}
                </p>
              </div>
              <ChevronRightIcon
                className="text-subtle-foreground size-5 shrink-0"
                aria-hidden
              />
            </BookLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}
