import { z } from "zod";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { THEME_PITCH_MAX_LENGTH } from "@readers-choice/core/themes";
import { book, rowId } from "./schemas";

const pitch = z
  .string()
  .trim()
  .max(
    THEME_PITCH_MAX_LENGTH,
    `Keep the pitch under ${THEME_PITCH_MAX_LENGTH} characters`
  );

export const suggestTheme = defineContract({
  name: "themes.suggest",
  kind: "mutation",
  description:
    "Suggest a reading theme for a club (e.g. 'Books set in Japan'), optionally with a short pitch for why the club should read it. Counts the user as interested. Club members only. Returns the new theme's id.",
  input: z.object({
    bookClubId: rowId,
    name: z.string().trim().min(1, "Theme name is required"),
    /** Why the club should read it. Blank means no pitch. */
    pitch: pitch.optional(),
  }),
  output: z.object({ themeId: rowId }),
});

export const editTheme = defineContract({
  name: "themes.edit",
  kind: "mutation",
  description:
    "Change the name or pitch of a theme the user suggested, until a meeting uses it. A field left out stays as it is, and a blank pitch removes it. Fixing a typo in the name keeps everyone's answers; a different name clears other members' answers, so they're asked again. Returns how many answers were cleared.",
  input: z.object({
    themeId: rowId,
    name: z.string().trim().min(1, "Theme name is required").optional(),
    pitch: pitch.optional(),
  }),
  output: z.object({ answersCleared: z.number().int() }),
});

/** What installed apps before themes.setVote call. */
export const toggleThemeUpvote = defineContract({
  name: "themes.toggleUpvote",
  kind: "mutation",
  description:
    "Upvote a theme, or remove the user's upvote if they already gave one. Club members only. Returns whether the theme is now upvoted.",
  input: z.object({ themeId: rowId }),
  output: z.object({ upvoted: z.boolean() }),
});

export const deleteTheme = defineContract({
  name: "themes.delete",
  kind: "mutation",
  description:
    "Delete a theme no meeting has used. Allowed for whoever suggested it and for club admins.",
  input: z.object({ themeId: rowId }),
  output: z.void(),
});

const person = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});

const themeVote = z.enum(["interested", "not_interested"]);

/** A theme the club has, or a starter by its key (which may have no row yet). */
const themeRef = z.union([
  z.object({ themeId: rowId }),
  z.object({ starterKey: z.string().min(1).max(100) }),
]);

export const setThemeVote = defineContract({
  name: "themes.setVote",
  kind: "mutation",
  description:
    "Record whether the user is interested in a theme for their club, replacing any earlier answer; null takes the answer back. Name the theme by themeId, or by the starterKey themes.deck gave. Club members only. Returns the answer now on record.",
  input: z.object({
    bookClubId: rowId,
    theme: themeRef,
    vote: themeVote.nullable(),
  }),
  output: z.object({ vote: themeVote.nullable() }),
});

/** The themes the viewer hasn't answered yet, in the order to show them. */
export const getThemeDeck = defineContract({
  name: "themes.deck",
  kind: "query",
  description:
    "List the themes the user hasn't said yes or no to yet, in the order to ask: other members' suggestions first, then starter ideas from Readers' Choice. Answer with themes.setVote. Club members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({
    cards: z.array(
      z.object({
        theme: themeRef,
        name: z.string(),
        pitch: z.string().nullable(),
        /** Null for a starter, or if whoever suggested it is gone. */
        submittedBy: person.nullable(),
      })
    ),
  }),
  cacheKey: ({ bookClubId }) => keys.clubThemeDeck(bookClubId),
});

/** One theme as the themes screen shows it. */
const clubTheme = z.object({
  id: z.string(),
  name: z.string(),
  /** The suggester's pitch for it, if they wrote one. */
  pitch: z.string().nullable(),
  createdAt: z.string().nullable(),
  submittedBy: person.nullable(),
  /** Whether it came from the Readers' Choice starter list, not a member. */
  isStarter: z.boolean(),
  /** Members interested in it. */
  upvoteCount: z.number().int(),
  /** Members who answered, interested or not. */
  voteCount: z.number().int(),
  /** The viewer's own answer. Other members' answers are never sent. */
  userVote: themeVote.nullable(),
  /** The same as `userVote === "interested"`, for older apps. */
  userHasUpvoted: z.boolean(),
  timesUsed: z.number().int(),
  meetings: z.array(
    z.object({
      id: z.string(),
      meetingDate: z.string(),
      isFinalized: z.boolean(),
      /** The book the meeting read, once one is picked. */
      book: book
        .pick({ id: true, title: true, author: true, coverUrl: true })
        .nullable(),
    })
  ),
  /** Whether the viewer may delete it: the same rule deleteTheme enforces. */
  canDelete: z.boolean(),
  /** Whether the viewer may edit it: the same rule editTheme enforces. */
  canEdit: z.boolean(),
});
export type ClubTheme = z.output<typeof clubTheme>;

/** The themes screen: every theme in a club, newest first. Members only. */
export const listThemes = defineContract({
  name: "themes.list",
  kind: "query",
  description:
    "List every theme in a club, newest first, with its pitch, how many members are interested out of those who answered, who suggested it, the meetings that used it and the books they read, and whether the user may edit or delete it. Club members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({ themes: z.array(clubTheme) }),
  cacheKey: ({ bookClubId }) => keys.clubThemes(bookClubId),
});

/** Theme names for the meeting form's autocomplete. */
export const getThemeSuggestions = defineContract({
  name: "themes.suggestions",
  kind: "query",
  description:
    "List the names of a club's themes, for picking one when planning a meeting. Club members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.array(z.string()),
});
