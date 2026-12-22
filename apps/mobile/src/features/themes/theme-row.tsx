import { Pressable, StyleSheet, View } from "react-native";
import type { OutputOf } from "@readers-choice/contract/operation";
import {
  deleteTheme,
  listThemes,
  toggleThemeUpvote,
  type ClubTheme,
} from "@readers-choice/contract/themes";
import { withUpvoteToggled } from "@readers-choice/core/themes";
import { useOperationMutation } from "@/api/queries";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { colors, palette, radius, space } from "@/theme";

const toggle = (
  data: OutputOf<typeof listThemes>,
  { themeId }: { themeId: string }
) => ({ themes: withUpvoteToggled(data.themes, themeId) });

/**
 * One theme up for a vote: the upvote toggle, its pitch, and delete where
 * `canDelete` (the server's rule) allows. `onError` gets a failure's message,
 * and null when a new attempt starts.
 */
export function ThemeRow({
  bookClubId,
  theme,
  leading,
  onError,
}: {
  bookClubId: string;
  theme: ClubTheme;
  /** The clear favorite, badged "Most wanted". */
  leading: boolean;
  onError: (message: string | null) => void;
}) {
  const upvote = useOperationMutation(toggleThemeUpvote, {
    query: listThemes,
    queryInput: { bookClubId },
    update: toggle,
    undo: toggle,
  });
  const remove = useOperationMutation(deleteTheme);
  const busy = upvote.isPending || remove.isPending;
  const votes = `${theme.upvoteCount} ${theme.upvoteCount === 1 ? "vote" : "votes"}`;
  const voteColor = theme.userHasUpvoted
    ? colors.primaryForeground
    : colors.foreground;

  function handleUpvote() {
    onError(null);
    upvote.mutate(
      { themeId: theme.id },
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
    remove.mutate(
      { themeId: theme.id },
      { onError: (error) => onError(error.message) }
    );
  }

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          theme.userHasUpvoted
            ? `Remove your upvote from ${theme.name}, ${votes}`
            : `Upvote ${theme.name}, ${votes}`
        }
        accessibilityState={{ selected: theme.userHasUpvoted, disabled: busy }}
        disabled={busy}
        onPress={handleUpvote}
        style={[styles.vote, theme.userHasUpvoted && styles.voted]}
      >
        <Icon name="arrow-up" size={16} color={voteColor} />
        <Text variant="bodyBold" style={[styles.count, { color: voteColor }]}>
          {theme.upvoteCount}
        </Text>
      </Pressable>

      <View style={styles.body}>
        {leading && <Badge label="Most wanted" variant="active" />}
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
          hitSlop={4}
        >
          <Icon name="trash-outline" size={18} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space[3], padding: space[4] },
  vote: {
    width: 44,
    height: 56,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  voted: { backgroundColor: colors.primary, borderColor: colors.primary },
  count: { fontSize: 14, lineHeight: 18 },
  body: { flex: 1, gap: space[1] },
  suggester: { fontSize: 12, lineHeight: 16, color: palette.dark[500] },
  delete: { padding: space[2], alignSelf: "flex-start" },
  dimmed: { opacity: 0.5 },
});
