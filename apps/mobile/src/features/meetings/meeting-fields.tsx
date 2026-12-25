import {
  END_OF_DAY,
  joinDateTimeInput,
  toDateInput,
} from "@readers-choice/core/datetime-input";
import { DateTimeField } from "@/components/date-time-field";
import { TextField } from "@/components/text-field";
import { ThemeField } from "@/features/themes/theme-field";

/** A meeting's form. Dates are local "YYYY-MM-DDTHH:mm", or "" when unset. */
export interface MeetingValues {
  meetingDate: string;
  nominationDeadline: string;
  votingDeadline: string;
  themeName: string;
  details: string;
}

/** `day` shifted by whole calendar days, as "YYYY-MM-DD". */
export function shiftDay(day: Date, days: number): string {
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

/** The fields shared by scheduling, editing and logging a meeting. */
export function MeetingFields({
  bookClubId,
  values,
  onChange,
  firstDate,
  bookDecided = false,
  disabled,
}: {
  bookClubId: string;
  values: MeetingValues;
  onChange: (values: MeetingValues) => void;
  /** Where a blank meeting date starts. */
  firstDate: string;
  /** The book is known, so there's nothing to nominate or vote on. */
  bookDecided?: boolean;
  disabled: boolean;
}) {
  const setField = (field: keyof MeetingValues) => (value: string) =>
    onChange({ ...values, [field]: value });

  return (
    <>
      <DateTimeField
        label="Meeting date & time"
        value={values.meetingDate}
        onChange={setField("meetingDate")}
        start={firstDate}
        disabled={disabled}
      />
      <ThemeField
        bookClubId={bookClubId}
        value={values.themeName}
        onChange={setField("themeName")}
        disabled={disabled}
      />
      <TextField
        label={bookDecided ? "Details" : "Details & nomination guidance"}
        hint="(optional)"
        placeholder={
          bookDecided
            ? "Anything to know about this meeting, like how much to read."
            : "What to include in nomination notes, or reading instructions."
        }
        value={values.details}
        onChangeText={setField("details")}
        editable={!disabled}
        multiline
      />
      {!bookDecided && (
        <>
          <DateTimeField
            label="Nomination deadline"
            hint="(optional)"
            description="After this, members can only vote."
            value={values.nominationDeadline}
            onChange={setField("nominationDeadline")}
            start={nominationStart(values.meetingDate)}
            clearable
            disabled={disabled}
          />
          <DateTimeField
            label="Voting deadline"
            hint="(optional)"
            description="Usually set to the meeting time."
            value={values.votingDeadline}
            onChange={setField("votingDeadline")}
            start={values.meetingDate || firstDate}
            clearable
            disabled={disabled}
          />
        </>
      )}
    </>
  );
}
