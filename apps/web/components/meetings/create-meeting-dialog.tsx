"use client";

import { useState } from "react";
import { createMeeting } from "@/app/actions/meetings";
import { fromDateTimeInput } from "@readers-choice/core/datetime-input";
import {
  DEFAULT_MEETING_TIME,
  suggestMeetingSchedule,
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
import { MeetingFields, type MeetingFormValues } from "./meeting-fields";

interface CreateMeetingDialogProps {
  bookClubId: string;
  /** The club's meetings, newest first, to suggest the next one from. */
  pastMeetings: PastMeetingSchedule[];
}

export function CreateMeetingDialog({
  bookClubId,
  pastMeetings,
}: CreateMeetingDialogProps) {
  const [open, setOpen] = useState(false);
  // Suggested on open, in the browser, so dates are in the user's time zone.
  const [values, setValues] = useState<MeetingFormValues | null>(null);
  const [defaultTime, setDefaultTime] = useState(DEFAULT_MEETING_TIME);
  const {
    run: create,
    pending: isSubmitting,
    error,
  } = useAction(createMeeting, {
    onSuccess: () => {
      setOpen(false);
      setValues((now) => now && { ...now, themeName: "", details: "" });
    },
  });

  function handleOpenChange(newOpen: boolean) {
    if (newOpen) {
      const { meetingTime, ...dates } = suggestMeetingSchedule(pastMeetings);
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
      nominationDeadline: fromDateTimeInput(values.nominationDeadline),
      votingDeadline: fromDateTimeInput(values.votingDeadline),
      themeName: values.themeName,
      details: values.details,
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden />
          Schedule meeting
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Schedule New Meeting</DialogTitle>
          <DialogDescription>
            Create a new meeting for your book club. You can add book options
            and voting after creating the meeting.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {values && (
            <MeetingFields
              bookClubId={bookClubId}
              idPrefix="new"
              values={values}
              onValueChange={(field, value) =>
                setValues({ ...values, [field]: value })
              }
              defaultTime={defaultTime}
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
              disabled={isSubmitting || !values?.meetingDate}
            >
              {isSubmitting ? "Creating..." : "Create Meeting"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
