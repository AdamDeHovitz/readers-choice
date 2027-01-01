import Link from "next/link";
import { CalendarClockIcon, CircleSlashIcon } from "lucide-react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import type { ShelfEntry } from "@readers-choice/core/themes";
import { BookCover } from "@/components/books/book-cover";
import { LocalDate } from "@/components/ui/local-date";

type ShelfMeeting = ClubTheme["meetings"][number];

/**
 * The club's reading history through its themes: one cover per meeting,
 * labelled with the theme, newest first. Each opens its meeting.
 */
export function ThemeShelf({
  entries,
}: {
  entries: ShelfEntry<ShelfMeeting>[];
}) {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {entries.map(({ theme, meeting }) => (
        <li key={meeting.id}>
          <Link
            href={`/meetings/${meeting.id}`}
            className="group focus-visible:ring-ring/50 block rounded-lg outline-none focus-visible:ring-[3px]"
          >
            {/* The caption below names the book; don't read it twice. */}
            <div
              aria-hidden
              className="aspect-[2/3] w-full transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
            >
              {meeting.book ? (
                <BookCover
                  coverUrl={meeting.book.coverUrl}
                  title={meeting.book.title}
                  size="fill"
                />
              ) : (
                <NoBookCover isFinalized={meeting.isFinalized} />
              )}
            </div>
            <p className="text-foreground group-hover:text-rust-700 mt-2 line-clamp-2 text-sm leading-snug font-bold break-words">
              {theme.name}
            </p>
            <p className="text-dark-600 mt-0.5 truncate text-xs">
              {meeting.book?.title ??
                (meeting.isFinalized ? "No book recorded" : "Coming up")}
            </p>
            <p className="text-subtle-foreground text-xs">
              <LocalDate iso={meeting.meetingDate} format="shortMonthYear" />
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The empty slot on the shelf for a meeting that hasn't picked a book. */
function NoBookCover({ isFinalized }: { isFinalized: boolean }) {
  const Icon = isFinalized ? CircleSlashIcon : CalendarClockIcon;
  return (
    <div
      className={
        isFinalized
          ? "border-dark-900/20 text-subtle-foreground flex size-full items-center justify-center rounded-[0.2em] border border-dashed"
          : "border-sage-600 bg-sage-100 text-sage-800 flex size-full items-center justify-center rounded-[0.2em] border border-dashed"
      }
    >
      <Icon aria-hidden className="size-6" />
    </div>
  );
}
