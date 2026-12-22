import { useId } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { colors, fontFamily, radius, space, type } from "@/theme";
import { Text } from "./text";

/** A labelled text input. `multiline` makes it a few lines tall. */
export function TextField({
  label,
  hint,
  style,
  ...props
}: TextInputProps & {
  label: string;
  /** Muted text beside the label, e.g. "(optional)". */
  hint?: string;
}) {
  const id = useId();
  return (
    <View style={styles.field}>
      <Text variant="bodyBold" nativeID={id}>
        {label}
        {hint && (
          <Text muted accessibilityLiveRegion="polite">
            {" "}
            {hint}
          </Text>
        )}
      </Text>
      <TextInput
        accessibilityLabel={label}
        aria-labelledby={id}
        placeholderTextColor={colors.mutedForeground}
        style={[styles.input, props.multiline && styles.multiline, style]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  input: {
    // No lineHeight: iOS would push single-line text below center.
    fontFamily: fontFamily.body,
    fontSize: type.body.fontSize,
    color: colors.foreground,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 48,
    paddingHorizontal: space[4],
  },
  multiline: {
    minHeight: 96,
    paddingVertical: space[3],
    textAlignVertical: "top",
  },
});
