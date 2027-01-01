/** Wording for a book's history in a club, the same in both apps. */

import { isMeetingOver } from "./meeting-schedule";
import { count } from "./plural";

interface HistoryMeeting {
  meetingDate: string;
  outcome: "picked" | "passed_over" | "undecided";
  pickedTitle: string | null;
  nomination: {
    isViewerNomination: boolean;
    nominatorName: string | null;
  } | null;
  vote: {
    won: boolean;
    support: number;
    voters: number;
    rounds: number;
  } | null;
}

/** What became of the book at one meeting, in a word or two. */
export function bookOutcomeLabel(
  meeting: Pick<HistoryMeeting, "meetingDate" | "outcome">,
  now: Date = new Date()
): string {
  switch (meeting.outcome) {
    case "picked":
      return isMeetingOver(meeting, now) ? "Read" : "Picked";
    case "passed_over":
      return "Not picked";
    case "undecided":
      return "Voting closed";
  }
}

/** How it did in the vote, and what the club chose instead. */
export function bookOutcomeDetail({
  outcome,
  pickedTitle,
  vote,
}: Pick<HistoryMeeting, "outcome" | "pickedTitle" | "vote">): string | null {
  const instead = outcome === "passed_over" ? pickedTitle : null;
  if (!vote) return instead && `The club picked ${instead}.`;
  const voters = count(vote.voters, "voter");
  const support = [
    vote.support === 0 ? `none of ${voters}` : `${vote.support} of ${voters}`,
    // Later rounds add votes from books that dropped out.
    vote.rounds > 1 && "in the first round",
  ]
    .filter(Boolean)
    .join(" ");
  if (vote.won) {
    const won = `Won the vote with ${support}`;
    return instead ? `${won}, but the club picked ${instead}.` : `${won}.`;
  }
  const lost = `Backed by ${support}.`;
  return instead ? `The club picked ${instead}. ${lost}` : lost;
}

/** "you", or the nominator's name where the viewer may know it. */
export function nominatorLabel(
  nomination: HistoryMeeting["nomination"]
): string | null {
  if (nomination?.isViewerNomination) return "you";
  return nomination?.nominatorName ?? null;
}

/** "once", "2 times". */
const timesLabel = (n: number) => (n === 1 ? "once" : count(n, "time"));

/** "Nominated 3 times, never picked". `picks` is how often it was chosen. */
export function nominationsLabel(times: number, picks: number): string {
  if (times === 0 && picks > 0) return `Picked ${timesLabel(picks)}`;
  const picked = picks > 0 ? `picked ${timesLabel(picks)}` : "never picked";
  return `Nominated ${timesLabel(times)}, ${picked}`;
}

/** The sum of a book's meetings; null when there's only one to read. */
export function bookHistorySummary(
  meetings: readonly Pick<HistoryMeeting, "outcome" | "nomination">[]
): string | null {
  if (meetings.length < 2) return null;
  const nominated = meetings.filter((m) => m.nomination).length;
  const picks = meetings.filter((m) => m.outcome === "picked");
  // An admin can set a book nobody nominated for that meeting. "Nominated
  // once, picked once" would read as if its nomination had won.
  if (nominated > 0 && picks.length > 0 && !picks.some((m) => m.nomination)) {
    const elsewhere =
      picks.length === 1 ? "another meeting" : `${picks.length} other meetings`;
    return `Nominated ${timesLabel(nominated)}, picked for ${elsewhere}`;
  }
  return nominationsLabel(nominated, picks.length);
}

/** The mean of members' ranks, or null for one member's, which says nothing. */
export function averageRankLabel(
  readers: readonly { rank: number }[]
): string | null {
  if (readers.length < 2) return null;
  const total = readers.reduce((sum, reader) => sum + reader.rank, 0);
  return `Average rank ${(total / readers.length).toFixed(1)}`;
}
