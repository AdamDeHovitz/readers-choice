import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import type { Book } from "@readers-choice/contract/schemas";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { colors, palette, space } from "@/theme";
import { BookHeading } from "./book-heading";

/**
 * Around a book, wherever a tap has no other meaning: opens what the club
 * did with it. Not for books still being voted on, which have no history yet.
 */
export function BookHistoryLink({
  bookClubId,
  bookId,
  label,
  style,
  children,
}: {
  bookClubId: string;
  bookId: string;
  /** For VoiceOver: the book, and whatever else the row says. */
  label: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <PressableLink
      href={{
        pathname: "/clubs/[id]/books/[bookId]",
        params: { id: bookClubId, bookId },
      }}
      accessibilityLabel={label}
      accessibilityHint="Shows its history in your club"
      style={style}
    >
      {children}
    </PressableLink>
  );
}

/** A book at full size, opening its history. */
export function BookHeadingLink({
  bookClubId,
  book,
  inverted = false,
}: {
  bookClubId: string;
  book: Book;
  /** On a rust card. */
  inverted?: boolean;
}) {
  return (
    <BookHistoryLink
      bookClubId={bookClubId}
      bookId={book.id}
      label={`${book.title} by ${book.author}`}
      style={styles.row}
    >
      <View style={styles.fill}>
        <BookHeading book={book} inverted={inverted} />
      </View>
      <Icon
        name="chevron-forward"
        size={18}
        color={inverted ? palette.rust[100] : colors.mutedForeground}
      />
    </BookHistoryLink>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space[3] },
  fill: { flex: 1 },
});
