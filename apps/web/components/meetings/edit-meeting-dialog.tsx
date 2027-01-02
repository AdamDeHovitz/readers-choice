"use client";

import { useState } from "react";
import { updateMeeting } from "@/app/actions/meetings";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fromDateTimeInput } from "@readers-choice/core/datetime-input";
import {
  toScheduleInput,
  withMovedDate,
} from "@readers-choice/core/meeting-defaults";
import {
  isMeetingMoved,
  isMeetingOver,
} from "@readers-choice/core/meeting-schedule";
import { useAction } from "@/hooks/use-action";
import type { FoundBook } from "@readers-choice/contract/schemas";
import type { Meeting } from "@readers-choice/contract/meetings";
import { EditMeetingDetailsStep } from "./edit-meeting-details-step";
import type { MeetingFormValues } from "./meeting-fields";
import { EditMeetingBookStep } from "./edit-meeting-book-step";
import { NotifyClubSwitch } from "./notify-club-switch";

/** The meeting's book as a picker shows it, before another is chosen. */
function toFoundBook(book: Meeting["selectedBook"]): FoundBook | null {
  return (
    book && {
      title: book.title,
      author: book.author,
      coverUrl: null,
      publishedYear: null,
      // Not a real work id: it only marks the book as unchanged.
      externalId: book.id,
      externalSource: "open_library",
    }
  );
}

function toFormValues(meeting: Meeting): MeetingFormValues {
  return {
    ...toScheduleInput(meeting),
    themeName: meeting.theme?.name ?? "",
    details: meeting.details ?? "",
  };
}

export function EditMeetingDialog({ meeting }: { meeting: Meeting }) {
  const currentBook = meeting.selectedBook;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"details" | "book">("details");
  const [values, setValues] = useState(() => toFormValues(meeting));
  const [openedAt, setOpenedAt] = useState(() => new Date());
  const [selectedBook, setSelectedBook] = useState<FoundBook | null>(() =>
    toFoundBook(currentBook)
  );
  const [changeBook, setChangeBook] = useState(false);
  const [notifyClub, setNotifyClub] = useState(true);
  const update = useAction(updateMeeting, {
    onSuccess: () => setOpen(false),
  });
  const { pending: isSubmitting, error } = update;

  function resetDialog() {
    setStep("details");
    setValues(toFormValues(meeting));
    setOpenedAt(new Date());
    setSelectedBook(toFoundBook(currentBook));
    setChangeBook(false);
    setNotifyClub(true);
    update.reset();
  }

  function handleSubmit() {
    if (!values.meetingDate) return;

    const newBook =
      changeBook && selectedBook && selectedBook.externalId !== currentBook?.id
        ? selectedBook
        : null;

    void update.run({
      meetingId: meeting.id,
      meetingDate: fromDateTimeInput(values.meetingDate) ?? "",
      nominationDeadline: fromDateTimeInput(values.nominationDeadline),
      votingDeadline: fromDateTimeInput(values.votingDeadline),
      themeName: values.themeName,
      details: values.details,
      newBook,
      notifyClub,
    });
  }

  const newDate = fromDateTimeInput(values.meetingDate) ?? meeting.meetingDate;
  // Changing a book that was already picked tells nobody.
  const setsBook =
    changeBook && !currentBook && !isMeetingOver({ meetingDate: newDate });
  const moves =
    meeting.notifiesMoves && isMeetingMoved(meeting.meetingDate, newDate);
  const notifySwitch = (setsBook || moves) && (
    <NotifyClubSwitch
      checked={notifyClub}
      onChange={setNotifyClub}
      disabled={isSubmitting}
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        // On open, so it starts from the meeting as last saved.
        if (newOpen) resetDialog();
        setOpen(newOpen);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <PencilIcon aria-hidden />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Edit meeting</DialogTitle>
          <DialogDescription>
            Update the meeting date, theme, or selected book.
          </DialogDescription>
        </DialogHeader>

        {step === "details" && (
          <EditMeetingDetailsStep
            bookClubId={meeting.club.id}
            values={values}
            onValueChange={(field, value) =>
              setValues((prev) =>
                field === "meetingDate"
                  ? withMovedDate(prev, value, meeting, openedAt)
                  : { ...prev, [field]: value }
              )
            }
            currentBook={currentBook}
            isFinalized={meeting.isFinalized}
            changeBook={changeBook}
            onChangeBookToggle={setChangeBook}
            notifySwitch={notifySwitch}
            error={error}
            isSubmitting={isSubmitting}
            onCancel={() => setOpen(false)}
            onNext={() => setStep("book")}
            onSave={handleSubmit}
          />
        )}

        {step === "book" && (
          <EditMeetingBookStep
            meetingDate={values.meetingDate}
            themeName={values.themeName}
            selectedBook={selectedBook}
            onSelectBook={setSelectedBook}
            notifySwitch={notifySwitch}
            error={error}
            isSubmitting={isSubmitting}
            onBack={() => setStep("details")}
            onSave={handleSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
