import { StyleSheet, View } from "react-native";
import type { Meeting } from "@readers-choice/contract/meetings";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { Button } from "@/components/button";
import { RowGroup } from "@/components/row-group";
import { Text } from "@/components/text";
import { BookLine } from "@/features/books/book-line";
import { BookPicker } from "@/features/books/book-picker";
import { space } from "@/theme";

/** An admin's choice of book, which skips or overrides the club's vote. */
export interface BookChoice {
  /** Whether they're setting the book themselves. */
  choosing: boolean;
  book: FoundBook | null;
}

export const NO_BOOK_CHOICE: BookChoice = { choosing: false, book: null };

/** Set a meeting's book directly, or leave it to the club or as it is. */
export function MeetingBookField({
  current = null,
  value,
  onChange,
  disabled,
}: {
  /** The meeting's book now, if it has one. */
  current?: Meeting["selectedBook"];
  value: BookChoice;
  onChange: (value: BookChoice) => void;
  disabled: boolean;
}) {
  const { choosing, book } = value;
  const [start, stop] = current
    ? ["Change the book", "Keep the current book"]
    : ["Set the book now", "Let the club choose"];
  return (
    <View style={styles.field}>
      <Text variant="bodyBold">Book</Text>
      {choosing && (
        <BookPicker
          label="Search for the book"
          value={book}
          onChange={(next) => onChange({ choosing, book: next })}
          disabled={disabled}
        />
      )}
      {!choosing && current && (
        <RowGroup>
          <View style={styles.current}>
            <BookLine book={current} />
          </View>
        </RowGroup>
      )}
      {!current && (
        <Text variant="caption" muted>
          {choosing
            ? "This skips or closes nominations and voting."
            : "Members nominate and vote, unless you've already decided."}
        </Text>
      )}
      <Button
        title={choosing ? stop : start}
        variant="secondary"
        disabled={disabled}
        onPress={() => onChange({ choosing: !choosing, book: null })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[3] },
  current: { padding: space[3] },
});
