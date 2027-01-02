import Link from "next/link";
import { CalendarDaysIcon, ChevronRightIcon } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { BookLink } from "@/components/books/book-link";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";
import { LocalDate } from "@/components/ui/local-date";
import { cn } from "@/lib/utils";
import {
  adminTodo,
  splitMeetingTimeline,
} from "@readers-choice/core/meeting-schedule";
import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { MeetingStatusBadge } from "./meeting-status-badge";

/** The club's meetings, split into upcoming (soonest first) and past. */
export function MeetingTimeline({
  bookClubId,
  meetings,
  canManage,
  now = new Date(),
}: {
  bookClubId: string;
  meetings: ClubMeeting[];
  /** Admins see which meetings wait for them. */
  canManage: boolean;
  now?: Date;
}) {
  if (meetings.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDaysIcon />}
        title="No meetings yet"
        description="Scheduled meetings will show up here."
      />
    );
  }

  const { upcoming, past } = splitMeetingTimeline(meetings, now);

  return (
    <div className="space-y-8">
      {upcoming.length > 0 && (
        <Section title="Upcoming">
          <MeetingList
            bookClubId={bookClubId}
            meetings={upcoming}
            canManage={canManage}
            highlight
          />
        </Section>
      )}
      {past.length > 0 && (
        <Section title="Past">
          <MeetingList
            bookClubId={bookClubId}
            meetings={past}
            canManage={canManage}
          />
        </Section>
      )}
    </div>
  );
}

function MeetingList({
  bookClubId,
  meetings,
  canManage,
  highlight = false,
}: {
  bookClubId: string;
  meetings: ClubMeeting[];
  canManage: boolean;
  highlight?: boolean;
}) {
  return (
    <ul className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
      {meetings.map((meeting) => {
        const book = meeting.selectedBook;
        return (
          <li key={meeting.id} className="flex">
            <Link
              href={`/meetings/${meeting.id}`}
              className="hover:bg-muted/50 active:bg-muted flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4"
            >
              <div
                className={cn(
                  "flex size-14 shrink-0 flex-col items-center justify-center rounded-xl",
                  highlight
                    ? "bg-sage-200 text-muted-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <span className="text-[11px] font-bold uppercase">
                  <LocalDate iso={meeting.meetingDate} format="shortMonth" />
                </span>
                <span className="text-foreground text-xl leading-none font-bold">
                  <LocalDate iso={meeting.meetingDate} format="day" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-foreground truncate font-bold">
                  {meeting.theme?.name ?? (
                    <LocalDate iso={meeting.meetingDate} format="monthYear" />
                  )}
                </p>
                {book ? (
                  <p className="text-muted-foreground line-clamp-2 text-sm">
                    {book.title}{" "}
                    <span className="text-subtle-foreground">
                      by {book.author}
                    </span>
                  </p>
                ) : (
                  <MeetingStatusBadge
                    meeting={meeting}
                    todo={canManage ? adminTodo(meeting) : null}
                    className="mt-1"
                  />
                )}
              </div>

              <ChevronRightIcon
                className="text-subtle-foreground size-5 shrink-0"
                aria-hidden
              />
            </Link>
            {book && (
              <BookLink
                bookClubId={bookClubId}
                bookId={book.id}
                aria-label={`About ${book.title}`}
                className="hover:bg-muted/50 active:bg-muted border-border flex items-center border-l px-3 sm:px-4"
              >
                <BookCover
                  coverUrl={book.coverUrl}
                  title={book.title}
                  size="xs"
                />
              </BookLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}
