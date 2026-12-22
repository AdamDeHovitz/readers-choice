import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { getThemeDeck, listThemes } from "@readers-choice/contract/themes";
import { themeBallot, themeShelf } from "@readers-choice/core/themes";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { Section } from "@/components/section";
import { SuggestTheme } from "@/features/themes/suggest-theme";
import { ThemeBallot } from "@/features/themes/theme-ballot";
import { ThemeDeck } from "@/features/themes/theme-deck";
import { ThemeShelf } from "@/features/themes/theme-shelf";
import { colors, space } from "@/theme";

/** A club's themes (themes.deck, themes.list): answer, suggest and look back, like the website. */
export default function ClubThemes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useOperationQuery(listThemes, { bookClubId: id });
  const deck = useOperationQuery(getThemeDeck, { bookClubId: id });
  const refreshControl = useRefreshControl(query, deck);

  // Held here, not in the ballot, so it outlasts the row (or list) it was about.
  const [actionError, setActionError] = useState<string | null>(null);

  // Answering in the list holds its order still, so rows don't jump away from
  // under a finger. Answering in the deck lets it re-rank.
  const [heldOrder, setHeldOrder] = useState<string[] | null>(null);

  const themes = query.data?.themes ?? [];
  const ballot = themeBallot(themes);
  const shelf = themeShelf(themes);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={refreshControl}
    >
      <QueryStatus query={query} loading="Loading themes…" />
      {query.data && (
        <>
          <Section
            title="Interested?"
            description="The club sees totals, not who picked what."
          >
            <QueryStatus query={deck} loading="Dealing the cards…" />
            {deck.data && (
              <ThemeDeck
                bookClubId={id}
                cards={deck.data.cards}
                onVote={() => setHeldOrder(null)}
              />
            )}
          </Section>
          <SuggestTheme bookClubId={id} />
          <Section
            title="Top themes"
            description="Ranked by members interested, minus members who aren't."
          >
            {actionError && <Alert message={actionError} />}
            {ballot.length > 0 ? (
              <ThemeBallot
                bookClubId={id}
                themes={ballot}
                heldOrder={heldOrder}
                onHoldOrder={setHeldOrder}
                onError={setActionError}
              />
            ) : (
              <EmptyState
                title="No top themes yet"
                description="Themes land here when a member suggests one or is interested in an idea above."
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
