import { StyleSheet, View } from "react-native";
import {
  isStarterCard,
  type ThemeCard as Card,
} from "@readers-choice/core/theme-deck";
import { Text } from "@/components/text";
import { palette, radius, space } from "@/theme";

/**
 * One theme as a cloth-bound book, like the website's: rust for a member's
 * suggestion, sage for a starter idea.
 */
export function ThemeCard({ card, testID }: { card: Card; testID?: string }) {
  const starter = isStarterCard(card);
  const tone = starter ? sage : rust;
  return (
    // One stop for VoiceOver, which reads the text in it.
    <View
      accessible
      testID={testID}
      style={[styles.card, { backgroundColor: tone.cover }]}
    >
      <View style={[styles.spine, { backgroundColor: tone.spine }]} />
      <View style={styles.words}>
        <Text
          variant="title"
          // Any larger and a long word breaks in two.
          maxFontSizeMultiplier={1.5}
          style={{ color: tone.ink }}
        >
          {card.name}
        </Text>
        {card.pitch && <Text style={{ color: tone.ink }}>{card.pitch}</Text>}
      </View>
      {card.submittedBy && (
        <Text variant="caption" style={{ color: tone.ink }}>
          Suggested by {card.submittedBy.name}
        </Text>
      )}
    </View>
  );
}

const rust = {
  cover: palette.rust[600],
  spine: palette.rust[700],
  ink: palette.cream[50],
};
const sage = {
  cover: palette.sage[600],
  spine: palette.sage[700],
  ink: palette.dark[900],
};

const styles = StyleSheet.create({
  card: {
    minHeight: 280,
    flexGrow: 1,
    justifyContent: "space-between",
    gap: space[6],
    paddingVertical: space[6],
    paddingRight: space[6],
    paddingLeft: space[10],
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  spine: { position: "absolute", top: 0, bottom: 0, left: 0, width: space[4] },
  words: { gap: space[3] },
});
