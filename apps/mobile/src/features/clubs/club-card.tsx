import { StyleSheet, View } from "react-native";
import type { MyClub } from "@readers-choice/contract/clubs";
import { formatDate } from "@readers-choice/core/date-format";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { colors, radius, space } from "@/theme";
import { ClubTile } from "./club-tile";

/** One of the member's clubs, as on the website's dashboard. Opens its home. */
export function ClubCard({ club }: { club: MyClub }) {
  const largeText = useLargeText();
  const detail =
    club.description ||
    (club.joinedAt && `Joined ${formatDate(club.joinedAt, "shortMonthYear")}`);
  return (
    <PressableLink
      href={{ pathname: "/clubs/[id]", params: { id: club.id } }}
      style={styles.card}
      accessibilityLabel={club.name}
      accessibilityHint="Opens the club"
    >
      <ClubTile club={club} />
      <View style={styles.text}>
        <View style={[styles.header, largeText && styles.stacked]}>
          <Text variant="bodyBold" style={styles.name} numberOfLines={2}>
            {club.name}
          </Text>
          {club.isAdmin && <Badge label="Admin" />}
        </View>
        {detail && (
          <Text variant="caption" muted numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      <Icon name="chevron-forward" color={colors.mutedForeground} />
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
  text: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: space[2] },
  stacked: { flexDirection: "column", alignItems: "flex-start" },
  name: { flexShrink: 1, fontSize: 18 },
});
