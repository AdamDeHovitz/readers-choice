import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import {
  getMeetingPhase,
  UP_NEXT_ACTIONS,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import { LinkRow } from "@/components/link-row";

/**
 * The club home's way into a meeting after the next one that still needs a
 * book, as on the website: "Vote on the book for February 9".
 */
export function PickingRow({ meeting }: { meeting: ClubMeeting }) {
  const deadline = upNextDeadline(meeting);
  const closes =
    deadline?.at && `${deadline.label} ${formatDate(deadline.at, "deadline")}`;
  const detail = [meeting.theme?.name, closes ?? deadline?.label]
    .filter(Boolean)
    .join(" · ");
  return (
    <LinkRow
      href={{ pathname: "/meetings/[id]", params: { id: meeting.id } }}
      icon="checkbox-outline"
      label={`${UP_NEXT_ACTIONS[getMeetingPhase(meeting)]} for ${formatDate(meeting.meetingDate, "monthDay")}`}
      detail={detail || undefined}
    />
  );
}
