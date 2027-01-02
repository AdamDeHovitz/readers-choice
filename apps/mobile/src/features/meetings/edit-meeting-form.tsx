import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { updateMeeting, type Meeting } from "@readers-choice/contract/meetings";
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@readers-choice/core/datetime-input";
import {
  toScheduleInput,
  withMovedDate,
} from "@readers-choice/core/meeting-defaults";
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
  /** Called once the changes are saved. */
  onDone: () => void;
}) {
  const [openedAt] = useState(() => new Date());
  const [values, setValues] = useState<MeetingValues>(() => ({
    ...toScheduleInput(meeting),
    themeName: meeting.theme?.name ?? "",
    details: meeting.details ?? "",
  }));
  const [choice, setChoice] = useState(NO_BOOK_CHOICE);
  const [notifyClub, setNotifyClub] = useState(true);
  const update = useOperationMutation(updateMeeting);
  const pending = update.isPending;

  function handleChange(next: MeetingValues) {
    setValues(
      next.meetingDate === values.meetingDate
        ? next
        : withMovedDate(values, next.meetingDate, meeting, openedAt)
    );
  }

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
        onChange={handleChange}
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
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space[6] } });
