import { z } from "zod";
import { THEME_PITCH_MAX_LENGTH } from "@readers-choice/core/themes";
import starterThemesJson from "./starter-themes.json";

/**
 * Themes offered to every club (starter-themes.json), so a club with no
 * suggestions still has something to react to. They're shown in file order.
 *
 * A key is permanent: it's stored in `themes.starter_key` once a member
 * answers. Changing a name or pitch only affects clubs nobody answered it in.
 */
const starterTheme = z.object({
  key: z.string().regex(/^[a-z0-9-]+$/, "Keys are lowercase slugs"),
  name: z.string().min(1),
  pitch: z.string().min(1).max(THEME_PITCH_MAX_LENGTH),
  /** Other names for it: a club that has a theme by one isn't offered this. */
  aliases: z.array(z.string().min(1)).default([]),
  /**
   * What liking it says about a reader. Nothing reads these yet; they're for
   * ordering the deck by taste (themeDeck in packages/core/theme-deck.ts).
   */
  tags: z
    .array(
      z.enum([
        "classic",
        "dark",
        "fantasy",
        "fun",
        "global",
        "history",
        "literary",
        "long",
        "mystery",
        "nonfiction",
        "personal",
        "place",
        "romance",
        "scifi",
        "short",
        "warm",
      ])
    )
    .min(1),
});

export type StarterTheme = z.output<typeof starterTheme>;

export const starterThemes: readonly StarterTheme[] = z
  .array(starterTheme)
  .parse(starterThemesJson);

export function findStarterTheme(key: string): StarterTheme | undefined {
  return starterThemes.find((starter) => starter.key === key);
}
