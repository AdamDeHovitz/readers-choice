import { StyleSheet, View } from "react-native";
import type { MyClub } from "@readers-choice/contract/clubs";
import { clubTone, type ClubTone } from "@readers-choice/core/club-tone";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { Text } from "@/components/text";
import { colors, fontFamily, palette, radius, space } from "@/theme";

const TILES: Record<ClubTone, { background: string; color: string }> = {
  rust: { background: palette.rust[600], color: palette.cream[50] },
  sage: { background: palette.sage[600], color: palette.dark[900] },
  dark: { background: palette.dark[700], color: palette.cream[50] },
  lightRust: { background: palette.rust[300], color: palette.dark[900] },
  darkSage: { background: palette.sage[800], color: palette.cream[50] },
};

/** One of the member's clubs, as on the website's dashboard. Opens its home. */
export function ClubCard({ club }: { club: MyClub }) {
  const tile = TILES[clubTone(club.id)];
  return (
    <PressableLink
      href={{ pathname: "/clubs/[id]", params: { id: club.id } }}
      style={styles.card}
      accessibilityLabel={club.name}
      accessibilityHint="Opens the club"
    >
      <View style={[styles.tile, { backgroundColor: tile.background }]}>
        <Text style={[styles.initial, { color: tile.color }]}>
          {club.name.trim()[0]?.toUpperCase()}
        </Text>
      </View>
      <View style={styles.text}>
        <View style={styles.header}>
          <Text variant="bodyBold" style={styles.name} numberOfLines={1}>
            {club.name}
          </Text>
          {club.isAdmin && <Badge label="Admin" />}
        </View>
        {club.description && (
          <Text variant="caption" muted numberOfLines={1}>
            {club.description}
          </Text>
        )}
      </View>
      <Icon name="chevron-forward" color={palette.dark[500]} />
    </PressableLink>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space[4],
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 28 },
  text: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: space[2] },
  name: { flexShrink: 1, fontSize: 18 },
});
