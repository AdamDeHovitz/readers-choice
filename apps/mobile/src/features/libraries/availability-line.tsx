import { StyleSheet, View } from "react-native";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { colors, palette, space } from "@/theme";

export interface Availability {
  text: string;
  /** It can be borrowed right now. */
  available: boolean;
}

/** One line on a ballot row: the quickest way to borrow the book. */
export function AvailabilityLine({ text, available }: Availability) {
  const largeText = useLargeText();
  const color = available ? palette.sage[800] : colors.mutedForeground;
  return (
    <View style={styles.line}>
      <Icon name="library-outline" size={14} color={color} />
      <Text
        variant="caption"
        numberOfLines={largeText ? 3 : 1}
        style={[styles.text, { color }]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: space[1] },
  text: { flex: 1 },
});
