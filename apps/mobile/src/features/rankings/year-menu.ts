import type { NativeStackNavigationOptions } from "expo-router";

/** A header menu to switch years; nothing when there's only one. */
export function yearMenu(
  years: readonly number[],
  year: number | null,
  onChange: (year: number) => void
): NativeStackNavigationOptions["unstable_headerRightItems"] {
  if (year === null || years.length < 2) return undefined;
  return () => [
    {
      type: "menu",
      label: String(year),
      accessibilityLabel: `Year, ${year}`,
      menu: {
        items: years.map((option) => ({
          type: "action",
          label: String(option),
          state: option === year ? "on" : "off",
          onPress: () => onChange(option),
        })),
      },
    },
  ];
}
