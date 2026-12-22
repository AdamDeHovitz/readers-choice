import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "@/theme";
import { Text } from "./text";

/** About six lines on a phone; shorter text shows whole. */
const LONG = 280;

/** Text that starts folded when it's long, with a button to read the rest. */
export function ExpandableText({ children }: { children: string }) {
  const [open, setOpen] = useState(false);
  if (children.length <= LONG) return <Text>{children}</Text>;
  return (
    <View>
      <Text numberOfLines={open ? undefined : 5}>{children}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.toggle}
      >
        <Text variant="bodyBold" style={styles.label}>
          {open ? "Show less" : "Show more"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  label: { color: colors.primary },
});
