import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  createMeeting,
  type ClubMeeting,
} from "@readers-choice/contract/meetings";
import {
  END_OF_DAY,
  fromDateTimeInput,
  joinDateTimeInput,
  toDateInput,
} from "@readers-choice/core/datetime-input";
import { suggestMeetingSchedule } from "@readers-choice/core/meeting-defaults";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { DateTimeField } from "@/components/date-time-field";
import { TextField } from "@/components/text-field";
import { ThemeField } from "@/features/themes/theme-field";
import { space } from "@/theme";

/** `day` shifted by whole calendar days, as "YYYY-MM-DD". */
function shiftDay(day: Date, days: number): string {
  return toDateInput(
    new Date(day.getFullYear(), day.getMonth(), day.getDate() + days)
  );
}

/** Where a blank nomination deadline starts: the end of the day before the meeting. */
function nominationStart(meetingDate: string): string {
  const now = new Date();
  if (!meetingDate) return joinDateTimeInput(toDateInput(now), END_OF_DAY);
  const dayBefore = shiftDay(new Date(meetingDate), -1);
  // For a meeting today that has passed, so start from the meeting itself.
  return dayBefore < toDateInput(now)
    ? meetingDate
    : joinDateTimeInput(dayBefore, END_OF_DAY);
}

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
  const [schedule, setSchedule] = useState(() =>
    suggestMeetingSchedule(meetings)
  );
  const [themeName, setThemeName] = useState("");
  const [details, setDetails] = useState("");
  const create = useOperationMutation(createMeeting);
  const pending = create.isPending;

  const firstDate = joinDateTimeInput(
    shiftDay(new Date(), 1),
    schedule.meetingTime
  );

  const setField =
    (field: "meetingDate" | "nominationDeadline" | "votingDeadline") =>
    (value: string) =>
      setSchedule((prev) => ({ ...prev, [field]: value }));

  function handleSubmit() {
    const meetingDate = fromDateTimeInput(schedule.meetingDate);
    if (!meetingDate) return;
    create.mutate(
      {
        bookClubId,
        meetingDate,
        nominationDeadline: fromDateTimeInput(schedule.nominationDeadline),
        votingDeadline: fromDateTimeInput(schedule.votingDeadline),
        themeName,
        details,
      },
      { onSuccess: onDone }
    );
  }

  return (
    <View style={styles.form}>
      <DateTimeField
        label="Meeting date & time"
        value={schedule.meetingDate}
        onChange={setField("meetingDate")}
        start={firstDate}
        disabled={pending}
      />
      <ThemeField
        bookClubId={bookClubId}
        value={themeName}
        onChange={setThemeName}
        disabled={pending}
      />
      <TextField
        label="Details & nomination guidance"
        hint="(optional)"
        placeholder="What to include in nomination notes, or reading instructions."
        value={details}
        onChangeText={setDetails}
        editable={!pending}
        multiline
      />
      <DateTimeField
        label="Nomination deadline"
        hint="(optional)"
        description="After this, members can only vote."
        value={schedule.nominationDeadline}
        onChange={setField("nominationDeadline")}
        start={nominationStart(schedule.meetingDate)}
        clearable
        disabled={pending}
      />
      <DateTimeField
        label="Voting deadline"
        hint="(optional)"
        description="Usually set to the meeting time."
        value={schedule.votingDeadline}
        onChange={setField("votingDeadline")}
        start={schedule.meetingDate || firstDate}
        clearable
        disabled={pending}
      />
      {create.isError && <Alert message={create.error.message} />}
      <Button
        title="Create meeting"
        onPress={handleSubmit}
        pending={pending}
        disabled={!schedule.meetingDate}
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
