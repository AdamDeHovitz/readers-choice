import { Pressable, StyleSheet, View } from "react-native";
import { colors, space } from "@/theme";
import { Icon } from "./icon";
import { RowGroup } from "./row-group";
import { Text } from "./text";

/** Pick one of a few that need explaining: a row each, with a checkmark. */
export function RadioRows<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** What's being chosen, for screen readers. */
  label: string;
  options: readonly { value: T; label: string; description: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <RowGroup>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${option.label}. ${option.description}`}
              onPress={() => {
                if (!selected) onChange(option.value);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.text}>
                <Text variant="bodyBold">{option.label}</Text>
                <Text variant="caption" muted>
                  {option.description}
                </Text>
              </View>
              <View style={styles.check}>
                {selected && (
                  <Icon name="checkmark" size={22} color={colors.primary} />
                )}
              </View>
            </Pressable>
          );
        })}
      </RowGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  pressed: { backgroundColor: colors.muted },
  text: { flex: 1 },
  check: { width: 22 },
});
