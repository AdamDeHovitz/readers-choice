import { StyleSheet, View } from "react-native";
import type { Book } from "@readers-choice/contract/schemas";
import { bookMetaLine } from "@readers-choice/core/book-meta";
import { Text } from "@/components/text";
import { BookCover } from "@/features/books/book-cover";
import { fontFamily, space } from "@/theme";

/** A book at full size: cover, title, author, pages and year. */
export function BookHeading({ book }: { book: Book }) {
  const meta = bookMetaLine(book);
  return (
    <View style={styles.book}>
      <BookCover coverUrl={book.coverUrl} title={book.title} size="md" />
      <View style={styles.text}>
        <Text variant="lead" accessibilityRole="header" style={styles.title}>
          {book.title}
        </Text>
        <Text muted>by {book.author}</Text>
        {meta && (
          <Text variant="caption" muted>
            {meta}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  book: { flexDirection: "row", gap: space[4] },
  text: { flex: 1, gap: space[1] },
  title: { fontFamily: fontFamily.display },
});
