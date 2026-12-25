import { StyleSheet, View } from "react-native";
import type { Book } from "@readers-choice/contract/schemas";
import { descriptionToPlainText } from "@readers-choice/core/sanitize-description";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { colors, radius, space } from "@/theme";

/** What the next meeting's book is about; the "Up next" card has the rest. */
export function AboutBook({ book }: { book: Book }) {
  const description = descriptionToPlainText(book.description);
  if (description === "") return null;
  return (
    <Section title="About the book">
      <View style={styles.card}>
        <Text variant="caption" style={styles.text}>
          {description}
        </Text>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space[4],
  },
  text: { lineHeight: 22 },
});
