import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { BookSearch } from "@/components/books/book-search";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { MeetingSummary } from "./meeting-summary";

interface EditMeetingBookStepProps {
  meetingDate: string;
  themeName: string;
  selectedBook: FoundBook | null;
  onSelectBook: (book: FoundBook | null) => void;
  /** The "Notify the club" switch, when there's something to tell. */
  notifySwitch: ReactNode;
  error: string | null;
  isSubmitting: boolean;
  onBack: () => void;
  onSave: () => void;
}

/** Second step of the edit-meeting dialog: pick its book. */
export function EditMeetingBookStep({
  meetingDate,
  themeName,
  selectedBook,
  onSelectBook,
  notifySwitch,
  error,
  isSubmitting,
  onBack,
  onSave,
}: EditMeetingBookStepProps) {
  return (
    <div className="space-y-4">
      <MeetingSummary meetingDate={meetingDate} themeName={themeName} />

      <BookSearch selectedBook={selectedBook} onSelectBook={onSelectBook} />

      {notifySwitch}

      {error && <Alert variant="destructive">{error}</Alert>}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={isSubmitting}
        >
          Back
        </Button>
        <Button onClick={onSave} disabled={!selectedBook || isSubmitting}>
          {isSubmitting ? "Saving..." : "Save Changes"}
        </Button>
      </DialogFooter>
    </div>
  );
}
