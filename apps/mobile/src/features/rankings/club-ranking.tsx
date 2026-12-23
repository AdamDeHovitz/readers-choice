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
import { PressableLink } from "@/components/pressable-link";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { BookLine } from "@/features/books/book-line";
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
      <EmptyState
        title={`No rankings yet for ${year}`}
        description="The club's ranking appears once members rank the books they read."
      />
    );
  }

  const rows = (books: ClubRankingBook[], hasPlaces: boolean) => (
    <RowGroup>
      {books.map((book, index) => (
        <ClubRankingRow
          key={book.bookId}
          bookClubId={bookClubId}
          year={year}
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
          Everyone&apos;s {year} rankings combined. Tap a book to see how each
          member ranked it.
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
    </View>
  );
}

function ClubRankingRow({
  bookClubId,
  year,
  book,
  place,
  members,
}: {
  bookClubId: string;
  year: number;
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
    <PressableLink
      href={{
        pathname: "/clubs/[id]/rankings/[bookId]",
        params: { id: bookClubId, bookId: book.bookId, year },
      }}
      accessibilityLabel={[
        place !== null && `Number ${place}`,
        `${book.title} by ${book.author}`,
        detail,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint="Shows how each member ranked it"
      style={styles.row}
    >
      {place !== null && <PlaceMark place={place} />}
      <View style={styles.fill}>
        <BookLine book={book} detail={detail} />
      </View>
      <Icon name="chevron-forward" color={colors.mutedForeground} />
    </PressableLink>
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
