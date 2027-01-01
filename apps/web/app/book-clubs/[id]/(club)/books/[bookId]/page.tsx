import { cache } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPageData } from "@/app/_operations/page-data";
import { AboutBook } from "@/components/book-clubs/about-book";
import { BookCover } from "@/components/books/book-cover";
import { BookMeetings } from "@/components/books/book-meetings";
import { BookMeta } from "@/components/books/book-meta";
import { BookReaders } from "@/components/books/book-readers";
import { PageHeader } from "@/components/ui/page-header";
import { getBookHistory } from "@/server/operations/books";

interface BookPageProps {
  params: Promise<{ id: string; bookId: string }>;
}

/** Cached for the request: the title needs the book too. */
const loadBook = cache((bookClubId: string, bookId: string) =>
  loadPageData(
    getBookHistory,
    { bookClubId, bookId },
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  )
);

export async function generateMetadata({
  params,
}: BookPageProps): Promise<Metadata> {
  const { id, bookId } = await params;
  const { book } = await loadBook(id, bookId);
  return { title: book.title };
}

/** What the club did with one book: nominations, votes, reads and ranks. */
export default async function BookPage({ params }: BookPageProps) {
  const { id: bookClubId, bookId } = await params;
  const { book, meetings, rankings } = await loadBook(bookClubId, bookId);

  return (
    <div className="space-y-8">
      <div className="flex items-start gap-4 sm:gap-6">
        <div className="shrink-0">
          <BookCover coverUrl={book.coverUrl} title={book.title} size="md" />
        </div>
        <PageHeader
          className="mb-0"
          title={book.title}
          description={
            <>
              <p>by {book.author}</p>
              <BookMeta
                pageCount={book.pageCount}
                publishedYear={book.publishedYear}
                className="text-subtle-foreground mt-1 text-sm"
              />
            </>
          }
        />
      </div>
      <BookMeetings meetings={meetings} />
      {rankings.map(({ year, readers }) => (
        <BookReaders
          key={year}
          bookClubId={bookClubId}
          year={year}
          readers={readers}
        />
      ))}
      <AboutBook book={book} />
    </div>
  );
}
