import Link from "next/link";
import { ChevronRightIcon, VoteIcon } from "lucide-react";
import { LocalDate } from "@/components/ui/local-date";
import {
  getMeetingPhase,
  UP_NEXT_ACTIONS,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import type { ClubMeeting } from "@readers-choice/contract/meetings";

/**
 * The club home's way into a meeting after the next one that still needs a
 * book: "Vote on the book for February 9".
 */
export function PickingLink({ meeting }: { meeting: ClubMeeting }) {
  const deadline = upNextDeadline(meeting);
  return (
    <Link
      href={`/meetings/${meeting.id}`}
      className="border-border bg-card hover:bg-muted flex items-center gap-3 rounded-2xl border p-4 shadow-xs transition-colors"
    >
      <VoteIcon aria-hidden className="text-primary size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">
          {UP_NEXT_ACTIONS[getMeetingPhase(meeting)]} for{" "}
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
