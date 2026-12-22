import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  createMeeting,
  type ClubMeeting,
} from "@readers-choice/contract/meetings";
import {
  fromDateTimeInput,
  joinDateTimeInput,
} from "@readers-choice/core/datetime-input";
import { suggestMeetingSchedule } from "@readers-choice/core/meeting-defaults";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { space } from "@/theme";
import { MeetingFields, shiftDay, type MeetingValues } from "./meeting-fields";

/**
 * Schedule an upcoming meeting (meetings.create, admins only), like the
 * website's CreateMeetingDialog. Dates start from the club's usual cadence.
 */
export function ScheduleMeetingForm({
  bookClubId,
  meetings,
  onDone,
}: {
  bookClubId: string;
  /** The club's meetings, newest first, to suggest the next one from. */
  meetings: readonly ClubMeeting[];
  /** Called once the meeting is created, or on Cancel. */
  onDone: () => void;
}) {
  const [suggested] = useState(() => suggestMeetingSchedule(meetings));
  const [values, setValues] = useState<MeetingValues>({
    meetingDate: suggested.meetingDate,
    nominationDeadline: suggested.nominationDeadline,
    votingDeadline: suggested.votingDeadline,
    themeName: "",
    details: "",
  });
  const create = useOperationMutation(createMeeting);
  const pending = create.isPending;

  function handleSubmit() {
    const meetingDate = fromDateTimeInput(values.meetingDate);
    if (!meetingDate) return;
    create.mutate(
      {
        bookClubId,
        meetingDate,
        nominationDeadline: fromDateTimeInput(values.nominationDeadline),
        votingDeadline: fromDateTimeInput(values.votingDeadline),
        themeName: values.themeName,
        details: values.details,
      },
      { onSuccess: onDone }
    );
  }

  return (
    <View style={styles.form}>
      <MeetingFields
        bookClubId={bookClubId}
        values={values}
        onChange={setValues}
        firstDate={joinDateTimeInput(
          shiftDay(new Date(), 1),
          suggested.meetingTime
        )}
        disabled={pending}
      />
      {create.isError && <Alert message={create.error.message} />}
      <Button
        title="Create meeting"
        onPress={handleSubmit}
        pending={pending}
        disabled={!values.meetingDate}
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
