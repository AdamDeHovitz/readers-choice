import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { nominateBook, type Meeting } from "@readers-choice/contract/meetings";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { isSameBook } from "@readers-choice/core/book-meta";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { BookPicker } from "@/features/books/book-picker";
import { space } from "@/theme";
import { NoteField } from "./note-field";

/** Search, tap a book, add a note if you like, nominate (meetings.nominate). */
export function NominateForm({
  meeting,
  onDone,
}: {
  meeting: Meeting;
  onDone: () => void;
}) {
  const [book, setBook] = useState<FoundBook | null>(null);
  const [note, setNote] = useState("");
  const nominate = useOperationMutation(nominateBook);
  const pending = nominate.isPending;

  return (
    <View style={styles.form}>
      <BookPicker
        value={book}
        onChange={(next) => {
          setBook(next);
          nominate.reset();
        }}
        unavailableReason={(found) =>
          meeting.nominations.some((n) => isSameBook(n.book, found))
            ? "Already nominated"
            : null
        }
        autoFocus
        disabled={pending}
      />
      {book && (
        <>
          <NoteField value={note} onChange={setNote} disabled={pending} />
          {nominate.isError && <Alert message={nominate.error.message} />}
          <Button
            title="Nominate this book"
            pending={pending}
            onPress={() =>
              nominate.mutate(
                { meetingId: meeting.id, book, note },
                { onSuccess: onDone }
              )
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space[6] } });
