"use server";

import * as themes from "@/server/operations/themes";
import { serverAction } from "@/app/_operations/server-action";

export const suggestTheme = serverAction(themes.suggestTheme);
export const setThemeVote = serverAction(themes.setThemeVote);
export const editTheme = serverAction(themes.editTheme);
export const deleteTheme = serverAction(themes.deleteTheme);
export const getThemeSuggestions = serverAction(themes.getThemeSuggestions);
