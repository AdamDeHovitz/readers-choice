import { StyleSheet, View } from "react-native";
import type {
  ClubRanking as Ranking,
  ClubRankingBook,
} from "@readers-choice/contract/rankings";
import {
  clubScore,
  explainClubRanking,
} from "@readers-choice/core/club-ranking";
import { EmptyState } from "@/components/empty-state";
import { ExpandableText } from "@/components/expandable-text";
import { Icon } from "@/components/icon";
import { PlaceMark } from "@/components/place-mark";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookLine } from "@/features/books/book-line";
import { RepeatNominations } from "@/features/books/repeat-nominations";
import { colors, space } from "@/theme";

/** Everyone's rankings of a year's books combined, best first. */
export function ClubRanking({
  bookClubId,
  data,
}: {
  bookClubId: string;
  data: Ranking;
}) {
  const { year, placed, tooFewReaders, members, minReaders } = data;
  if (placed.length === 0 && tooFewReaders.length === 0) {
    return (
      <View style={styles.page}>
        <EmptyState
          title={`No rankings yet for ${year}`}
          description="The club's ranking appears once members rank the books they read."
        />
        <RepeatNominations bookClubId={bookClubId} />
      </View>
    );
  }

  const rows = (books: ClubRankingBook[], hasPlaces: boolean) => (
    <RowGroup>
      {books.map((book, index) => (
        <ClubRankingRow
          key={book.bookId}
          bookClubId={bookClubId}
          book={book}
          place={hasPlaces ? index + 1 : null}
          members={members}
        />
      ))}
    </RowGroup>
  );

  return (
    <View style={styles.page}>
      <View style={styles.list}>
        <Text variant="caption" muted>
          Everyone&apos;s {year} rankings combined.
        </Text>
        {placed.length > 0 && rows(placed, true)}
      </View>
      {tooFewReaders.length > 0 && (
        <Section
          title="Not enough readers"
          description={`A book needs at least ${minReaders} members to rank it before it gets a place.`}
        >
          {rows(tooFewReaders, false)}
        </Section>
      )}
      <Section title="How it works">
        <ExpandableText>{explainClubRanking(minReaders)}</ExpandableText>
      </Section>
      <RepeatNominations bookClubId={bookClubId} />
    </View>
  );
}

function ClubRankingRow({
  bookClubId,
  book,
  place,
  members,
}: {
  bookClubId: string;
  book: ClubRankingBook;
  place: number | null;
  members: number;
}) {
  const detail = [
    place !== null && `Score ${clubScore(book)}`,
    `${book.readers} of ${members} ranked it`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <BookHistoryLink
      bookClubId={bookClubId}
      bookId={book.bookId}
      label={[
        place !== null && `Number ${place}`,
        `${book.title} by ${book.author}`,
        detail,
      ]
        .filter(Boolean)
        .join(", ")}
      style={styles.row}
    >
      {place !== null && <PlaceMark place={place} />}
      <View style={styles.fill}>
        <BookLine book={book} detail={detail} />
      </View>
      <Icon name="chevron-forward" color={colors.mutedForeground} />
    </BookHistoryLink>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[8] },
  list: { gap: space[3] },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  fill: { flex: 1 },
});
