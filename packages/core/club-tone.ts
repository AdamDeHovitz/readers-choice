/** The colours a club's tile can have. Each app maps them to its own styles. */
export const CLUB_TONES = [
  "rust",
  "sage",
  "dark",
  "lightRust",
  "darkSage",
] as const;
export type ClubTone = (typeof CLUB_TONES)[number];

/** A club's fixed colour, from its id, so clubs are easy to tell apart. */
export function clubTone(clubId: string): ClubTone {
  let hash = 0;
  for (const char of clubId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return CLUB_TONES[Math.abs(hash) % CLUB_TONES.length];
}
