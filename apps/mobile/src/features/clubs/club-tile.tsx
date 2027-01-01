import { StyleSheet, View } from "react-native";
import { clubTone, type ClubTone } from "@readers-choice/core/club-tone";
import { Text } from "@/components/text";
import { fontFamily, palette, radius } from "@/theme";

const TILES: Record<ClubTone, { background: string; color: string }> = {
  rust: { background: palette.rust[600], color: palette.cream[50] },
  sage: { background: palette.sage[600], color: palette.dark[900] },
  dark: { background: palette.dark[700], color: palette.cream[50] },
  lightRust: { background: palette.rust[300], color: palette.dark[900] },
  darkSage: { background: palette.sage[800], color: palette.cream[50] },
};

/** A club's initial on its own color, the same on both apps. */
export function ClubTile({ club }: { club: { id: string; name: string } }) {
  const tile = TILES[clubTone(club.id)];
  return (
    <View
      style={[styles.tile, { backgroundColor: tile.background }]}
      accessibilityElementsHidden
    >
      <Text
        // The tile's size is fixed, and its club's name is beside it.
        allowFontScaling={false}
        style={[styles.initial, { color: tile.color }]}
      >
        {club.name.trim()[0]?.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 28 },
});
