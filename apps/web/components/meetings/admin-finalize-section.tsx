"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Meeting, Nomination } from "@readers-choice/contract/meetings";
import { PickBookDialog } from "./pick-book-dialog";

/** Admin-only row of buttons for picking the meeting's book. */
export function AdminFinalizeSection({ meeting }: { meeting: Meeting }) {
  const [picking, setPicking] = useState<Nomination["book"] | null>(null);
  return (
    <div className="border-border mt-4 border-t pt-4">
      <p className="text-dark-600 mb-2 text-sm">
        Admin: Select winning book to finalize
      </p>
      <div className="flex flex-wrap gap-2">
        {meeting.nominations.map(({ id, book }) => (
          <Button
            key={id}
            size="sm"
            variant="outline"
            onClick={() => setPicking(book)}
          >
            {book.title}
          </Button>
        ))}
      </div>
      <PickBookDialog
        meeting={meeting}
        book={picking}
        onClose={() => setPicking(null)}
      />
    </div>
  );
}
