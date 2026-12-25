"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Nomination } from "@readers-choice/contract/meetings";
import { useFinalizeMeeting } from "./use-finalize-meeting";

interface AdminFinalizeSectionProps {
  meetingId: string;
  bookOptions: Nomination[];
}

/** Admin-only row of buttons for picking the winning book and finalizing the meeting. */
export function AdminFinalizeSection({
  meetingId,
  bookOptions,
}: AdminFinalizeSectionProps) {
  const { finalize, finalizingBookId, error } = useFinalizeMeeting(meetingId);
  return (
    <div className="border-border mt-4 border-t pt-4">
      <p className="text-dark-600 mb-2 text-sm">
        Admin: Select winning book to finalize
      </p>
      {error && (
        <Alert variant="destructive" className="mb-3">
          {error}
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        {bookOptions.map(({ id, book }) => (
          <Button
            key={id}
            size="sm"
            variant="outline"
            onClick={() => finalize(book.id)}
            disabled={finalizingBookId === book.id}
          >
            {finalizingBookId === book.id ? "Finalizing…" : book.title}
          </Button>
        ))}
      </div>
    </div>
  );
}
