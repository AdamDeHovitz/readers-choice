import {
  getMeetingPhase,
  MEETING_PHASE_LABELS,
  type MeetingPhase,
  type MeetingSchedule,
} from "@readers-choice/core/meeting-schedule";
import { Badge, type BadgeVariant } from "@/components/badge";

// Active (sage) while members can act, rust once a book is picked, muted
// while waiting on an admin.
const VARIANTS: Record<MeetingPhase, BadgeVariant> = {
  nominating: "active",
  voting: "active",
  awaiting_finalization: "default",
  finalized: "primary",
};

/**
 * A meeting's phase, as decided by packages/core/meeting-schedule, or what it
 * needs from the reader instead.
 */
export function MeetingStatusBadge({
  meeting,
  todo,
  inverted = false,
}: {
  meeting: MeetingSchedule;
  /** From `adminTodo`, in a list, which has no button saying it. */
  todo?: string | null;
  /** On a rust card: cream badge with rust text. */
  inverted?: boolean;
}) {
  const phase = getMeetingPhase(meeting);
  const variant = todo ? "active" : VARIANTS[phase];
  return (
    <Badge
      label={todo ?? MEETING_PHASE_LABELS[phase]}
      variant={inverted ? "inverted" : variant}
    />
  );
}
