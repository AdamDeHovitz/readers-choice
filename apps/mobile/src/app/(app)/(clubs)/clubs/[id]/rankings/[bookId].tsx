import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import {
  getBookReaders,
  getClubRanking,
} from "@readers-choice/contract/rankings";
import { useOperationQuery } from "@/api/queries";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { FormScreen } from "@/components/form-screen";
import { PlaceMark } from "@/components/place-mark";
import { QueryStatus } from "@/components/query-status";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { BookLine } from "@/features/books/book-line";
import { space } from "@/theme";

/** How each member ranked one book (rankings.book), over the club's ranking. */
export default function BookReaders() {
  const params = useLocalSearchParams<{
    id: string;
    bookId: string;
    year: string;
  }>();
  const bookClubId = params.id;
  const year = Number(params.year);
  const query = useOperationQuery(getBookReaders, {
    bookClubId,
    bookId: params.bookId,
    year,
  });
  const ranking = useOperationQuery(getClubRanking, { bookClubId, year }).data;
  const book = [
    ...(ranking?.placed ?? []),
    ...(ranking?.tooFewReaders ?? []),
  ].find((b) => b.bookId === params.bookId);

  return (
    <FormScreen>
      {book && <BookLine book={book} />}
      <QueryStatus query={query} loading="Loading rankings…" />
      {query.data?.readers.length === 0 && (
        <EmptyState title={`Nobody has ranked this book for ${year}`} />
      )}
      {query.data && query.data.readers.length > 0 && (
        <Section
          title={`How members ranked it in ${year}`}
          description={book && `Average rank ${book.averageRank.toFixed(1)}`}
        >
          <RowGroup>
            {query.data.readers.map((reader) => (
              <View key={reader.userId} style={styles.row}>
                <Avatar person={reader} />
                <Text variant="bodyBold" style={styles.name}>
                  {reader.name}
                </Text>
                <PlaceMark place={reader.rank} />
              </View>
            ))}
          </RowGroup>
        </Section>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  name: { flex: 1 },
});
