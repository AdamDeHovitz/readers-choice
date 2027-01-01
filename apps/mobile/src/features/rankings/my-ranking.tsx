import { useMutationState } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import {
  getMyRanking,
  saveMyRanking,
  type MyRanking as Ranking,
} from "@readers-choice/contract/rankings";
import type { InputOf } from "@readers-choice/contract/operation";
import { formatDate } from "@readers-choice/core/date-format";
import { useOperationMutation } from "@/api/queries";
import { EmptyState } from "@/components/empty-state";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookLine } from "@/features/books/book-line";
import { RankBooks } from "@/features/books/rank-books";
import { space } from "@/theme";

/**
 * The latest save's error, if it failed. Kept apart from MyRanking, which is
 * gone by the time a slow save fails if the reader has switched views.
 */
export function useSaveError(bookClubId: string): string | undefined {
  const saves = useMutationState({
    filters: { mutationKey: [saveMyRanking.name] },
    select: ({ state }) => ({
      bookClubId: (state.variables as InputOf<typeof saveMyRanking>).bookClubId,
      error: state.error?.message,
    }),
  });
  // Each save replaces the whole ranking, so only the last one matters.
  return saves.findLast((save) => save.bookClubId === bookClubId)?.error;
}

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
      <RankBooks
        ranked={ranked}
        others={notRead}
        othersTitle="Didn't read"
        titleOf={(book) => book.title}
        removeLabel={(title) => `Mark ${title} as not read`}
        renderBook={(book, action) => (
          <View style={styles.book}>
            <BookHistoryLink
              bookClubId={bookClubId}
              bookId={book.id}
              label={`${book.title} by ${book.author}`}
              style={styles.fill}
            >
              <BookLine
                book={{
                  ...book,
                  // The month jogs the memory; a ranked row has no room for it.
                  author:
                    book.rank === null
                      ? `${book.author} · ${formatDate(book.meetingDate, "shortMonthYear")}`
                      : book.author,
                }}
              />
            </BookHistoryLink>
            {action}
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
  book: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  fill: { flex: 1 },
});
