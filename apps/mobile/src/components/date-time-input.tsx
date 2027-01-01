import DateTimePicker from "@react-native-community/datetimepicker";
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@readers-choice/core/datetime-input";
import { StyleSheet } from "react-native";
import { colors } from "@/theme";

export interface DateTimeInputProps {
  label: string;
  /** Local "YYYY-MM-DDTHH:mm" (packages/core/datetime-input). */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * iOS's own date and time buttons, which open a calendar and a time wheel.
 * Android has no combined picker, so it needs its own version of this file.
 */
export function DateTimeInput({
  label,
  value,
  onChange,
  disabled,
}: DateTimeInputProps) {
  const iso = fromDateTimeInput(value);
  if (!iso) return null;
  return (
    <DateTimePicker
      accessibilityLabel={label}
      mode="datetime"
      display="compact"
      value={new Date(iso)}
      disabled={disabled}
      accentColor={colors.primary}
      themeVariant="light"
      // It measures itself for today's date, not this one, and puts its
      // buttons at the right of that. Filling the field gives every date room.
      style={styles.picker}
      onValueChange={(_event, date) =>
        onChange(toDateTimeInput(date.toISOString()))
      }
    />
  );
}

const styles = StyleSheet.create({ picker: { flexGrow: 1, flexShrink: 1 } });
