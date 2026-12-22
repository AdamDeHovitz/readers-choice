import { Pressable, StyleSheet, View } from "react-native";
import { colors, radius, space } from "@/theme";
import { Text } from "./text";

/** Pick one of a few, side by side, like iOS's segmented control. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  /** What's being chosen, for screen readers. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View
      style={[styles.track, disabled && styles.disabled]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={option.label}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text variant={selected ? "bodyBold" : "body"} style={styles.text}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: 3,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space[2],
    borderRadius: radius.md - 3,
  },
  selected: {
    backgroundColor: colors.card,
    shadowColor: colors.foreground,
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  text: { fontSize: 15, textAlign: "center" },
  disabled: { opacity: 0.6 },
});
