import Link from "next/link";
import {
  BookOpenIcon,
  ChevronRightIcon,
  VoteIcon,
  BookPlusIcon,
} from "lucide-react";
import { LocalDate } from "@/components/ui/local-date";
import {
  getMeetingPhase,
  otherMeetingAction,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import type { ClubMeeting } from "@readers-choice/contract/meetings";

function MeetingIcon({ meeting }: { meeting: ClubMeeting }) {
  const props = {
    "aria-hidden": true,
    className: "text-primary size-5 shrink-0",
  };
  if (meeting.selectedBook) return <BookOpenIcon {...props} />;
  return getMeetingPhase(meeting) === "nominating" ? (
    <BookPlusIcon {...props} />
  ) : (
    <VoteIcon {...props} />
  );
}

/**
 * The club home's way into a meeting other than the next one: "Vote on the
 * book for February 9" or "Read Dune for February 9".
 */
export function OtherMeetingLink({
  meeting,
  canManage,
}: {
  meeting: ClubMeeting;
  /** Admins are told what a meeting needs from them. */
  canManage: boolean;
}) {
  const deadline = upNextDeadline(meeting, canManage);
  return (
    <Link
      href={`/meetings/${meeting.id}`}
      className="border-border bg-card hover:bg-muted flex items-center gap-3 rounded-2xl border p-4 shadow-xs transition-colors"
    >
      <MeetingIcon meeting={meeting} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">
          {otherMeetingAction(meeting, canManage)} for{" "}
          <LocalDate iso={meeting.meetingDate} format="monthDay" />
        </span>
        <span className="text-muted-foreground block text-sm">
          {meeting.theme?.name}
          {meeting.theme && deadline && " · "}
          {deadline?.label}
          {deadline?.at && (
            <>
              {" "}
              <LocalDate iso={deadline.at} format="deadline" />
            </>
          )}
        </span>
      </span>
      <ChevronRightIcon
        aria-hidden
        className="text-muted-foreground size-5 shrink-0"
      />
    </Link>
  );
}
