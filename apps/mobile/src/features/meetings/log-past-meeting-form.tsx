import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { logPastMeeting } from "@readers-choice/contract/meetings";
import type { FoundBook } from "@readers-choice/contract/schemas";
import {
  fromDateTimeInput,
  joinDateTimeInput,
} from "@readers-choice/core/datetime-input";
import { DEFAULT_MEETING_TIME } from "@readers-choice/core/meeting-defaults";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { BookPicker } from "@/features/books/book-picker";
import { space } from "@/theme";
import { MeetingFields, shiftDay, type MeetingValues } from "./meeting-fields";

/** Add a meeting that already happened, with its book (meetings.logPast). */
export function LogPastMeetingForm({
  bookClubId,
  onDone,
}: {
  bookClubId: string;
  /** Called once the meeting is logged, or on Cancel. */
  onDone: () => void;
}) {
  const [values, setValues] = useState<MeetingValues>({
    meetingDate: "",
    nominationDeadline: "",
    votingDeadline: "",
    themeName: "",
    details: "",
  });
  const [book, setBook] = useState<FoundBook | null>(null);
  const log = useOperationMutation(logPastMeeting);
  const pending = log.isPending;

  function handleSubmit() {
    const meetingDate = fromDateTimeInput(values.meetingDate);
    if (!meetingDate || !book) return;
    const { themeName, details } = values;
    log.mutate(
      { bookClubId, meetingDate, themeName, details, book },
      { onSuccess: onDone }
    );
  }

  return (
    <View style={styles.form}>
      <BookPicker
        label="Which book did you read?"
        value={book}
        onChange={setBook}
        disabled={pending}
      />
      <MeetingFields
        bookClubId={bookClubId}
        values={values}
        onChange={setValues}
        firstDate={joinDateTimeInput(
          shiftDay(new Date(), -1),
          DEFAULT_MEETING_TIME
        )}
        bookDecided
        disabled={pending}
      />
      {log.isError && <Alert message={log.error.message} />}
      <Button
        title="Log meeting"
        onPress={handleSubmit}
        pending={pending}
        disabled={!values.meetingDate || !book}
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

const styles = StyleSheet.create({ form: { gap: space[6] } });
