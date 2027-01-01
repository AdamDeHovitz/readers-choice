import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/themes";
import { themeDeck } from "@readers-choice/core/theme-deck";
import {
  isClubTheme,
  themeDeletionBlocker,
  themeEditBlocker,
} from "@readers-choice/core/themes";
import { UserError } from "@readers-choice/core/user-error";
import { loadForMember, requireMember } from "../authz";
import { implement } from "../operation";
import { starterThemes } from "../starter-themes";
import * as themes from "../themes";

export const suggestTheme = implement(
  contract.suggestTheme,
  "Failed to suggest theme",
  async (ctx, { bookClubId, name, pitch }) => {
    await requireMember(
      ctx.db,
      bookClubId,
      ctx.userId,
      "You must be a member to suggest themes"
    );
    const themeId = await themes.suggestTheme(
      ctx.db,
      bookClubId,
      { name, pitch },
      ctx.userId
    );
    ctx.invalidate(keys.clubThemes(bookClubId));
    return { themeId };
  }
);

export const toggleThemeUpvote = implement(
  contract.toggleThemeUpvote,
  "Failed to toggle upvote",
  async (ctx, { themeId }) => {
    const theme = await themes.getThemeContext(ctx.db, themeId);
    await requireMember(
      ctx.db,
      theme.bookClubId,
      ctx.userId,
      "You must be a member to vote on themes"
    );
    const upvoted = await themes.toggleThemeUpvote(ctx.db, themeId, ctx.userId);
    ctx.invalidate(keys.clubThemes(theme.bookClubId));
    return { upvoted };
  }
);

export const setThemeVote = implement(
  contract.setThemeVote,
  "Failed to save your answer",
  async (ctx, { bookClubId, theme, vote }) => {
    await requireMember(
      ctx.db,
      bookClubId,
      ctx.userId,
      "You must be a member to vote on themes"
    );
    const themeId = await themes.resolveTheme(ctx.db, bookClubId, theme, {
      create: vote !== null,
    });
    if (themeId) {
      await themes.setThemeVote(ctx.db, themeId, ctx.userId, vote);
    }
    ctx.invalidate(keys.clubThemes(bookClubId));
    return { vote };
  }
);

export const getThemeDeck = implement(
  contract.getThemeDeck,
  "Failed to load themes",
  async (ctx, { bookClubId }) => {
    const { data: list } = await loadForMember(ctx, bookClubId, () =>
      themes.getBookClubThemes(ctx.viewer, bookClubId)
    );
    return { cards: themeDeck(list, starterThemes) };
  }
);

/** Edit an unused theme (its submitter only). */
export const editTheme = implement(
  contract.editTheme,
  "Failed to edit theme",
  async (ctx, { themeId, name, pitch }) => {
    const theme = await themes.getThemeContext(ctx.db, themeId);
    await requireMember(
      ctx.db,
      theme.bookClubId,
      ctx.userId,
      "You must be a member to edit themes"
    );
    const blocker = themeEditBlocker(theme, ctx.userId);
    if (blocker) throw new UserError(blocker);
    const answersCleared = await themes.editTheme(
      ctx.db,
      theme,
      { name, pitch },
      ctx.userId
    );
    ctx.invalidate(keys.clubThemes(theme.bookClubId));
    return { answersCleared };
  }
);

/** Delete an unused theme (its submitter or a club admin only). */
export const deleteTheme = implement(
  contract.deleteTheme,
  "Failed to delete theme",
  async (ctx, { themeId }) => {
    const theme = await themes.getThemeContext(ctx.db, themeId);
    const membership = await requireMember(
      ctx.db,
      theme.bookClubId,
      ctx.userId,
      "You must be a member to delete themes"
    );
    const blocker = themeDeletionBlocker(theme, {
      userId: ctx.userId,
      isAdmin: membership.isAdmin,
    });
    if (blocker) throw new UserError(blocker);
    await themes.deleteUnusedTheme(ctx.db, theme);
    ctx.invalidate(keys.clubThemes(theme.bookClubId));
  }
);

export const listThemes = implement(
  contract.listThemes,
  "Failed to load themes",
  async (ctx, { bookClubId }) => {
    const { membership, data: list } = await loadForMember(
      ctx,
      bookClubId,
      () => themes.getBookClubThemes(ctx.viewer, bookClubId)
    );
    const member = { userId: ctx.userId, isAdmin: membership.isAdmin };
    return {
      themes: list
        .filter((theme) => !theme.isHidden && isClubTheme(theme))
        .map((theme) => {
          const rules = {
            submittedBy: theme.submittedBy?.id ?? null,
            isStarter: theme.isStarter,
            timesUsed: theme.timesUsed,
          };
          return {
            ...theme,
            canDelete: themeDeletionBlocker(rules, member) === null,
            canEdit: themeEditBlocker(rules, ctx.userId) === null,
          };
        }),
    };
  }
);

export const getThemeSuggestions = implement(
  contract.getThemeSuggestions,
  "Failed to load themes",
  async (ctx, { bookClubId }) => {
    const { data } = await loadForMember(ctx, bookClubId, () =>
      themes.getThemeSuggestions(ctx.viewer, bookClubId)
    );
    return data;
  }
);
