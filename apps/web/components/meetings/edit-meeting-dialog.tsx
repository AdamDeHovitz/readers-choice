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
import {
  fromDateTimeInput,
  toDateTimeInput,
} from "@readers-choice/core/datetime-input";
import { useAction } from "@/hooks/use-action";
import type { FoundBook } from "@readers-choice/contract/schemas";
import {
  EditMeetingDetailsStep,
  type EditMeetingFormValues,
} from "./edit-meeting-details-step";
import { EditMeetingBookStep } from "./edit-meeting-book-step";

interface CurrentBook {
  id: string;
  title: string;
  author: string;
}

interface EditMeetingDialogProps {
  meetingId: string;
  bookClubId: string;
  currentDate: string;
  currentNominationDeadline?: string | null;
  currentVotingDeadline?: string | null;
  currentTheme: string | null;
  currentDetails?: string | null;
  currentBook: CurrentBook | null;
}

function toFoundBook(book: CurrentBook | null): FoundBook | null {
  return book
    ? {
        title: book.title,
        author: book.author,
        coverUrl: null,
        publishedYear: null,
        // Not a real work id: it only marks the book as unchanged.
        externalId: book.id,
        externalSource: "open_library" as const,
      }
    : null;
}

export function EditMeetingDialog({
  meetingId,
  bookClubId,
  currentDate,
  currentNominationDeadline,
  currentVotingDeadline,
  currentTheme,
  currentDetails,
  currentBook,
}: EditMeetingDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"details" | "book">("details");

  function getInitialValues(): EditMeetingFormValues {
    return {
      meetingDate: toDateTimeInput(currentDate),
      nominationDeadline: currentNominationDeadline
        ? toDateTimeInput(currentNominationDeadline)
        : "",
      votingDeadline: currentVotingDeadline
        ? toDateTimeInput(currentVotingDeadline)
        : "",
      themeName: currentTheme || "",
      details: currentDetails || "",
    };
  }

  const [values, setValues] = useState<EditMeetingFormValues>(getInitialValues);
  const [selectedBook, setSelectedBook] = useState<FoundBook | null>(() =>
    toFoundBook(currentBook)
  );
  const [changeBook, setChangeBook] = useState(false);
  const update = useAction(updateMeeting, {
    onSuccess: () => {
      setOpen(false);
      resetDialog();
    },
  });
  const { pending: isSubmitting, error } = update;

  const {
    meetingDate,
    nominationDeadline,
    votingDeadline,
    themeName,
    details,
  } = values;

  function handleValueChange(
    field: keyof EditMeetingFormValues,
    value: string
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  function resetDialog() {
    setStep("details");
    setValues(getInitialValues());
    setSelectedBook(toFoundBook(currentBook));
    setChangeBook(false);
    update.reset();
  }

  function handleSubmit() {
    if (!meetingDate) return;

    const newBook =
      changeBook && selectedBook && selectedBook.externalId !== currentBook?.id
        ? selectedBook
        : null;

    update.run({
      meetingId,
      meetingDate: fromDateTimeInput(meetingDate) ?? "",
      nominationDeadline: fromDateTimeInput(nominationDeadline),
      votingDeadline: fromDateTimeInput(votingDeadline),
      themeName,
      details,
      newBook,
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen);
        if (!newOpen) resetDialog();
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
          <DialogTitle>Edit Meeting</DialogTitle>
          <DialogDescription>
            Update the meeting date, theme, or selected book.
          </DialogDescription>
        </DialogHeader>

        {step === "details" && (
          <EditMeetingDetailsStep
            bookClubId={bookClubId}
            values={values}
            onValueChange={handleValueChange}
            currentBook={currentBook}
            changeBook={changeBook}
            onChangeBookToggle={setChangeBook}
            error={error}
            isSubmitting={isSubmitting}
            onCancel={() => setOpen(false)}
            onNext={() => setStep("book")}
            onSave={handleSubmit}
          />
        )}

        {step === "book" && (
          <EditMeetingBookStep
            meetingDate={meetingDate}
            themeName={themeName}
            selectedBook={selectedBook}
            onSelectBook={setSelectedBook}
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
