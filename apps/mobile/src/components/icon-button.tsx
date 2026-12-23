import { Pressable, StyleSheet } from "react-native";
import { colors } from "@/theme";
import { Icon, type IconName } from "./icon";

/** An icon that does something. `label` says what, for VoiceOver. */
export function IconButton({
  name,
  label,
  disabled = false,
  onPress,
}: {
  name: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Icon name={name} size={26} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  dimmed: { opacity: 0.6 },
});
