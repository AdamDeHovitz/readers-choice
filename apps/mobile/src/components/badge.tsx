import { StyleSheet, View } from "react-native";
import { colors, palette, radius, space } from "@/theme";
import { Text } from "./text";

// The web badge's variants, plus `inverted` for rust cards.
const TONES = {
  default: { background: colors.muted, color: colors.mutedForeground },
  active: { background: palette.sage[200], color: palette.sage[800] },
  primary: { background: colors.primary, color: colors.primaryForeground },
  inverted: { background: palette.cream[50], color: palette.rust[700] },
} as const;

export type BadgeVariant = keyof typeof TONES;

/** A short status label. */
export function Badge({
  label,
  variant = "default",
}: {
  label: string;
  variant?: BadgeVariant;
}) {
  const tone = TONES[variant];
  return (
    // The outer View takes the place its parent gives it: centered in a row, or
    // a column's whole width, where the badge itself keeps to the left.
    <View>
      <View style={[styles.badge, { backgroundColor: tone.background }]}>
        <Text variant="caption" style={[styles.label, { color: tone.color }]}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radius.sm,
    paddingHorizontal: space[2],
  },
  label: { fontSize: 12, lineHeight: 18 },
});
