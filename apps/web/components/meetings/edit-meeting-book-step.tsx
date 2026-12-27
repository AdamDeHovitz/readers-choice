import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { BookSearch } from "@/components/books/book-search";
import type { FoundBook } from "@readers-choice/contract/schemas";
import { MeetingSummary } from "./meeting-summary";
import { NotifyClubSwitch } from "./notify-club-switch";

interface EditMeetingBookStepProps {
  meetingDate: string;
  themeName: string;
  selectedBook: FoundBook | null;
  onSelectBook: (book: FoundBook | null) => void;
  /** Whether to tell members; null when there's nothing to tell. */
  notifyClub: boolean | null;
  onNotifyClubChange: (notifyClub: boolean) => void;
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
  notifyClub,
  onNotifyClubChange,
  error,
  isSubmitting,
  onBack,
  onSave,
}: EditMeetingBookStepProps) {
  return (
    <div className="space-y-4">
      <MeetingSummary meetingDate={meetingDate} themeName={themeName} />

      <BookSearch selectedBook={selectedBook} onSelectBook={onSelectBook} />

      {notifyClub !== null && (
        <NotifyClubSwitch
          checked={notifyClub}
          onChange={onNotifyClubChange}
          disabled={isSubmitting}
        />
      )}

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
