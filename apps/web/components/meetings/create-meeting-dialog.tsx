"use client";

import { useState, type ReactNode } from "react";
import { createMeeting } from "@/app/actions/meetings";
import { fromDateTimeInput } from "@readers-choice/core/datetime-input";
import {
  DEFAULT_MEETING_TIME,
  suggestMeetingSchedule,
  withMeetingDate,
  type PastMeetingSchedule,
} from "@readers-choice/core/meeting-defaults";
import { useAction } from "@/hooks/use-action";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { BookSearch } from "@/components/books/book-search";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { MeetingFields, type MeetingFormValues } from "./meeting-fields";

interface CreateMeetingDialogProps {
  bookClubId: string;
  /** The club's meetings, newest first, to suggest the next one from. */
  pastMeetings: PastMeetingSchedule[];
  /** What opens it, instead of a "Schedule meeting" button. */
  trigger?: ReactNode;
}

export function CreateMeetingDialog({
  bookClubId,
  pastMeetings,
  trigger,
}: CreateMeetingDialogProps) {
  const [open, setOpen] = useState(false);
  // Suggested on open, in the browser, so dates are in the user's time zone.
  const [values, setValues] = useState<MeetingFormValues | null>(null);
  const [openedAt, setOpenedAt] = useState(() => new Date());
  const [bookDecided, setBookDecided] = useState(false);
  const [book, setBook] = useState<FoundBook | null>(null);
  const [defaultTime, setDefaultTime] = useState(DEFAULT_MEETING_TIME);
  const {
    run: create,
    pending: isSubmitting,
    error,
  } = useAction(createMeeting, {
    onSuccess: () => {
      setOpen(false);
      setValues((now) => now && { ...now, themeName: "", details: "" });
      setBookDecided(false);
      setBook(null);
    },
  });

  function handleOpenChange(newOpen: boolean) {
    if (newOpen) {
      const now = new Date();
      const { meetingTime, ...dates } = suggestMeetingSchedule(
        pastMeetings,
        now
      );
      setOpenedAt(now);
      // What was typed before closing without saving is still there.
      setValues((now) => ({
        ...dates,
        themeName: now?.themeName ?? "",
        details: now?.details ?? "",
      }));
      setDefaultTime(meetingTime);
    }
    setOpen(newOpen);
  }

  function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    if (!values) return;
    void create({
      bookClubId,
      meetingDate: fromDateTimeInput(values.meetingDate) ?? "",
      nominationDeadline: bookDecided
        ? null
        : fromDateTimeInput(values.nominationDeadline),
      votingDeadline: bookDecided
        ? null
        : fromDateTimeInput(values.votingDeadline),
      themeName: values.themeName,
      details: values.details,
      book: bookDecided ? book : null,
    });
  }

  const needsNominationDeadline = !bookDecided && !!values?.votingDeadline;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <PlusIcon aria-hidden />
            Schedule meeting
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Schedule New Meeting</DialogTitle>
          <DialogDescription>
            Members nominate and vote on the book, unless you&apos;ve already
            decided.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="bookDecided"
              checked={bookDecided}
              onChange={(e) => setBookDecided(e.target.checked)}
              disabled={isSubmitting}
              className="rounded"
            />
            <Label htmlFor="bookDecided" className="cursor-pointer">
              The book is already decided
            </Label>
          </div>
          {bookDecided && (
            <BookSearch selectedBook={book} onSelectBook={setBook} />
          )}

          {values && (
            <MeetingFields
              bookClubId={bookClubId}
              idPrefix="new"
              values={values}
              onValueChange={(field, value) =>
                setValues(
                  field === "meetingDate"
                    ? withMeetingDate(values, value, pastMeetings, openedAt)
                    : { ...values, [field]: value }
                )
              }
              defaultTime={defaultTime}
              bookDecided={bookDecided}
              needsNominationDeadline={needsNominationDeadline}
              disabled={isSubmitting}
            />
          )}

          {error && <Alert variant="destructive">{error}</Alert>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                !values?.meetingDate ||
                (needsNominationDeadline && !values.nominationDeadline) ||
                (bookDecided && !book)
              }
            >
              {isSubmitting ? "Creating..." : "Create Meeting"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
