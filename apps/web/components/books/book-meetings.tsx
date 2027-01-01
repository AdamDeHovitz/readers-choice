import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { NominationNote } from "@/components/nominations/nomination-note";
import { Badge } from "@/components/ui/badge";
import { LocalDate } from "@/components/ui/local-date";
import { Section } from "@/components/ui/page-header";
import {
  bookHistorySummary,
  bookOutcomeDetail,
  bookOutcomeLabel,
  nominatorLabel,
} from "@readers-choice/core/book-history";
import type { BookMeeting } from "@readers-choice/contract/books";

/** Every meeting a book was nominated or picked for, newest first. */
export function BookMeetings({ meetings }: { meetings: BookMeeting[] }) {
  if (meetings.length === 0) return null;
  return (
    <Section title="In your club" description={bookHistorySummary(meetings)}>
      <ul className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {meetings.map((meeting) => (
          <li key={meeting.meetingId}>
            <Meeting meeting={meeting} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Meeting({ meeting }: { meeting: BookMeeting }) {
  const { nomination } = meeting;
  const detail = bookOutcomeDetail(meeting);
  const nominator = nominatorLabel(nomination);
  return (
    <>
      <Link
        href={`/meetings/${meeting.meetingId}`}
        className="hover:bg-muted/50 active:bg-muted flex items-center gap-3 p-4"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-foreground font-bold">
              <LocalDate iso={meeting.meetingDate} format="date" />
            </p>
            <Badge
              variant={meeting.outcome === "picked" ? "primary" : "default"}
            >
              {bookOutcomeLabel(meeting)}
            </Badge>
          </div>
          {meeting.themeName && (
            <p className="text-muted-foreground text-sm">{meeting.themeName}</p>
          )}
          {detail && <p className="text-sm">{detail}</p>}
        </div>
        <ChevronRightIcon
          className="text-subtle-foreground size-5 shrink-0"
          aria-hidden
        />
      </Link>
      {nomination && (nomination.nominationNote || nominator) && (
        <div className="-mt-1 px-4 pb-4">
          <NominationNote
            note={nomination.nominationNote}
            nominatorName={nominator}
            reportId={nomination.isViewerNomination ? undefined : nomination.id}
          />
        </div>
      )}
    </>
  );
}
