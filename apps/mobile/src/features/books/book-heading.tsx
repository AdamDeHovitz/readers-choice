import { StyleSheet, View } from "react-native";
import type { Book } from "@readers-choice/contract/schemas";
import { bookMetaLine } from "@readers-choice/core/book-meta";
import { Text } from "@/components/text";
import { BookCover } from "@/features/books/book-cover";
import { fontFamily, palette, radius, space } from "@/theme";

/** A book at full size: cover, title, author, pages and year. */
export function BookHeading({
  book,
  inverted = false,
}: {
  book: Book;
  /** On a rust card: light text, and an edge around the cover. */
  inverted?: boolean;
}) {
  const meta = bookMetaLine(book);
  const soft = inverted && styles.soft;
  return (
    <View style={styles.book}>
      <View style={inverted && styles.edge}>
        <BookCover coverUrl={book.coverUrl} title={book.title} size="md" />
      </View>
      <View style={styles.text}>
        <Text
          variant="lead"
          accessibilityRole="header"
          style={[styles.title, inverted && styles.light]}
        >
          {book.title}
        </Text>
        <Text muted style={soft}>
          by {book.author}
        </Text>
        {meta && (
          <Text variant="caption" muted style={soft}>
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
  light: { color: palette.cream[50] },
  soft: { color: palette.rust[100] },
  edge: {
    alignSelf: "flex-start",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.rust[100],
    borderRadius: radius.sm / 2,
  },
});
