import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { searchBooks } from "@readers-choice/contract/books";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Badge } from "@/components/badge";
import { RowGroup } from "@/components/row-group";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { useDebounced } from "@/lib/use-debounced";
import { colors, space } from "@/theme";
import { BookLine } from "./book-line";

/** Shorter searches match too much to be useful. */
const MIN_LENGTH = 2;

/**
 * Find a book by title or author (books.search) and pick it. Once picked, it
 * takes the search's place, with a way back.
 */
export function BookPicker({
  label = "Search for a book",
  value,
  onChange,
  unavailableReason,
  autoFocus = false,
  disabled = false,
}: {
  label?: string;
  value: FoundBook | null;
  onChange: (book: FoundBook | null) => void;
  /** Why a book can't be picked, e.g. "Already nominated". */
  unavailableReason?: (book: FoundBook) => string | null;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const typed = text.trim();
  const query = useDebounced(typed);
  const active = typed.length >= MIN_LENGTH;
  const search = useOperationQuery(
    searchBooks,
    { query },
    { enabled: query.length >= MIN_LENGTH && !value }
  );
  // Only what was found for the text as it stands. A search can take seconds,
  // and an earlier one's books would look like the answer to this one.
  const current = active && query === typed;
  const settled = current && !search.isFetching;
  const books = current ? (search.data?.books ?? []) : [];

  if (value) {
    return (
      <PickedBook
        book={value}
        disabled={disabled}
        onClear={() => onChange(null)}
      />
    );
  }

  return (
    <View style={styles.picker}>
      <TextField
        label={label}
        placeholder="Title or author"
        value={text}
        onChangeText={setText}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="words"
        clearButtonMode="while-editing"
        returnKeyType="search"
        editable={!disabled}
      />
      {active && (
        <SearchStatus
          searching={!settled}
          error={search.error}
          found={books.length}
        />
      )}
      {books.length > 0 && (
        <RowGroup>
          {books.map((book) => (
            <FoundBookRow
              key={book.externalId}
              book={book}
              reason={unavailableReason?.(book) ?? null}
              onPress={() => onChange(book)}
            />
          ))}
        </RowGroup>
      )}
    </View>
  );
}

/** What the results themselves don't say: searching, failed, or none. */
function SearchStatus({
  searching,
  error,
  found,
}: {
  searching: boolean;
  error: Error | null;
  found: number;
}) {
  if (searching) return found === 0 && <Text muted>Searching…</Text>;
  if (error) return <Alert message={error.message} />;
  if (found > 0) return null;
  return <Text muted>No books found. Try a different search.</Text>;
}

function PickedBook({
  book,
  disabled,
  onClear,
}: {
  book: FoundBook;
  disabled: boolean;
  onClear: () => void;
}) {
  return (
    <RowGroup>
      <View style={styles.row}>
        <BookLine
          book={book}
          detail={book.publishedYear ? String(book.publishedYear) : null}
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose a different book"
              disabled={disabled}
              hitSlop={space[3]}
              onPress={onClear}
            >
              <Text variant="bodyBold" style={styles.change}>
                Change
              </Text>
            </Pressable>
          }
        />
      </View>
    </RowGroup>
  );
}

/** A search result to pick, or greyed out with the reason it can't be. */
function FoundBookRow({
  book,
  reason,
  onPress,
}: {
  book: FoundBook;
  reason: string | null;
  onPress: () => void;
}) {
  const year = book.publishedYear ? String(book.publishedYear) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`${book.title} by ${book.author}`, year, reason]
        .filter(Boolean)
        .join(", ")}
      accessibilityState={{ disabled: !!reason }}
      disabled={!!reason}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        !!reason && styles.unavailable,
      ]}
    >
      <BookLine
        book={book}
        detail={year}
        trailing={reason && <Badge label={reason} />}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space[3] },
  row: { padding: space[3] },
  pressed: { backgroundColor: colors.muted },
  unavailable: { opacity: 0.6 },
  change: { color: colors.primary },
});
