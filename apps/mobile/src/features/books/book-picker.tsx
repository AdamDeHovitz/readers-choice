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
    { enabled: query.length >= MIN_LENGTH && !value, keepPrevious: true }
  );
  const settled = query === typed && !search.isFetching;
  const books = active ? (search.data?.books ?? []) : [];

  if (value) {
    return (
      <RowGroup>
        <View style={styles.row}>
          <BookLine
            book={value}
            detail={value.publishedYear ? String(value.publishedYear) : null}
            trailing={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose a different book"
                disabled={disabled}
                hitSlop={space[3]}
                onPress={() => onChange(null)}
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
      {active && search.isError && settled && (
        <Alert message={search.error.message} />
      )}
      {active && !settled && books.length === 0 && (
        <Text muted>Searching…</Text>
      )}
      {active && settled && search.isSuccess && books.length === 0 && (
        <Text muted>No books found. Try a different search.</Text>
      )}
      {books.length > 0 && (
        <RowGroup>
          {books.map((book) => {
            const reason = unavailableReason?.(book) ?? null;
            return (
              <Pressable
                key={book.externalId}
                accessibilityRole="button"
                accessibilityLabel={[
                  `${book.title} by ${book.author}`,
                  book.publishedYear,
                  reason,
                ]
                  .filter(Boolean)
                  .join(", ")}
                accessibilityState={{ disabled: !!reason }}
                disabled={!!reason}
                onPress={() => onChange(book)}
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.pressed,
                  !!reason && styles.unavailable,
                ]}
              >
                <BookLine
                  book={book}
                  detail={
                    book.publishedYear ? String(book.publishedYear) : null
                  }
                  trailing={reason && <Badge label={reason} />}
                />
              </Pressable>
            );
          })}
        </RowGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space[3] },
  row: { padding: space[3] },
  pressed: { backgroundColor: colors.muted },
  unavailable: { opacity: 0.6 },
  change: { color: colors.primary },
});
