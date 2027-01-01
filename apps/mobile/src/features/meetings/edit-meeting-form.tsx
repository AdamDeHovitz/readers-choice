import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { updateMeeting, type Meeting } from "@readers-choice/contract/meetings";
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@readers-choice/core/datetime-input";
import {
  isMeetingMoved,
  isMeetingOver,
} from "@readers-choice/core/meeting-schedule";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { RowGroup, SwitchRow } from "@/components/row-group";
import { space } from "@/theme";
import { MeetingBookField, NO_BOOK_CHOICE } from "./meeting-book-field";
import { MeetingFields, type MeetingValues } from "./meeting-fields";

/**
 * Change a meeting (meetings.update, admins only): its dates, theme and
 * details, and its book, which closes nominations and voting.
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
  const [choice, setChoice] = useState(NO_BOOK_CHOICE);
  const [notifyClub, setNotifyClub] = useState(true);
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
        newBook: choice.book,
        notifyClub,
      },
      { onSuccess: onDone }
    );
  }

  const needsNominationDeadline =
    !meeting.isFinalized && !choice.choosing && !!values.votingDeadline;

  const newDate = fromDateTimeInput(values.meetingDate) ?? meeting.meetingDate;
  // Changing a book that was already picked tells nobody.
  const setsBook =
    !!choice.book &&
    !meeting.isFinalized &&
    !isMeetingOver({ meetingDate: newDate });
  const moves =
    meeting.notifiesMoves && isMeetingMoved(meeting.meetingDate, newDate);

  return (
    <View style={styles.form}>
      <MeetingBookField
        current={meeting.selectedBook}
        value={choice}
        onChange={setChoice}
        disabled={pending}
      />
      <MeetingFields
        bookClubId={meeting.club.id}
        values={values}
        onChange={setValues}
        firstDate={toDateTimeInput(meeting.meetingDate)}
        needsNominationDeadline={needsNominationDeadline}
        disabled={pending}
      />
      {(setsBook || moves) && (
        <RowGroup>
          <SwitchRow
            label="Notify the club"
            value={notifyClub}
            onChange={setNotifyClub}
          />
        </RowGroup>
      )}
      {update.isError && <Alert message={update.error.message} />}
      <Button
        title="Save changes"
        onPress={handleSubmit}
        pending={pending}
        disabled={
          !values.meetingDate ||
          (needsNominationDeadline && !values.nominationDeadline) ||
          (choice.choosing && !choice.book)
        }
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
