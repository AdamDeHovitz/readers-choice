import type { NativeStackNavigationOptions } from "expo-router";
import { colors, fontFamily, palette } from "./index";

/** Every tab's stack: the sage bar on top, the page's cream underneath. */
export const stackOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.accent },
  headerTintColor: colors.accentForeground,
  headerTitleStyle: { fontFamily: fontFamily.displayBold },
  contentStyle: { backgroundColor: colors.background },
};

/** A long form over everything, with a way out that's always in reach. */
export const formOptions =
  (title: string) =>
  ({
    navigation,
  }: {
    navigation: { goBack: () => void };
  }): NativeStackNavigationOptions => ({
    title,
    presentation: "modal",
    unstable_headerLeftItems: () => [
      {
        type: "button",
        label: "Cancel",
        accessibilityLabel: "Cancel",
        onPress: navigation.goBack,
      },
    ],
  });

/** A short task over the current screen: half height, and drags up to full. */
export const sheetOptions: NativeStackNavigationOptions = {
  presentation: "formSheet",
  headerShown: false,
  sheetAllowedDetents: [0.6, 1],
  sheetGrabberVisible: true,
  contentStyle: { backgroundColor: palette.cream[100] },
};
