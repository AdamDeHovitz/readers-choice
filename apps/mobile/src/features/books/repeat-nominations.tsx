import { StyleSheet, View } from "react-native";
import { listRepeatNominations } from "@readers-choice/contract/books";
import { nominationsLabel } from "@readers-choice/core/book-history";
import { useOperationQuery } from "@/api/queries";
import { Icon } from "@/components/icon";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { colors, space } from "@/theme";
import { BookHistoryLink } from "./book-history-link";
import { BookLine } from "./book-line";

/** Books the club keeps nominating, across every year. */
export function RepeatNominations({ bookClubId }: { bookClubId: string }) {
  const { data } = useOperationQuery(listRepeatNominations, { bookClubId });
  if (!data || data.books.length === 0) return null;
  return (
    <Section title="Nominated more than once" description="Across every year">
      <RowGroup>
        {data.books.map((book) => {
          const label = nominationsLabel(book.times, book.picks);
          return (
            <BookHistoryLink
              key={book.bookId}
              bookClubId={bookClubId}
              bookId={book.bookId}
              label={`${book.title} by ${book.author}, ${label}`}
              style={styles.row}
            >
              <View style={styles.fill}>
                <BookLine book={book} detail={label} />
              </View>
              <Icon name="chevron-forward" color={colors.mutedForeground} />
            </BookHistoryLink>
          );
        })}
      </RowGroup>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  fill: { flex: 1 },
});
