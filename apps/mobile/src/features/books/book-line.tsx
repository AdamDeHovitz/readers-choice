import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { fontFamily, space } from "@/theme";
import { BookCover } from "./book-cover";

/** A book in a list: small cover, title and author, then anything extra. */
export function BookLine({
  book,
  detail,
  note,
  extra,
  trailing,
}: {
  book: { title: string; author: string; coverUrl: string | null };
  /** A muted line under the author. */
  detail?: string | null;
  /** What its nominator said about it, in italics. */
  note?: string | null;
  /** Under everything else. */
  extra?: ReactNode;
  /** At the end of the row: a badge, a chevron. */
  trailing?: ReactNode;
}) {
  const largeText = useLargeText();
  return (
    <View style={styles.line}>
      <BookCover coverUrl={book.coverUrl} title={book.title} size="xs" />
      <View style={styles.text}>
        <Text variant="bodyBold" numberOfLines={2} style={styles.title}>
          {book.title}
        </Text>
        <Text variant="caption" muted numberOfLines={1}>
          {book.author}
        </Text>
        {detail && (
          <Text variant="caption" muted numberOfLines={largeText ? 3 : 1}>
            {detail}
          </Text>
        )}
        {note && (
          <Text
            variant="caption"
            muted
            numberOfLines={largeText ? 3 : 1}
            style={styles.note}
          >
            {note}
          </Text>
        )}
        {extra}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: space[3] },
  text: { flex: 1 },
  title: { lineHeight: 20 },
  note: { fontFamily: fontFamily.bodyItalic },
});
