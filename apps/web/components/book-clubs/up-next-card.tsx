import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ClockIcon,
  SparklesIcon,
} from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { BookLink } from "@/components/books/book-link";
import { BookMeta } from "@/components/books/book-meta";
import { MeetingStatusBadge } from "@/components/meetings/meeting-status-badge";
import { Button } from "@/components/ui/button";
import { LocalDate } from "@/components/ui/local-date";
import { nothingScheduled } from "@readers-choice/core/club-setup";
import {
  upNextAction,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import type { ClubMeeting } from "@readers-choice/contract/meetings";

// The club home's one bold block: rust, so it stands apart from the sage
// top bar, with a cream button as its single action.
const CARD = "bg-rust-600 text-cream-50 rounded-3xl p-5 shadow-md sm:p-6";
const BUTTON =
  "bg-cream-50 text-rust-700 hover:bg-cream-100 mt-5 w-full sm:w-auto";

/**
 * The club home's lead: the next meeting, with its book once there is one,
 * or what it needs from the reader until then (nominate, vote, wait for
 * results). Suggests themes when nothing is scheduled.
 */
export function UpNextCard({
  bookClubId,
  meeting,
  hasMeetings,
  canManage,
}: {
  bookClubId: string;
  meeting: ClubMeeting | null;
  /** Whether the club has any meetings, past ones included. */
  hasMeetings: boolean;
  /** Admins are told what the meeting needs from them. */
  canManage: boolean;
}) {
  if (!meeting) {
    const { title, description } = nothingScheduled(hasMeetings);
    return (
      <section className={CARD}>
        <p className="text-rust-100 text-xs font-bold tracking-wide uppercase">
          Up next
        </p>
        <h2 className="font-display mt-1 text-2xl">{title}</h2>
        <p className="text-rust-100 mt-1 text-sm">{description}</p>
        <Button asChild className={BUTTON}>
          <Link href={`/book-clubs/${bookClubId}/themes`}>
            <SparklesIcon aria-hidden />
            Suggest a theme
          </Link>
        </Button>
      </section>
    );
  }

  const book = meeting.selectedBook;
  const deadline = upNextDeadline(meeting, canManage);

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-rust-100 text-xs font-bold tracking-wide uppercase">
          Up next
        </p>
        {/* A book says it's settled better than "Finalized" does. */}
        {!book && (
          <MeetingStatusBadge
            meeting={meeting}
            className="bg-cream-50 text-rust-700"
          />
        )}
      </div>
      {book ? (
        <BookLink
          bookClubId={bookClubId}
          bookId={book.id}
          className="mt-3 flex gap-4"
        >
          <div className="border-rust-100/40 shrink-0 self-start overflow-hidden rounded border">
            <BookCover coverUrl={book.coverUrl} title={book.title} size="md" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl leading-tight text-balance sm:text-3xl">
              {book.title}
            </h2>
            <p className="mt-1">by {book.author}</p>
            <BookMeta
              pageCount={book.pageCount}
              publishedYear={book.publishedYear}
              className="text-rust-100 mt-1 text-sm"
            />
          </div>
          <ChevronRightIcon
            className="text-rust-100 size-5 shrink-0 self-center"
            aria-hidden
          />
        </BookLink>
      ) : (
        <h2 className="font-display mt-1 text-2xl text-balance sm:text-3xl">
          {meeting.theme?.name ?? "Next meeting"}
        </h2>
      )}
      <ul className="text-rust-100 mt-3 space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          <CalendarDaysIcon className="size-4 shrink-0" aria-hidden />
          <LocalDate iso={meeting.meetingDate} format="meeting" />
        </li>
        {book && meeting.theme && (
          <li className="flex items-center gap-2">
            <SparklesIcon className="size-4 shrink-0" aria-hidden />
            {meeting.theme.name}
          </li>
        )}
        {deadline && (
          <li className="flex items-center gap-2">
            <ClockIcon className="size-4 shrink-0" aria-hidden />
            <span>
              {deadline.label}
              {deadline.at && (
                <>
                  {" "}
                  <LocalDate iso={deadline.at} format="deadline" />
                </>
              )}
            </span>
          </li>
        )}
      </ul>
      {meeting.details && (
        <blockquote className="bg-rust-700 mt-4 rounded-xl p-3 text-sm">
          <p className="mb-1 font-bold">From the host</p>
          <p className="whitespace-pre-wrap">{meeting.details}</p>
        </blockquote>
      )}
      <Button asChild size="lg" className={BUTTON}>
        <Link href={`/meetings/${meeting.id}`}>
          {upNextAction(meeting, canManage)}
          <ArrowRightIcon aria-hidden />
        </Link>
      </Button>
    </section>
  );
}
