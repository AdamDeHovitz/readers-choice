"use client";

import { useState } from "react";
import { finalizeMeeting } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Meeting, Nomination } from "@readers-choice/contract/meetings";
import { isMeetingOver } from "@readers-choice/core/meeting-schedule";
import { NotifyClubSwitch } from "./notify-club-switch";

/** Confirm picking a meeting's book, which closes voting. */
export function PickBookDialog({
  meeting,
  book,
  onClose,
}: {
  meeting: Pick<Meeting, "id" | "meetingDate">;
  /** The book to confirm; null while closed. */
  book: Nomination["book"] | null;
  onClose: () => void;
}) {
  const [notifyClub, setNotifyClub] = useState(true);
  const pick = useAction(finalizeMeeting, { onSuccess: onClose });

  function close() {
    if (pick.pending) return;
    pick.reset();
    onClose();
  }

  return (
    <Dialog open={book !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Pick {book?.title}?</DialogTitle>
          <DialogDescription>
            This closes voting and shows the club its next book.
          </DialogDescription>
        </DialogHeader>
        {!isMeetingOver(meeting) && (
          <NotifyClubSwitch
            checked={notifyClub}
            onChange={setNotifyClub}
            disabled={pick.pending}
          />
        )}
        {pick.error && <Alert variant="destructive">{pick.error}</Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={pick.pending}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              book &&
              void pick.run({
                meetingId: meeting.id,
                selectedBookId: book.id,
                notifyClub,
              })
            }
            disabled={pick.pending}
          >
            {pick.pending ? "Picking…" : "Pick it"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
