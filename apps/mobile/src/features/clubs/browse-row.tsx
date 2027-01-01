import { StyleSheet, View } from "react-native";
import type { BrowsableClub } from "@readers-choice/contract/clubs";
import { JOIN_POLICY_COPY } from "@readers-choice/core/join-policy";
import { count } from "@readers-choice/core/plural";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { Text } from "@/components/text";
import { ClubTile } from "@/features/clubs/club-tile";
import { useOpenClub } from "@/features/clubs/use-open-club";
import { colors, radius, space } from "@/theme";

export function memberCount(club: BrowsableClub): string {
  return count(club.memberCount, "member");
}

/** How the reader stands with a club: in it, asked, or how to get in. */
export function ClubStatus({ club }: { club: BrowsableClub }) {
  if (club.isMember) return <Badge label="Member" />;
  if (club.hasPendingRequest) return <Badge label="Requested" />;
  return (
    <Badge
      label={JOIN_POLICY_COPY[club.joinPolicy].label}
      variant={club.joinPolicy === "open" ? "active" : "default"}
    />
  );
}

/** One club in Browse. Opens the club for members, or a sheet to join it. */
export function BrowseRow({ club }: { club: BrowsableClub }) {
  const openClub = useOpenClub();
  const target = club.isMember
    ? { onPress: () => openClub(club.id) }
    : {
        href: { pathname: "/browse/[id]", params: { id: club.id } } as const,
      };
  return (
    <PressableLink {...target} style={styles.card}>
      <ClubTile club={club} />
      <View style={styles.text}>
        <Text variant="bodyBold" style={styles.name} numberOfLines={2}>
          {club.name}
        </Text>
        {club.description && (
          <Text variant="caption" muted numberOfLines={2}>
            {club.description}
          </Text>
        )}
        <View style={styles.meta}>
          <ClubStatus club={club} />
          <Text variant="caption" muted>
            {memberCount(club)}
          </Text>
        </View>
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
  text: { flex: 1, gap: space[1] },
  name: { fontSize: 18 },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[2],
    marginTop: space[1],
  },
});
