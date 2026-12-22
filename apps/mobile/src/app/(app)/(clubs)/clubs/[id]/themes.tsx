import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { listThemes } from "@readers-choice/contract/themes";
import { themeBallot, themeShelf } from "@readers-choice/core/themes";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { Section } from "@/components/section";
import { SuggestTheme } from "@/features/themes/suggest-theme";
import { ThemeBallot } from "@/features/themes/theme-ballot";
import { ThemeShelf } from "@/features/themes/theme-shelf";
import { colors, space } from "@/theme";

/** A club's themes (themes.list): suggest, upvote and look back, like the website. */
export default function ClubThemes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useOperationQuery(listThemes, { bookClubId: id });
  const refreshControl = useRefreshControl(query);

  // Held here, not in the ballot, so it outlasts the row (or list) it was about.
  const [actionError, setActionError] = useState<string | null>(null);

  const themes = query.data?.themes ?? [];
  const ballot = themeBallot(themes);
  const shelf = themeShelf(themes);
  const upvoted = ballot.filter((theme) => theme.userHasUpvoted).length;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={refreshControl}
    >
      <QueryStatus query={query} loading="Loading themes…" />
      {query.data && (
        <>
          <SuggestTheme bookClubId={id} />
          <Section
            title="Up for a vote"
            description={
              ballot.length > 0
                ? `You've upvoted ${upvoted} of ${ballot.length}. Upvote every theme you'd happily read.`
                : undefined
            }
          >
            {actionError && <Alert message={actionError} />}
            {ballot.length > 0 ? (
              <ThemeBallot
                bookClubId={id}
                themes={ballot}
                onError={setActionError}
              />
            ) : themes.length > 0 ? (
              <EmptyState
                title="Every theme has been read"
                description="Suggest the next one for the club to vote on."
              />
            ) : (
              <EmptyState
                title="No themes yet"
                description="Suggest the first one. Members upvote the themes they'd like to read next."
              />
            )}
          </Section>
          {shelf.length > 0 && (
            <Section
              title="The shelf"
              description="Every theme the club has used, and the book it read."
            >
              <ThemeShelf entries={shelf} />
            </Section>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
});
