import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  updateBookOption,
  updateNominationNote,
  type Meeting,
  type Nomination,
} from "@readers-choice/contract/meetings";
import { getMeetingPhase } from "@readers-choice/core/meeting-schedule";
import { descriptionToPlainText } from "@readers-choice/core/sanitize-description";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { BookHeading } from "@/features/books/book-heading";
import { BookAvailability } from "@/features/libraries/book-availability";
import { useReport } from "@/lib/report";
import { colors, space } from "@/theme";
import { NoteField } from "./note-field";

/**
 * One nominated book: what it's about and why it was picked. Nominators edit
 * their note here while nominations are open, and admins the book's details.
 */
export function NominationDetails({
  meeting,
  nomination,
}: {
  meeting: Meeting;
  nomination: Nomination;
}) {
  const [editing, setEditing] = useState<"note" | "book" | null>(null);
  const { book, nominationNote, nominatorName } = nomination;
  const description = descriptionToPlainText(book.description);
  const canEditNote =
    nomination.isViewerNomination && getMeetingPhase(meeting) === "nominating";
  const done = () => setEditing(null);
  const report = useReport();

  return (
    <View style={styles.page}>
      <BookHeading book={book} />

      {editing === "note" ? (
        <EditNote nomination={nomination} onDone={done} />
      ) : (
        (nominationNote || nominatorName) && (
          <View style={styles.note}>
            {nominationNote && (
              <Text style={styles.quote}>{nominationNote}</Text>
            )}
            {nominatorName && (
              <Text variant="caption" muted>
                Nominated by {nominatorName}
              </Text>
            )}
          </View>
        )
      )}

      {/* Above the description, which can run past the sheet. */}
      {!editing && (
        <>
          {canEditNote && (
            <Button
              title={nominationNote ? "Edit your note" : "Add a note"}
              variant="secondary"
              onPress={() => setEditing("note")}
            />
          )}
          {nominationNote && !nomination.isViewerNomination && (
            <Button
              title="Report this note"
              variant="secondary"
              onPress={() =>
                void report(
                  { kind: "nomination", bookOptionId: nomination.id },
                  "this note"
                )
              }
            />
          )}
          {meeting.canManage && (
            <Button
              title="Edit book details"
              variant="secondary"
              onPress={() => setEditing("book")}
            />
          )}
        </>
      )}

      {!editing && getMeetingPhase(meeting) === "voting" && (
        <BookAvailability meetingId={meeting.id} bookOptionId={nomination.id} />
      )}

      {editing === "book" ? (
        <EditBook nomination={nomination} onDone={done} />
      ) : (
        <Text muted={!description}>
          {description || "No description for this book yet."}
        </Text>
      )}
    </View>
  );
}

function EditNote({
  nomination,
  onDone,
}: {
  nomination: Nomination;
  onDone: () => void;
}) {
  const [note, setNote] = useState(nomination.nominationNote ?? "");
  const save = useOperationMutation(updateNominationNote);
  return (
    <View style={styles.form}>
      <NoteField value={note} onChange={setNote} disabled={save.isPending} />
      {save.isError && <Alert message={save.error.message} />}
      <Button
        title="Save note"
        pending={save.isPending}
        onPress={() =>
          save.mutate(
            { bookOptionId: nomination.id, note },
            { onSuccess: onDone }
          )
        }
      />
      <Button
        title="Cancel"
        variant="secondary"
        disabled={save.isPending}
        onPress={onDone}
      />
    </View>
  );
}

function EditBook({
  nomination,
  onDone,
}: {
  nomination: Nomination;
  onDone: () => void;
}) {
  const { book } = nomination;
  const original = descriptionToPlainText(book.description);
  const [description, setDescription] = useState(original);
  const [pages, setPages] = useState(
    book.pageCount ? String(book.pageCount) : ""
  );
  const save = useOperationMutation(updateBookOption);
  return (
    <View style={styles.form}>
      <TextField
        label="Page count"
        placeholder="Number of pages"
        keyboardType="number-pad"
        value={pages}
        onChangeText={setPages}
        editable={!save.isPending}
      />
      <TextField
        label="Description"
        placeholder="Add a short description for this nomination."
        value={description}
        onChangeText={setDescription}
        editable={!save.isPending}
        multiline
      />
      {save.isError && <Alert message={save.error.message} />}
      <Button
        title="Save details"
        pending={save.isPending}
        onPress={() =>
          save.mutate(
            {
              bookOptionId: nomination.id,
              // Untouched, it keeps the formatting this plain text dropped.
              description:
                description === original ? book.description : description,
              pageCount: pages.trim() ? Number(pages) : null,
            },
            { onSuccess: onDone }
          )
        }
      />
      <Button
        title="Cancel"
        variant="secondary"
        disabled={save.isPending}
        onPress={onDone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[5] },
  form: { gap: space[4] },
  note: {
    gap: space[1],
    paddingLeft: space[3],
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
  },
  quote: { fontStyle: "italic" },
});
