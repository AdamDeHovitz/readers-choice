import { useState } from "react";
import { finalizeMeeting } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";

/** Pick a meeting's book, which closes voting. Asks first. */
export function useFinalizeMeeting(meetingId: string) {
  const { run, pending, error, reset } = useAction(finalizeMeeting);
  const [bookId, setBookId] = useState<string | null>(null);

  function finalize(selectedBookId: string) {
    reset();
    if (
      !confirm(
        "Are you sure you want to finalize this meeting? This will close voting."
      )
    ) {
      return;
    }
    setBookId(selectedBookId);
    void run({ meetingId, selectedBookId });
  }

  return { finalize, finalizingBookId: pending ? bookId : null, error, reset };
}
