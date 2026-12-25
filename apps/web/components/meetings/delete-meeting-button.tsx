"use client";

import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { deleteMeeting } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";

interface DeleteMeetingButtonProps {
  meetingId: string;
  bookClubId: string;
  /** Named in the confirmation; "this meeting" when omitted. */
  meetingName?: string;
}

export function DeleteMeetingButton({
  meetingId,
  bookClubId,
  meetingName,
}: DeleteMeetingButtonProps) {
  const router = useRouter();
  const {
    run: remove,
    pending: isDeleting,
    error,
  } = useAction(deleteMeeting, {
    refresh: false,
    onSuccess: () => router.push(`/book-clubs/${bookClubId}`),
  });

  function handleDelete() {
    if (
      !confirm(
        `Are you sure you want to delete ${meetingName ? `"${meetingName}"` : "this meeting"}? This action cannot be undone.`
      )
    ) {
      return;
    }

    void remove({ meetingId });
  }

  return (
    <div>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={handleDelete}
        disabled={isDeleting}
        className="!text-red-600 hover:!bg-red-50 hover:!text-red-700"
        title="Delete meeting"
        aria-label="Delete meeting"
      >
        <Trash2Icon className="h-4 w-4" />
      </Button>
      {error && (
        <Alert variant="destructive" className="mt-2">
          {error}
        </Alert>
      )}
    </div>
  );
}
