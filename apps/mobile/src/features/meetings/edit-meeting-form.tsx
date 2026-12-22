import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { updateMeeting, type Meeting } from "@readers-choice/contract/meetings";
import type { FoundBook } from "@readers-choice/contract/schemas";
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@readers-choice/core/datetime-input";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { RowGroup } from "@/components/row-group";
import { Text } from "@/components/text";
import { BookLine } from "@/features/books/book-line";
import { BookPicker } from "@/features/books/book-picker";
import { space } from "@/theme";
import { MeetingFields, type MeetingValues } from "./meeting-fields";

/**
 * Change a meeting (meetings.update, admins only): its dates, theme and
 * details, and the chosen book once there is one.
 */
export function EditMeetingForm({
  meeting,
  onDone,
}: {
  meeting: Meeting;
  /** Called once the changes are saved, or on Cancel. */
  onDone: () => void;
}) {
  const [values, setValues] = useState<MeetingValues>(() => ({
    meetingDate: toDateTimeInput(meeting.meetingDate),
    nominationDeadline: meeting.nominationDeadline
      ? toDateTimeInput(meeting.nominationDeadline)
      : "",
    votingDeadline: meeting.votingDeadline
      ? toDateTimeInput(meeting.votingDeadline)
      : "",
    themeName: meeting.theme?.name ?? "",
    details: meeting.details ?? "",
  }));
  const [changingBook, setChangingBook] = useState(false);
  const [newBook, setNewBook] = useState<FoundBook | null>(null);
  const update = useOperationMutation(updateMeeting);
  const pending = update.isPending;

  function handleSubmit() {
    const meetingDate = fromDateTimeInput(values.meetingDate);
    if (!meetingDate) return;
    update.mutate(
      {
        meetingId: meeting.id,
        meetingDate,
        nominationDeadline: fromDateTimeInput(values.nominationDeadline),
        votingDeadline: fromDateTimeInput(values.votingDeadline),
        themeName: values.themeName,
        details: values.details,
        newBook,
      },
      { onSuccess: onDone }
    );
  }

  return (
    <View style={styles.form}>
      {meeting.selectedBook && (
        <View style={styles.book}>
          <Text variant="bodyBold">Book</Text>
          {changingBook ? (
            <BookPicker
              label="Search for the new book"
              value={newBook}
              onChange={setNewBook}
              disabled={pending}
            />
          ) : (
            <RowGroup>
              <View style={styles.current}>
                <BookLine book={meeting.selectedBook} />
              </View>
            </RowGroup>
          )}
          <Button
            title={changingBook ? "Keep the current book" : "Change the book"}
            variant="secondary"
            disabled={pending}
            onPress={() => {
              setChangingBook(!changingBook);
              setNewBook(null);
            }}
          />
        </View>
      )}
      <MeetingFields
        bookClubId={meeting.club.id}
        values={values}
        onChange={setValues}
        firstDate={toDateTimeInput(meeting.meetingDate)}
        disabled={pending}
      />
      {update.isError && <Alert message={update.error.message} />}
      <Button
        title="Save changes"
        onPress={handleSubmit}
        pending={pending}
        disabled={!values.meetingDate || (changingBook && !newBook)}
      />
      <Button
        title="Cancel"
        variant="secondary"
        onPress={onDone}
        disabled={pending}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space[6] },
  book: { gap: space[3] },
  current: { padding: space[3] },
});
