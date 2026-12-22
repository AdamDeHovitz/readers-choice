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

/** A meeting's phase, as decided by packages/core/meeting-schedule. */
export function MeetingStatusBadge({
  meeting,
  inverted = false,
}: {
  meeting: MeetingSchedule;
  /** On a rust card: cream badge with rust text. */
  inverted?: boolean;
}) {
  const phase = getMeetingPhase(meeting);
  return (
    <Badge
      label={MEETING_PHASE_LABELS[phase]}
      variant={inverted ? "inverted" : VARIANTS[phase]}
    />
  );
}
