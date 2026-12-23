import { StyleSheet, View } from "react-native";
import type { Format } from "@readers-choice/core/libraries/overdrive";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { colors, palette, space } from "@/theme";

export const FORMAT_ICON: Record<Format, IconName> = {
  ebook: "book-outline",
  audiobook: "headset-outline",
};

/** The quickest way to borrow a book. */
export interface Availability {
  /** How soon: "Wait ~3 weeks". */
  headline: string;
  /** Where: "Ebook at NYPL". */
  detail?: string | null;
  format?: Format;
  /** It can be borrowed right now. */
  available?: boolean;
}

/**
 * How soon, and an icon for the format. A ballot row has no room for the
 * library's name too: the row's label and the book's sheet have it.
 */
export function AvailabilityLine({
  headline,
  format,
  available,
}: Availability) {
  const largeText = useLargeText();
  const color = available ? palette.sage[800] : colors.mutedForeground;
  return (
    <View style={styles.line}>
      <Icon
        name={format ? FORMAT_ICON[format] : "library-outline"}
        size={14}
        color={color}
      />
      <Text
        variant="caption"
        numberOfLines={largeText ? 2 : 1}
        style={[styles.text, { color }]}
      >
        {headline}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: space[1] },
  text: { flex: 1 },
});
