import "server-only";
import {
  DataSet,
  englishDataset,
  englishRecommendedTransformers,
  RegExpMatcher,
} from "obscenity";
import { UserError } from "@readers-choice/core/user-error";

/**
 * Turns away slurs and obscene language before they're posted, which the App
 * Store requires (guideline 1.2). Sees through spellings like "sh1t".
 *
 * The library's list is far too strict for a book club: it refuses "Moby
 * Dick" and any mention of rape. So we choose the words here, and only refuse
 * what's hardly ever innocent. People can report the rest.
 */

/** Refused everywhere. */
const NEVER = [
  "arabush",
  "bestiality",
  "blowjob",
  "boonga",
  "buttplug",
  "chingchong",
  "chink",
  "cunt",
  "deepthroat",
  "fag",
  "finger bang",
  "gangbang",
  "handjob",
  "jizz",
  "kike",
  "nigger",
  "porn",
  "retard",
  "tranny",
];

/** Also refused where strangers read it. */
const NOT_IN_PUBLIC = ["bitch", "fuck", "pussy", "shit", "slut", "whore"];

function matcherFor(words: string[]): RegExpMatcher {
  const allowed = new Set(words);
  return new RegExpMatcher({
    ...new DataSet<{ originalWord: string }>()
      .addAll(englishDataset)
      .removePhrasesIf(
        ({ metadata }) => !metadata || !allowed.has(metadata.originalWord)
      )
      .build(),
    ...englishRecommendedTransformers,
  });
}

const matchers = {
  /** Read by a club's own members. */
  club: matcherFor(NEVER),
  /** Read by anyone: club names, and people's names. */
  public: matcherFor([...NEVER, ...NOT_IN_PUBLIC]),
};

export function isObjectionable(
  text: string,
  audience: keyof typeof matchers
): boolean {
  return matchers[audience].hasMatch(text);
}

/** Throws a UserError if any of the texts has language we don't allow. */
export function refuseObjectionable(
  audience: keyof typeof matchers,
  ...texts: (string | null | undefined)[]
): void {
  if (texts.some((text) => text && isObjectionable(text, audience))) {
    throw new UserError(
      "That has language we don't allow. Please reword it and try again."
    );
  }
}

/** A name from Google or Apple, which we can't ask someone to reword. */
export function presentableName(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed && !isObjectionable(trimmed, "public") ? trimmed : "Reader";
}
