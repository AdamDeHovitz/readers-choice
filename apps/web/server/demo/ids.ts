import { seedFromString } from "@readers-choice/core/meeting-ballots";

/**
 * A stable row id for a piece of demo data, e.g. demoId("meeting:circe").
 * Rebuilding the club gives every row the same id, so links into it keep
 * working. Shaped like a v4 uuid, with over 100 hashed bits, so in practice
 * it never collides with a real (random) one.
 */
export function demoId(key: string): string {
  const hex = [1, 2, 3, 4]
    .map((n) => seedFromString(`${n}:${key}`).toString(16).padStart(8, "0"))
    .join("")
    .split("");
  // The version and variant digits of a v4 uuid.
  hex[12] = "4";
  hex[16] = "8";
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

export const DEMO_CLUB_ID = demoId("club");
/** The shared account every demo visitor is signed in as. */
export const DEMO_VISITOR_ID = demoId("user:visitor");

/** Demo accounts' emails use the reserved .invalid domain: no inbox exists. */
export function demoEmail(userKey: string): string {
  return `${userKey}@demo.invalid`;
}
