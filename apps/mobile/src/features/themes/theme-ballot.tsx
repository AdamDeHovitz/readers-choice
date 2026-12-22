import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ClubTheme } from "@readers-choice/contract/themes";
import {
  inFirstSeenOrder,
  leadingThemeId,
  TOP_THEMES_SHOWN,
} from "@readers-choice/core/themes";
import { Button } from "@/components/button";
import { colors, radius, space } from "@/theme";
import { ThemeRow } from "./theme-row";

/** The club's top themes, as one card of rows. */
export function ThemeBallot({
  bookClubId,
  themes,
  heldOrder,
  onHoldOrder,
  onError,
}: {
  bookClubId: string;
  /** Still up for a vote, best score first. */
  themes: ClubTheme[];
  /** Theme ids in the order to keep rows in, or null to rank them. */
  heldOrder: string[] | null;
  onHoldOrder: (order: string[]) => void;
  /** A failed answer or delete; null when a new attempt starts. */
  onError: (message: string | null) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const leaderId = leadingThemeId(themes);
  const rows = heldOrder ? inFirstSeenOrder(themes, heldOrder) : themes;
  const shown = showAll ? rows : rows.slice(0, TOP_THEMES_SHOWN);

  return (
    <View style={styles.list}>
      <View style={styles.card}>
        {shown.map((theme, index) => (
          <View key={theme.id} style={index > 0 && styles.divider}>
            <ThemeRow
              bookClubId={bookClubId}
              theme={theme}
              leading={theme.id === leaderId}
              onVote={() => onHoldOrder(rows.map((row) => row.id))}
              onError={onError}
            />
          </View>
        ))}
      </View>
      {shown.length < rows.length && (
        <Button
          title={`Show all ${rows.length}`}
          variant="secondary"
          onPress={() => setShowAll(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[3] },
  card: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
