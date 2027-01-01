import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DEFAULT_MEETING_TIME } from "@readers-choice/core/meeting-defaults";
import { MeetingFields, type MeetingFormValues } from "./meeting-fields";

interface EditMeetingDetailsStepProps {
  bookClubId: string;
  values: MeetingFormValues;
  onValueChange: (field: keyof MeetingFormValues, value: string) => void;
  currentBook: { title: string; author: string } | null;
  isFinalized: boolean;
  changeBook: boolean;
  onChangeBookToggle: (changeBook: boolean) => void;
  /** The "Notify the club" switch, when there's something to tell. */
  notifySwitch: ReactNode;
  error: string | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onNext: () => void;
  onSave: () => void;
}

/** First step of the edit-meeting dialog: date, theme, details and deadlines. */
export function EditMeetingDetailsStep({
  bookClubId,
  values,
  onValueChange,
  currentBook,
  isFinalized,
  changeBook,
  onChangeBookToggle,
  notifySwitch,
  error,
  isSubmitting,
  onCancel,
  onNext,
  onSave,
}: EditMeetingDetailsStepProps) {
  const needsNominationDeadline =
    !isFinalized && !changeBook && !!values.votingDeadline;

  return (
    <div className="space-y-4">
      <MeetingFields
        bookClubId={bookClubId}
        idPrefix="edit"
        values={values}
        onValueChange={onValueChange}
        defaultTime={DEFAULT_MEETING_TIME}
        needsNominationDeadline={needsNominationDeadline}
        disabled={isSubmitting}
      />

      <div className="space-y-2">
        {currentBook && (
          <>
            <Label>Current Book</Label>
            <div className="bg-cream-100 border-border rounded-lg border p-3">
              <p className="font-inria text-dark-900 text-sm font-medium">
                {currentBook.title}
              </p>
              <p className="text-dark-600 text-sm">by {currentBook.author}</p>
            </div>
          </>
        )}
        <div className="mt-2 flex items-center gap-2">
          <input
            type="checkbox"
            id="changeBook"
            checked={changeBook}
            onChange={(e) => onChangeBookToggle(e.target.checked)}
            className="rounded"
          />
          <Label htmlFor="changeBook" className="cursor-pointer">
            {currentBook ? "Change book" : "Set the book now"}
          </Label>
        </div>
        {!currentBook && changeBook && (
          <p className="text-subtle-foreground text-xs">
            This closes nominations and voting.
          </p>
        )}
      </div>

      {/* With a book to choose, it's on that step, beside Save. */}
      {!changeBook && notifySwitch}

      {error && <Alert variant="destructive">{error}</Alert>}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        {changeBook ? (
          <Button onClick={onNext} disabled={!values.meetingDate}>
            Next: Select Book
          </Button>
        ) : (
          <Button
            onClick={onSave}
            disabled={
              isSubmitting ||
              !values.meetingDate ||
              (needsNominationDeadline && !values.nominationDeadline)
            }
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}
