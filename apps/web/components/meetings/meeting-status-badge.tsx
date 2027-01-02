import { Badge } from "@/components/ui/badge";
import {
  getMeetingPhase,
  MEETING_PHASE_LABELS,
  type MeetingPhase,
  type MeetingSchedule,
} from "@readers-choice/core/meeting-schedule";

const VARIANTS = {
  nominating: "active",
  voting: "active",
  awaiting_finalization: "default",
  finalized: "primary",
} as const satisfies Record<MeetingPhase, string>;

/**
 * A meeting's phase, as decided by packages/core/meeting-schedule, or what it
 * needs from the reader instead.
 */
export function MeetingStatusBadge({
  meeting,
  todo,
  className,
}: {
  meeting: MeetingSchedule;
  /** From `adminTodo`, in a list, which has no button saying it. */
  todo?: string | null;
  className?: string;
}) {
  const phase = getMeetingPhase(meeting);
  return (
    <Badge variant={todo ? "active" : VARIANTS[phase]} className={className}>
      {todo ?? MEETING_PHASE_LABELS[phase]}
    </Badge>
  );
}
