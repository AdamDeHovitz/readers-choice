import { Pressable, StyleSheet, View } from "react-native";
import { useLargeText } from "@/lib/use-large-text";
import { colors, radius, space } from "@/theme";
import { Button } from "./button";
import { DateTimeInput } from "./date-time-input";
import { Icon } from "./icon";
import { Text } from "./text";

/**
 * A labelled date and time. Blank shows a button that starts from `start`,
 * since the native picker always shows some date.
 */
export function DateTimeField({
  label,
  hint,
  description,
  value,
  onChange,
  start,
  clearable = false,
  disabled,
}: {
  label: string;
  /** Muted text beside the label, e.g. "(optional)". */
  hint?: string;
  /** Muted text under the field. */
  description?: string;
  /** Local "YYYY-MM-DDTHH:mm", or "" when unset. */
  value: string;
  onChange: (value: string) => void;
  /** The value to begin from when a blank field is opened. */
  start: string;
  /** Show a clear button once set, for optional fields. */
  clearable?: boolean;
  disabled?: boolean;
}) {
  const largeText = useLargeText();
  return (
    <View style={styles.field}>
      <Text variant="bodyBold">
        {label}
        {hint && <Text muted> {hint}</Text>}
      </Text>
      {value ? (
        <View style={[styles.row, largeText && styles.stacked]}>
          <Icon name="calendar-outline" color={colors.mutedForeground} />
          <DateTimeInput
            label={label}
            value={value}
            onChange={onChange}
            disabled={disabled}
          />
          {clearable && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label.toLowerCase()}`}
              disabled={disabled}
              onPress={() => onChange("")}
              style={styles.clear}
            >
              <Icon name="close" color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      ) : (
        <Button
          title="Pick a date"
          accessibilityLabel={`Pick a date: ${label.toLowerCase()}`}
          variant="secondary"
          disabled={disabled}
          onPress={() => onChange(start)}
        />
      )}
      {description && (
        <Text variant="caption" muted>
          {description}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  // The same box as a TextField.
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingLeft: space[4],
    paddingRight: space[2],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  // The time wraps under the date.
  stacked: { paddingVertical: space[2] },
  clear: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
