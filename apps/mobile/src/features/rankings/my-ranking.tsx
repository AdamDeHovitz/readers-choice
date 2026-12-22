import { StyleSheet, View } from "react-native";
import {
  getMyRanking,
  saveMyRanking,
  type MyRanking as Ranking,
} from "@readers-choice/contract/rankings";
import { formatDate } from "@readers-choice/core/date-format";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { EmptyState } from "@/components/empty-state";
import { Text } from "@/components/text";
import { BookLine } from "@/features/books/book-line";
import { RankBooks } from "@/features/books/rank-books";
import { space } from "@/theme";

/** The reader's own ranking of a year's books. Every change saves itself. */
export function MyRanking({
  bookClubId,
  requestedYear,
  data,
}: {
  bookClubId: string;
  /** The year `data` was asked for; undefined for the latest. */
  requestedYear: number | undefined;
  data: Ranking;
}) {
  const save = useOperationMutation(saveMyRanking, {
    query: getMyRanking,
    queryInput: { bookClubId, year: requestedYear },
    update: (current: Ranking, { ranking, notRead }) => ({
      ...current,
      books: [...ranking, ...notRead].flatMap((id) => {
        const book = current.books.find((b) => b.id === id);
        const rank = ranking.indexOf(id) + 1;
        return book ? { ...book, rank: rank || null } : [];
      }),
    }),
    serial: true,
  });

  const { year, books } = data;
  if (year === null) {
    return (
      <EmptyState
        title="No books to rank yet"
        description="Books show up here once your club picks its first one."
      />
    );
  }

  const ranked = books.filter((b) => b.rank !== null);
  const notRead = books.filter((b) => b.rank === null);

  return (
    <View style={styles.page}>
      <Text variant="caption" muted>
        {ranked.length === 0
          ? `Add the books you read in ${year}, favorite first.`
          : "Drag to reorder. Changes save as you go."}
      </Text>
      {save.isError && <Alert message={save.error.message} />}
      <RankBooks
        ranked={ranked}
        others={notRead}
        othersTitle="Didn't read"
        titleOf={(book) => book.title}
        removeLabel={(title) => `Mark ${title} as not read`}
        renderBook={(book, action) => (
          <View style={styles.book}>
            <BookLine
              book={{
                ...book,
                author: `${book.author} · ${formatDate(book.meetingDate, "shortMonthYear")}`,
              }}
              trailing={action}
            />
          </View>
        )}
        onChange={(ranking) =>
          save.mutate({
            bookClubId,
            year,
            ranking,
            notRead: books
              .map((b) => b.id)
              .filter((id) => !ranking.includes(id)),
          })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[3] },
  book: { padding: space[3] },
});
