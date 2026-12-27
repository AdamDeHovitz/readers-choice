import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { colors, radius, space } from "@/theme";
import { Icon } from "./icon";
import { Text } from "./text";

/** Rows in one rounded card with lines between them, as in iOS Settings. */
export function RowGroup({ children }: { children: ReactNode }) {
  return (
    <View style={styles.group}>
      {Children.toArray(children).map((child, index) => (
        <View key={index} style={index > 0 && styles.divided}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** A row that does something when tapped. */
export function ActionRow({
  label,
  external = false,
  destructive = false,
  disabled = false,
  onPress,
}: {
  label: string;
  /** Opens a web page outside the app. */
  external?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={external ? "link" : "button"}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, destructive && styles.destructive]}>
        {label}
      </Text>
      {external && (
        <Icon name="open-outline" size={18} color={colors.mutedForeground} />
      )}
    </Pressable>
  );
}

/** A row that turns something on or off. */
export function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={[styles.row, styles.switch]}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: space[4],
  },
  switch: { gap: space[3], paddingVertical: space[2] },
  pressed: { backgroundColor: colors.muted },
  disabled: { opacity: 0.5 },
  label: { flex: 1 },
  destructive: { color: colors.destructive },
});
