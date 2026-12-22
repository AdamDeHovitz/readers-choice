import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ClubTheme } from "@readers-choice/contract/themes";
import { inFirstSeenOrder, leadingThemeId } from "@readers-choice/core/themes";
import { colors, radius } from "@/theme";
import { ThemeRow } from "./theme-row";

/** The themes members can still pick, as one card of rows. */
export function ThemeBallot({
  bookClubId,
  themes,
  onError,
}: {
  bookClubId: string;
  /** Still up for a vote, most upvoted first. */
  themes: ClubTheme[];
  /** A failed upvote or delete; null when a new attempt starts. */
  onError: (message: string | null) => void;
}) {
  const [firstSeen] = useState(() => themes.map((theme) => theme.id));
  const leaderId = leadingThemeId(themes);

  return (
    <View style={styles.card}>
      {inFirstSeenOrder(themes, firstSeen).map((theme, index) => (
        <View key={theme.id} style={index > 0 && styles.divider}>
          <ThemeRow
            bookClubId={bookClubId}
            theme={theme}
            leading={theme.id === leaderId}
            onError={onError}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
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
