import { Image, StyleSheet, View } from "react-native";
import { fontFamily, palette } from "@/theme";
import { Text } from "./text";

/** Someone's picture, or their initial. Decorative: their name is beside it. */
export function Avatar({
  person,
}: {
  person: { name: string; avatarUrl: string | null };
}) {
  return (
    <View style={styles.circle} accessibilityElementsHidden>
      {/* Underneath the picture, so it shows until (or unless) that loads. */}
      <Text style={styles.initial} maxFontSizeMultiplier={1.2}>
        {person.name.trim()[0]?.toUpperCase()}
      </Text>
      {person.avatarUrl && (
        <Image source={{ uri: person.avatarUrl }} style={styles.picture} />
      )}
    </View>
  );
}

const SIZE = 40;

const styles = StyleSheet.create({
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.sage[200],
  },
  initial: { fontFamily: fontFamily.bodyBold, color: palette.sage[800] },
  picture: { position: "absolute", width: SIZE, height: SIZE },
});
