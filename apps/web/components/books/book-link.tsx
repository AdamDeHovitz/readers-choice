import Link from "next/link";

/** A book's page in a club: its nominations, votes and rankings. */
export function bookHref(bookClubId: string, bookId: string): string {
  return `/book-clubs/${bookClubId}/books/${bookId}`;
}

/**
 * Around a book's title or cover, wherever a tap has no other meaning.
 * Without a `bookClubId` it's only its children: for cards that also show
 * books still being voted on, which have no history to open.
 */
export function BookLink({
  bookClubId,
  bookId,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & {
  bookClubId: string | undefined;
  bookId: string;
}) {
  if (!bookClubId) return children;
  return (
    <Link href={bookHref(bookClubId, bookId)} {...props}>
      {children}
    </Link>
  );
}
