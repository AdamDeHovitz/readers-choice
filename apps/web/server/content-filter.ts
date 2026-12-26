import "server-only";
import { UserError } from "@readers-choice/core/user-error";

/**
 * Turns away slurs and obscene language before they're posted, which the App
 * Store requires (guideline 1.2).
 *
 * It matches whole words from a short list we wrote, because word-list
 * libraries refuse people called Fagan or Fukuda, and books called "Moby
 * Dick". A word belongs here only if it's hardly ever innocent and isn't
 * anyone's name: "kike" is missing because it's short for Enrique. People can
 * report the rest.
 */

/** Refused everywhere. */
const NEVER = [
  ...["nigger", "niggers", "nigga", "niggas"],
  ...["faggot", "faggots", "fag", "fags", "tranny", "trannies"],
  ...["kikes", "spics", "gooks", "wetback", "wetbacks", "pakis"],
  ...["raghead", "ragheads", "towelhead", "towelheads"],
  ...["retard", "retards", "retarded"],
  ...["cunt", "cunts", "blowjob", "blowjobs", "handjob", "handjobs"],
  ...["gangbang", "cumshot"],
];

/** Also refused where strangers read it. */
const NOT_IN_PUBLIC = [
  ...["fuck", "fucks", "fucked", "fucker", "fuckers", "fucking"],
  ...["motherfucker", "motherfuckers", "motherfucking"],
  ...["shit", "shits", "shitty", "asshole", "assholes"],
];

const blocked = {
  /** Read by a club's own members. */
  club: new Set(NEVER),
  /** Read by anyone: club names, and people's names. */
  public: new Set([...NEVER, ...NOT_IN_PUBLIC]),
};
type Audience = keyof typeof blocked;

/** Characters typed in place of a letter, as in "sh1t". */
const LOOKALIKES: Record<string, string> = {
  "0": "o",
  "1": "i",
  "!": "i",
  "3": "e",
  "4": "a",
  "@": "a",
  "5": "s",
  $: "s",
};

/** Innocent phrases with a listed word in them. */
const FINE = /\ben retard\b/g; // French for "late"

/** The text's words, lowercase, with the usual disguises taken off. */
function wordsIn(text: string): string[] {
  const plain = text
    .normalize("NFKC")
    // Invisible characters, such as a zero-width space inside a word.
    .replace(/\p{Cf}/gu, "")
    .toLowerCase()
    // Punctuation between words isn't a lookalike: "Oh shit!"
    .replace(/[!@$]+(?![\p{L}\p{N}])/gu, " ")
    .replace(FINE, " ")
    // A number in front of a word is a number: "5pics".
    .replace(/(?<![\p{L}\p{N}])\d+/gu, " ")
    .replace(/[01345!@$]/g, (char) => LOOKALIKES[char] ?? char);
  return plain.match(/\p{L}+/gu) ?? [];
}

/** Letters written one at a time, joined up: "you c.u.n.t" gives "cunt". */
function spelledOut(words: string[]): string {
  return words
    .map((word) => (word.length === 1 ? word : " "))
    .join("")
    .trim();
}

export function isObjectionable(text: string, audience: Audience): boolean {
  const words = wordsIn(text);
  const spelled = spelledOut(words);
  // Short ones could be initials.
  for (const word of blocked[audience]) {
    if (word.length > 3 && spelled.includes(word)) return true;
  }
  return words.some((word) =>
    // Drawn out: "fuuuck" is "fuck", and "niggger" is "nigger".
    [
      word,
      word.replace(/(\p{L})\1{2,}/gu, "$1"),
      word.replace(/(\p{L})\1{2,}/gu, "$1$1"),
    ].some((spelling) => blocked[audience].has(spelling))
  );
}

/** Throws a UserError if any of the texts has language we don't allow. */
export function refuseObjectionable(
  audience: Audience,
  ...texts: (string | null | undefined)[]
): void {
  if (texts.some((text) => text && isObjectionable(text, audience))) {
    throw new UserError(
      "That has language we don't allow. Please reword it and try again."
    );
  }
}

/**
 * For edits: like refuseObjectionable, but lets text through if it's what was
 * there already. Forms send every field, so someone fixing a date shouldn't be
 * stopped by words they didn't write. `loadCurrent` runs only if it matters.
 */
export async function refuseObjectionableEdit(
  audience: Audience,
  text: string | null | undefined,
  loadCurrent: () => Promise<string | null>
): Promise<void> {
  if (!text || !isObjectionable(text, audience)) return;
  if (text !== (await loadCurrent())) refuseObjectionable(audience, text);
}

/** A name from Google or Apple if we can show it; null if not. */
export function presentableName(
  name: string | null | undefined
): string | null {
  const trimmed = name?.trim();
  return trimmed && !isObjectionable(trimmed, "public") ? trimmed : null;
}
