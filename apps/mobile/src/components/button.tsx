import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
} from "react-native";
import { colors, radius, space } from "@/theme";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

/** The app's button. `primary` for the main action on a screen. */
export function Button({
  title,
  variant = "primary",
  pending = false,
  icon,
  accessibilityState,
  disabled,
  ...props
}: Omit<PressableProps, "children"> & {
  title: string;
  variant?: "primary" | "secondary";
  /** Shows a spinner and blocks presses while an action runs. */
  pending?: boolean;
  icon?: IconName;
}) {
  const inactive = disabled || pending;
  const primary = variant === "primary";
  const color = primary ? colors.primaryForeground : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        ...accessibilityState,
        disabled: !!inactive,
        busy: pending,
      }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        (pressed || inactive) && styles.dimmed,
      ]}
      {...props}
    >
      {pending ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={styles.label}>
          {icon && <Icon name={icon} color={color} />}
          <Text variant="bodyBold" style={[styles.title, { color }]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: space[6],
    alignItems: "center",
    justifyContent: "center",
  },
  label: { flexDirection: "row", alignItems: "center", gap: space[2] },
  title: { flexShrink: 1, textAlign: "center" },
  primary: { backgroundColor: colors.primary },
  secondary: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dimmed: { opacity: 0.6 },
});
