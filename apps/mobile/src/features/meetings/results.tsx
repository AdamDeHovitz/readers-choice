import { StyleSheet, View } from "react-native";
import type { VotingResults } from "@readers-choice/contract/meetings";
import {
  ELIMINATION_REASONS,
  tallySteps,
  voteCountLabel,
  WINNER_TIEBREAKS,
} from "@readers-choice/core/voting-results-text";
import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icon";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookLine } from "@/features/books/book-line";
import { colors, fontFamily, palette, radius, space } from "@/theme";
import { count } from "@readers-choice/core/plural";

type Round = VotingResults["rounds"][number];

/** Who won the vote, and how many voted. */
export function VoteWinner({
  results,
  bookClubId,
  label = "Winner",
}: {
  results: VotingResults;
  /** To open the book's history; left out while voting is open. */
  bookClubId?: string;
  /** "Currently leading" while voting is open. */
  label?: string;
}) {
  const { winner, voterBreakdown: voters } = results;
  if (!winner) {
    return (
      <EmptyState
        title="No votes yet"
        description="Nobody voted for this meeting's books."
      />
    );
  }
  const book = results.bookDetails.find(
    (b) => b.bookOptionId === winner.bookOptionId
  );
  return (
    <View style={styles.winner}>
      <Text variant="eyebrow" style={styles.winnerLabel}>
        {label}
      </Text>
      {book &&
        (bookClubId ? (
          <BookHistoryLink
            bookClubId={bookClubId}
            bookId={book.bookId}
            label={`${book.title} by ${book.author}`}
          >
            <BookLine
              book={book}
              trailing={
                <Icon
                  name="chevron-forward"
                  size={18}
                  color={colors.mutedForeground}
                />
              }
            />
          </BookHistoryLink>
        ) : (
          <BookLine book={book} />
        ))}
      <Text variant="caption">
        Reached a majority in round {winner.wonInRound} with{" "}
        {voteCountLabel(winner.finalSupport)}.{" "}
        {count(voters.totalVoters, "member")} voted
        {voters.approvalVoters > 0 && voters.rankedVoters > 0
          ? ` (${voters.approvalVoters} by approval, ${voters.rankedVoters} ranked).`
          : "."}
      </Text>
    </View>
  );
}

/** Every round of the count, and how counting works. */
export function RoundByRound({ results }: { results: VotingResults }) {
  const titles = new Map(
    results.bookDetails.map((book) => [book.bookOptionId, book.title])
  );
  const title = (id: string) => titles.get(id) ?? "Unknown";
  return (
    <>
      <Section title="Round by round">
        {results.rounds.map((round) => (
          <RoundCard key={round.round} round={round} title={title} />
        ))}
      </Section>
      <Section title="How it's counted" description="Hybrid instant runoff">
        <View style={styles.steps}>
          {tallySteps(results.tallyRules).map((step, index) => (
            <View key={step} style={styles.step}>
              <Text variant="caption" muted style={styles.stepNumber}>
                {index + 1}.
              </Text>
              <Text variant="caption" style={styles.fill}>
                {step}
              </Text>
            </View>
          ))}
        </View>
      </Section>
    </>
  );
}

function RoundCard({
  round,
  title,
}: {
  round: Round;
  title: (bookOptionId: string) => string;
}) {
  const out = round.eliminated;
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text variant="bodyBold">Round {round.round}</Text>
        <Text variant="caption" muted>
          {round.majorityThreshold} of {round.activeVoters} to win
        </Text>
      </View>
      {round.bookSupport.map(({ bookOptionId, support }) => {
        const won = round.winner === bookOptionId;
        const lost = out?.bookOptionId === bookOptionId;
        const share = round.activeVoters
          ? Math.min(support / round.activeVoters, 1)
          : 0;
        return (
          <View key={bookOptionId} style={styles.support} accessible>
            <View style={styles.heading}>
              <Text
                variant="caption"
                numberOfLines={1}
                style={[styles.fill, won && styles.won, lost && styles.lost]}
              >
                {title(bookOptionId)}
              </Text>
              <Text variant="caption">{voteCountLabel(support)}</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  won && styles.barWon,
                  { width: `${share * 100}%` },
                ]}
              />
            </View>
          </View>
        );
      })}
      {round.winner && (
        <Text variant="caption" style={styles.won}>
          {title(round.winner)} reached a majority
          {round.winnerTiebreak &&
            ` (won a tie for most votes: ${WINNER_TIEBREAKS[round.winnerTiebreak]})`}
          .
        </Text>
      )}
      {!round.winner && out && (
        <Text variant="caption" muted>
          {title(out.bookOptionId)} is out: {ELIMINATION_REASONS[out.reason]}.
          {round.transfers.map(
            (t) =>
              ` ${voteCountLabel(t.count)} moved to ${title(t.toBookOptionId)}.`
          )}
          {round.exhaustedVoters > 0 &&
            ` ${count(round.exhaustedVoters, "ballot has", "ballots have")} no choices left.`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  winner: {
    gap: space[3],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: palette.rust[200],
    borderRadius: radius.lg,
  },
  winnerLabel: { fontSize: 12, letterSpacing: 1, color: palette.rust[700] },
  card: {
    gap: space[3],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  heading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space[3],
  },
  support: { gap: space[1] },
  fill: { flex: 1 },
  won: { color: palette.rust[700], fontFamily: fontFamily.bodyBold },
  lost: { textDecorationLine: "line-through", color: colors.mutedForeground },
  track: {
    height: 6,
    overflow: "hidden",
    borderRadius: 3,
    backgroundColor: colors.muted,
  },
  bar: { height: 6, borderRadius: 3, backgroundColor: palette.sage[600] },
  barWon: { backgroundColor: colors.primary },
  steps: { gap: space[2] },
  step: { flexDirection: "row", gap: space[2] },
  // So the steps line up: digits differ in width.
  stepNumber: { minWidth: space[4] },
});
