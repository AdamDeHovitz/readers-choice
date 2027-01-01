import {
  getMeetingPhase,
  splitMeetingTimeline,
  type MeetingSchedule,
} from "./meeting-schedule";
import { count } from "./plural";

/**
 * Pure rules for getting a new club to its first meeting: which steps its
 * admins have left. Worked out from the club as it is, so nothing is stored
 * and a step an admin did some other way counts.
 */

/** Members it takes, the creator included, for a vote to mean something. */
const ENOUGH_MEMBERS = 3;

export type ClubSetupStepKey = "invite" | "schedule" | "nominate";

export interface ClubSetupStep {
  key: ClubSetupStepKey;
  label: string;
  /** Where the step stands, or what it waits for. */
  detail: string;
  /** `waiting` on an earlier step, so there's nothing to open yet. */
  state: "done" | "ready" | "waiting";
}

export interface ClubSetup {
  steps: ClubSetupStep[];
  /** The meeting to nominate for, once there is one. */
  meetingId: string | null;
}

export interface SetupMeeting extends MeetingSchedule {
  id: string;
  meetingDate: string;
  selectedBook: object | null;
  nominationCount: number;
}

/**
 * What a new club's admins still have to do, or null once it's running: when
 * every step is done, or the club has met.
 */
export function clubSetup(
  {
    memberCount,
    meetings,
  }: { memberCount: number; meetings: readonly SetupMeeting[] },
  now: Date = new Date()
): ClubSetup | null {
  const { upcoming, past } = splitMeetingTimeline(meetings, now);
  if (past.length > 0) return null;

  // The meeting to fill with books: one still taking them, if there is one.
  const isOpen = (m: SetupMeeting) => getMeetingPhase(m, now) === "nominating";
  const meeting = upcoming.find(isOpen) ?? upcoming.at(0);

  const steps = [
    inviteStep(memberCount),
    scheduleStep(upcoming.length),
    nominateStep(upcoming, meeting !== undefined && isOpen(meeting)),
  ];
  if (steps.every((step) => step.state === "done")) return null;
  return { steps, meetingId: meeting?.id ?? null };
}

/** By member count, until there are enough. */
const INVITE_DETAILS: Record<number, string | undefined> = {
  1: "Just you so far",
  2: "Just you and one other so far",
};

function inviteStep(memberCount: number): ClubSetupStep {
  const done = memberCount >= ENOUGH_MEMBERS;
  return {
    key: "invite",
    label: "Invite people",
    detail: INVITE_DETAILS[memberCount] ?? count(memberCount, "member"),
    state: done ? "done" : "ready",
  };
}

function scheduleStep(scheduled: number): ClubSetupStep {
  return {
    key: "schedule",
    label: "Schedule the first meeting",
    detail:
      scheduled > 0
        ? `${count(scheduled, "meeting")} scheduled`
        : "You can move it later",
    state: scheduled > 0 ? "done" : "ready",
  };
}

function nominateStep(
  upcoming: readonly SetupMeeting[],
  isOpen: boolean
): ClubSetupStep {
  const step = { key: "nominate", label: "Nominate the first book" } as const;
  if (upcoming.some((m) => m.selectedBook)) {
    return { ...step, detail: "The book is picked", state: "done" };
  }
  const nominated = upcoming.reduce((n, m) => n + m.nominationCount, 0);
  if (nominated > 0) {
    return {
      ...step,
      detail: `${count(nominated, "book")} nominated`,
      state: "done",
    };
  }
  if (upcoming.length === 0) {
    return { ...step, detail: "Once there's a meeting", state: "waiting" };
  }
  return {
    ...step,
    detail: isOpen
      ? "Yours gets the others started"
      : "Nominations closed with no books",
    state: "ready",
  };
}

/** The club home's lead with nothing scheduled, for everyone else. */
export function nothingScheduled(hasMeetings: boolean) {
  return hasMeetings
    ? {
        title: "No meeting scheduled",
        description: "Help pick what comes next by suggesting a theme.",
      }
    : {
        title: "No meetings yet",
        description:
          "Once an admin sets a date, you'll nominate and vote on a book here. Until then, suggest a theme.",
      };
}
