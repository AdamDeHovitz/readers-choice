import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { DateTimeField } from "@/components/ui/date-time-field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ThemeCombobox } from "@/components/themes/theme-combobox";
import { END_OF_DAY } from "@readers-choice/core/datetime-input";
import { votesTooLate } from "@readers-choice/core/meeting-defaults";
import {
  NOMINATION_DEADLINE_REQUIRED,
  VOTING_CLOSES_TOO_LATE,
} from "@readers-choice/core/meeting-schedule";

/** Dates are date-time input values, in the reader's time zone. */
export interface MeetingFormValues {
  meetingDate: string;
  nominationDeadline: string;
  votingDeadline: string;
  themeName: string;
  details: string;
}

interface MeetingFieldsProps {
  bookClubId: string;
  /** Tells apart the fields of two forms on one page. */
  idPrefix: string;
  values: MeetingFormValues;
  onValueChange: (field: keyof MeetingFormValues, value: string) => void;
  /** The time a newly picked meeting date starts with. */
  defaultTime: string;
  /** The book is decided, so there's nothing to nominate or vote on. */
  bookDecided?: boolean;
  /** There's a voting deadline, and voting opens when nominations close. */
  needsNominationDeadline: boolean;
  disabled: boolean;
}

/** An upcoming meeting's fields, the same when scheduling and editing it. */
export function MeetingFields({
  bookClubId,
  idPrefix,
  values,
  onValueChange,
  defaultTime,
  bookDecided = false,
  needsNominationDeadline,
  disabled,
}: MeetingFieldsProps) {
  const field = (name: keyof MeetingFormValues) => ({
    id: `${idPrefix}-${name}`,
    value: values[name],
    onChange: (value: string) => onValueChange(name, value),
    disabled,
  });
  const details = field("details");

  return (
    <>
      <Field id={field("meetingDate").id} label="Meeting date & time">
        <DateTimeField {...field("meetingDate")} defaultTime={defaultTime} />
      </Field>
      <Field id={field("themeName").id} label="Theme (optional)">
        <ThemeCombobox bookClubId={bookClubId} {...field("themeName")} />
      </Field>
      <Field
        id={details.id}
        label={
          bookDecided
            ? "Details (optional)"
            : "Details & nomination guidance (optional)"
        }
        hint={
          bookDecided
            ? "Shown at the top of the meeting page, e.g. how much to read."
            : "Shown at the top of the meeting page. Use it to tell members what to include in their nomination notes, or for reading instructions."
        }
      >
        <Textarea
          {...details}
          onChange={(e) => details.onChange(e.target.value)}
          placeholder={
            bookDecided
              ? "e.g. Read the second half."
              : "e.g. When you nominate, add a note saying what your personal obsession is and how the book connects to it."
          }
          rows={3}
        />
      </Field>
      {!bookDecided && (
        <>
          <Field
            id={field("nominationDeadline").id}
            label={
              needsNominationDeadline
                ? "Nomination deadline"
                : "Nomination deadline (optional)"
            }
            hint="When should nominations close? After this, members can only vote."
          >
            <DateTimeField
              {...field("nominationDeadline")}
              defaultTime={END_OF_DAY}
              clearable
            />
          </Field>
          {needsNominationDeadline && !values.nominationDeadline && (
            <Alert variant="destructive">{NOMINATION_DEADLINE_REQUIRED}</Alert>
          )}
          <Field
            id={field("votingDeadline").id}
            label="Voting deadline (optional)"
            hint="When should voting close? Leave time to read the book."
          >
            <DateTimeField
              {...field("votingDeadline")}
              defaultTime={END_OF_DAY}
              clearable
            />
          </Field>
          {needsNominationDeadline && votesTooLate(values) && (
            <Alert variant="destructive">{VOTING_CLOSES_TOO_LATE}</Alert>
          )}
        </>
      )}
    </>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-subtle-foreground text-xs">{hint}</p>}
    </div>
  );
}
