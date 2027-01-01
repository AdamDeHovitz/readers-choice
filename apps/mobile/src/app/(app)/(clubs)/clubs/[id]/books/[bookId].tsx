import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { getBookHistory } from "@readers-choice/contract/books";
import { useOperationQuery } from "@/api/queries";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { BookHeading } from "@/features/books/book-heading";
import { BookMeetings } from "@/features/books/book-meetings";
import { BookReaders } from "@/features/books/book-readers";
import { AboutBook } from "@/features/meetings/about-book";
import { colors, space } from "@/theme";

/** What the club did with one book (books.history): nominations, votes, reads and ranks. */
export default function BookHistory() {
  const { id, bookId } = useLocalSearchParams<{ id: string; bookId: string }>();
  const query = useOperationQuery(getBookHistory, { bookClubId: id, bookId });
  const refreshControl = useRefreshControl(query);
  const data = query.data;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={refreshControl}
    >
      <QueryStatus query={query} loading="Loading the book…" />
      {data && (
        <>
          <BookHeading book={data.book} />
          <BookMeetings meetings={data.meetings} />
          {data.rankings.map(({ year, readers }) => (
            <BookReaders key={year} year={year} readers={readers} />
          ))}
          <AboutBook book={data.book} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
});
