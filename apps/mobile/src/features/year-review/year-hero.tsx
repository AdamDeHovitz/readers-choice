import { StyleSheet, View } from "react-native";
import type { YearReviewAward } from "@readers-choice/contract/year-review";
import { Badge } from "@/components/badge";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { fontFamily, palette, radius, space } from "@/theme";
import { AwardNote } from "./award-note";
import { EditAwardButton } from "./edit-award-button";

/** The screen's one bold block: the year, and the club's numbers. */
export function YearHero({
  bookClubId,
  year,
  numbers,
  canEdit,
}: {
  bookClubId: string;
  year: number;
  /** The Year in Numbers award, if the reader may see it. */
  numbers: YearReviewAward | undefined;
  canEdit: boolean;
}) {
  const largeText = useLargeText();
  const outcome = numbers?.outcome;
  // For members, a bold block with nothing but the year adds little.
  if (!canEdit && outcome?.status !== "ready") return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.fill}>
          <Text variant="eyebrow" style={styles.soft}>
            {numbers?.title ?? "Year in review"}
          </Text>
          <Text variant="hero" accessibilityRole="header" style={styles.bold}>
            {year}
          </Text>
        </View>
        {canEdit && numbers && (
          <EditAwardButton
            bookClubId={bookClubId}
            year={year}
            award={numbers}
            color={palette.cream[50]}
          />
        )}
      </View>
      {numbers?.hidden && (
        <Badge label="Numbers hidden from members" variant="inverted" />
      )}
      {numbers?.note && (
        <AwardNote color={palette.cream[50]}>{numbers.note}</AwardNote>
      )}
      {outcome?.status === "ready" && (
        <View style={[styles.stats, numbers?.hidden && styles.faded]}>
          {outcome.winners.map((entry, index) => (
            <View
              key={index}
              accessible
              style={[styles.stat, largeText && styles.fullWidth]}
            >
              <Text
                // "12 nominations" is a little wide for half a row.
                numberOfLines={largeText ? undefined : 1}
                adjustsFontSizeToFit={!largeText}
                style={[styles.bold, styles.number]}
              >
                {entry.name}
              </Text>
              <Text variant="caption" style={styles.soft}>
                {entry.stat}
              </Text>
            </View>
          ))}
        </View>
      )}
      {outcome?.status === "not_enough_data" && (
        <Text variant="caption" style={styles.soft}>
          {outcome.reason}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[4],
    padding: space[5],
    backgroundColor: palette.rust[600],
    borderRadius: radius.xl,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: space[3] },
  fill: { flex: 1 },
  soft: { color: palette.rust[100] },
  bold: { color: palette.cream[50] },
  faded: { opacity: 0.6 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space[3] },
  stat: {
    // Two to a row.
    flexGrow: 1,
    flexBasis: "45%",
    padding: space[3],
    backgroundColor: palette.rust[700],
    borderRadius: radius.md,
  },
  fullWidth: { flexBasis: "100%" },
  number: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 28 },
});
