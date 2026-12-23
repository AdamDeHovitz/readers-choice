import type { AwardKind, AwardOutcome, AwardReveals } from "./awards";

/** How both apps lay out a year in review. */

interface ShownAward {
  kind: AwardKind;
  outcome: AwardOutcome;
}

/**
 * The awards in the order they're shown: the club's numbers lead, then
 * members, then books, then (admins only) the ones without enough data.
 */
export function arrangeAwards<Award extends ShownAward>(
  awards: readonly Award[]
) {
  const rest = awards.filter((a) => a.kind !== "club");
  const ready = rest.filter((a) => a.outcome.status === "ready");
  return {
    numbers: awards.find((a) => a.kind === "club"),
    sections: [
      {
        title: "Members",
        description: "Who nominated, voted and showed up.",
        awards: ready.filter((a) => a.kind === "member"),
      },
      {
        title: "Books",
        description: "What we read, and how the votes went.",
        awards: ready.filter((a) => a.kind === "book"),
      },
      {
        title: "Waiting for more data",
        description: "Members won't see these until there's enough data.",
        awards: rest.filter((a) => a.outcome.status !== "ready"),
      },
    ].filter((section) => section.awards.length > 0),
  };
}

/** What an admin should know before showing members an award. */
export const REVEALS_LABEL: Record<AwardReveals, string> = {
  nominations: "Reveals who nominated which books",
  ballots: "Reveals how members voted",
};

/** For an award that features its winner: just the next place, all of it if tied. */
export function nextPlace<Entry extends { place: number }>(
  runnersUp: readonly Entry[]
): Entry[] {
  return runnersUp.filter((entry) => entry.place === runnersUp[0]?.place);
}
