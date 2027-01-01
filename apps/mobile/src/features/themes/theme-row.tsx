import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { InputOf, OutputOf } from "@readers-choice/contract/operation";
import {
  deleteTheme,
  listThemes,
  setThemeVote,
  type ClubTheme,
} from "@readers-choice/contract/themes";
import {
  THEME_VOTE_LABELS,
  themeVoteSummary,
  withVote,
  type ThemeVote,
} from "@readers-choice/core/themes";
import { useOperationMutation } from "@/api/queries";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { useReport } from "@/lib/report";
import { colors, palette, radius, space } from "@/theme";

/**
 * One theme up for a vote: its pitch, the member's answer and the count (shown
 * once they've answered, so it doesn't sway them), and edit and
 * delete where `canEdit` and `canDelete` (the server's rules) allow. `onError` gets a failure's message,
 * and null when a new attempt starts.
 */
export function ThemeRow({
  bookClubId,
  theme,
  leading,
  onVote,
  onError,
}: {
  bookClubId: string;
  theme: ClubTheme;
  /** The clear favorite, badged "Most wanted". */
  leading: boolean;
  onVote: () => void;
  onError: (message: string | null) => void;
}) {
  const themeId = theme.id;
  const answer = useOperationMutation(setThemeVote, {
    query: listThemes,
    queryInput: { bookClubId },
    update: (
      data: OutputOf<typeof listThemes>,
      { vote }: InputOf<typeof setThemeVote>
    ) => ({ themes: withVote(data.themes, themeId, vote) }),
  });
  const remove = useOperationMutation(deleteTheme);
  const report = useReport();
  const router = useRouter();
  const busy = answer.isPending || remove.isPending;

  function handleVote(pressed: ThemeVote) {
    onError(null);
    onVote();
    answer.mutate(
      {
        bookClubId,
        theme: { themeId },
        // Pressing the current answer again takes it back.
        vote: theme.userVote === pressed ? null : pressed,
      },
      { onError: (error) => onError(error.message) }
    );
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: "Delete theme?",
      message: `"${theme.name}" will be removed for everyone in the club.`,
      confirmLabel: "Delete",
    });
    if (!confirmed) return;
    onError(null);
    remove.mutate({ themeId }, { onError: (error) => onError(error.message) });
  }

  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <View style={styles.body}>
          {leading && theme.userVote && (
            <Badge label="Most wanted" variant="active" />
          )}
          <Text variant="bodyBold">{theme.name}</Text>
          {theme.pitch && <Text variant="caption">{theme.pitch}</Text>}
          {theme.submittedBy && (
            <Text variant="caption" style={styles.suggester}>
              Suggested by {theme.submittedBy.name}
            </Text>
          )}
        </View>
        {theme.canDelete && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${theme.name}`}
            disabled={busy}
            onPress={handleDelete}
            style={[styles.delete, remove.isPending && styles.dimmed]}
          >
            <Icon
              name="trash-outline"
              size={18}
              color={colors.mutedForeground}
            />
          </Pressable>
        )}
      </View>

      <View style={styles.answers}>
        {(["not_interested", "interested"] as const).map((vote) => {
          const selected = theme.userVote === vote;
          return (
            <Pressable
              key={vote}
              accessibilityRole="button"
              accessibilityLabel={`${THEME_VOTE_LABELS[vote]}: ${theme.name}`}
              accessibilityState={{ selected, disabled: busy }}
              disabled={busy}
              onPress={() => handleVote(vote)}
              style={[
                styles.vote,
                selected && (vote === "interested" ? styles.yes : styles.no),
              ]}
            >
              <Icon
                name={voteIcon(vote, selected)}
                size={18}
                color={selected ? colors.primaryForeground : colors.foreground}
              />
            </Pressable>
          );
        })}
        {theme.userVote && (
          <Text variant="caption" muted style={styles.count}>
            {themeVoteSummary(theme)}
          </Text>
        )}
        {theme.canEdit && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${theme.name}`}
            onPress={() =>
              router.push({
                pathname: "/clubs/[id]/themes/[themeId]",
                params: { id: bookClubId, themeId },
              })
            }
            style={styles.corner}
          >
            <Icon
              name="create-outline"
              size={18}
              color={colors.mutedForeground}
            />
          </Pressable>
        )}
        {!theme.isStarter && !theme.canEdit && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Report ${theme.name}`}
            onPress={() =>
              void report({ kind: "theme", themeId }, "this theme")
            }
            style={styles.corner}
          >
            <Icon
              name="flag-outline"
              size={18}
              color={colors.mutedForeground}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function voteIcon(vote: ThemeVote, selected: boolean) {
  if (vote === "not_interested") return "close";
  return selected ? "heart" : "heart-outline";
}

const styles = StyleSheet.create({
  row: { gap: space[3], padding: space[4] },
  top: { flexDirection: "row", gap: space[2] },
  body: { flex: 1, gap: space[1] },
  suggester: { fontSize: 12, lineHeight: 16, color: colors.mutedForeground },
  answers: { flexDirection: "row", alignItems: "center", gap: space[2] },
  vote: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  yes: { backgroundColor: colors.primary, borderColor: colors.primary },
  no: { backgroundColor: palette.dark[600], borderColor: palette.dark[600] },
  count: { flex: 1 },
  delete: {
    width: 44,
    height: 44,
    marginTop: -space[2],
    marginRight: -space[2],
    alignItems: "center",
    justifyContent: "center",
  },
  corner: {
    width: 44,
    height: 44,
    marginLeft: "auto",
    alignItems: "center",
    justifyContent: "center",
  },
  dimmed: { opacity: 0.5 },
});
