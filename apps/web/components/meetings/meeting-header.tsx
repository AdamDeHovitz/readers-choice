import { CalendarDaysIcon, ClockIcon } from "lucide-react";
import { DeleteMeetingButton } from "@/components/meetings/delete-meeting-button";
import { EditMeetingDialog } from "@/components/meetings/edit-meeting-dialog";
import { MeetingStatusBadge } from "@/components/meetings/meeting-status-badge";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { LocalDate } from "@/components/ui/local-date";
import { PageHeader } from "@/components/ui/page-header";
import type { Meeting } from "@readers-choice/contract/meetings";
import type { MeetingPhase } from "@readers-choice/core/meeting-schedule";

/** What and when a meeting is, the host's note, and an admin's controls. */
export function MeetingHeader({
  meeting,
  phase,
}: {
  meeting: Meeting;
  phase: MeetingPhase;
}) {
  return (
    <div>
      <PageHeader
        className="mb-0"
        eyebrow={<MeetingStatusBadge meeting={meeting} />}
        title={
          meeting.theme?.name ?? (
            <>
              Meeting of <LocalDate iso={meeting.meetingDate} format="date" />
            </>
          )
        }
        description={
          <>
            <p className="flex items-center gap-2">
              <CalendarDaysIcon className="size-4 shrink-0" aria-hidden />
              <LocalDate iso={meeting.meetingDate} format="meeting" />
            </p>
            {phase === "nominating" && (
              <Deadline
                label="Nominations close"
                at={meeting.nominationDeadline}
              />
            )}
            {phase === "voting" && (
              <Deadline label="Voting closes" at={meeting.votingDeadline} />
            )}
            {meeting.theme && !meeting.canManage && (
              <ReportDialog
                target={{ kind: "theme", themeId: meeting.theme.id }}
                what="this theme"
                label="Report theme"
                className="-ml-2"
              />
            )}
          </>
        }
        actions={
          meeting.canManage && (
            <div className="flex gap-2">
              <EditMeetingDialog meeting={meeting} />
              <DeleteMeetingButton
                meetingId={meeting.id}
                bookClubId={meeting.club.id}
                meetingName={meeting.theme?.name}
              />
            </div>
          )
        }
      />
      {meeting.details && (
        <blockquote className="bg-card border-border mt-4 rounded-2xl border p-4 text-sm">
          <p className="text-foreground mb-1 font-bold">From the host</p>
          <p className="text-dark-700 whitespace-pre-wrap">{meeting.details}</p>
          {!meeting.canManage && (
            <ReportDialog
              target={{ kind: "meeting", meetingId: meeting.id }}
              what="this note"
              className="mt-1 -ml-2"
            />
          )}
        </blockquote>
      )}
    </div>
  );
}

function Deadline({ label, at }: { label: string; at: string | null }) {
  if (!at) return null;
  return (
    <p className="flex items-center gap-2">
      <ClockIcon className="size-4 shrink-0" aria-hidden />
      <span>
        {label} <LocalDate iso={at} format="deadline" />
      </span>
    </p>
  );
}
