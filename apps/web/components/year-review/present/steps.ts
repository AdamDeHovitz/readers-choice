import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";

/** A ready award, as presented. */
export type ReadyAward = YearReviewAward & {
  outcome: Extract<YearReviewAward["outcome"], { status: "ready" }>;
};

/** Whether the presentation shows an award: what members see. */
export function isPresented(award: YearReviewAward): award is ReadyAward {
  return !award.hidden && award.outcome.status === "ready";
}

/**
 * One press of "next" in the presentation. Steps that share a `slide` are
 * the same screen with more of it revealed, so it doesn't redraw.
 */
export type PresentStep = { slide: string } & (
  | { kind: "title"; year: number }
  | {
      kind: "numbers";
      award: ReadyAward;
      /** How many of the stats are showing. */
      shown: number;
    }
  | { kind: "section"; title: string; description: string }
  | {
      kind: "award";
      award: ReadyAward;
      /** Its places, lowest first: each one's entries, ties together. */
      places: YearReviewEntry[][];
      /** How many places are showing, counted from the lowest. */
      revealed: number;
    }
  | { kind: "end"; year: number }
);

const SECTIONS = [
  {
    kind: "member",
    title: "Members",
    description: "Who nominated, voted and showed up.",
  },
  {
    kind: "book",
    title: "Books",
    description: "What we read, and how the votes went.",
  },
] as const;

/**
 * The presentation of a year in review: a title, the Year in Numbers one
 * stat at a time, then each section's awards. An award opens on its title
 * alone, so people can guess, then reveals its places from the lowest up
 * (a podium) or its winners in one go (a winner award, runners-up with
 * them). Only what members see is presented: hidden awards and ones
 * without enough data are left out, even for admins.
 */
export function presentationSteps(
  year: number,
  awards: YearReviewAward[]
): PresentStep[] {
  const shown = awards.filter(isPresented);
  const steps: PresentStep[] = [{ slide: "title", kind: "title", year }];

  const numbers = shown.find((a) => a.kind === "club");
  if (numbers) {
    for (let i = 1; i <= numbers.outcome.winners.length; i++)
      steps.push({
        slide: numbers.key,
        kind: "numbers",
        award: numbers,
        shown: i,
      });
  }

  for (const section of SECTIONS) {
    const sectionAwards = shown.filter((a) => a.kind === section.kind);
    if (sectionAwards.length === 0) continue;
    steps.push({
      slide: `section-${section.kind}`,
      kind: "section",
      title: section.title,
      description: section.description,
    });
    for (const award of sectionAwards) {
      const places = awardPlaces(award);
      for (let revealed = 0; revealed <= places.length; revealed++)
        steps.push({
          slide: award.key,
          kind: "award",
          award,
          places,
          revealed,
        });
    }
  }

  steps.push({ slide: "end", kind: "end", year });
  return steps;
}

/**
 * The groups an award reveals, lowest first. A podium reveals each place
 * in turn; a winner award reveals everything at once.
 */
function awardPlaces(award: ReadyAward): YearReviewEntry[][] {
  const { winners, runnersUp } = award.outcome;
  if (award.display === "winner")
    return winners.length > 0 ? [[...winners]] : [];
  const byPlace = new Map<number, YearReviewEntry[]>();
  for (const entry of [...winners, ...runnersUp]) {
    byPlace.set(entry.place, [...(byPlace.get(entry.place) ?? []), entry]);
  }
  return [...byPlace.entries()]
    .sort(([a], [b]) => b - a)
    .map(([, entries]) => entries);
}
