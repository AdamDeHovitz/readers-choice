import { StyleSheet, View } from "react-native";
import { fontFamily, palette } from "@/theme";
import { Text } from "./text";

const TONES = [
  { background: palette.rust[600], color: palette.cream[50] },
  { background: palette.sage[200], color: palette.sage[800] },
  { background: palette.cream[200], color: palette.dark[600] },
];

/** A place in a ranking, as a number in a circle: rust for 1st, sage for 2nd. */
export function PlaceMark({ place }: { place: number }) {
  const tone = TONES[Math.min(place, TONES.length) - 1];
  return (
    <View
      accessible
      accessibilityLabel={`Number ${place}`}
      style={[styles.circle, { backgroundColor: tone.background }]}
    >
      <Text
        maxFontSizeMultiplier={1.3}
        style={[styles.number, { color: tone.color }]}
      >
        {place}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontFamily: fontFamily.display, fontSize: 18 },
});
