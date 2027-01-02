import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import {
  otherMeetingAction,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import { LinkRow } from "@/components/link-row";

/**
 * The club home's way into a meeting other than the next one, as on the
 * website: "Vote on the book for February 9" or "Read Dune for February 9".
 */
export function OtherMeetingRow({
  meeting,
  canManage,
}: {
  meeting: ClubMeeting;
  /** Admins are told what a meeting needs from them. */
  canManage: boolean;
}) {
  const deadline = upNextDeadline(meeting, canManage);
  const closes =
    deadline?.at && `${deadline.label} ${formatDate(deadline.at, "deadline")}`;
  const detail = [meeting.theme?.name, closes ?? deadline?.label]
    .filter(Boolean)
    .join(" · ");
  return (
    <LinkRow
      href={{ pathname: "/meetings/[id]", params: { id: meeting.id } }}
      icon={meeting.selectedBook ? "book-outline" : "checkbox-outline"}
      label={`${otherMeetingAction(meeting, canManage)} for ${formatDate(meeting.meetingDate, "monthDay")}`}
      detail={detail || undefined}
    />
  );
}
