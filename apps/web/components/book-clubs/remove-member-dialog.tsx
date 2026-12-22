"use client";

import { useId, useState } from "react";
import { removeMember } from "@/app/actions/book-clubs";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface RemoveMemberDialogProps {
  bookClubId: string;
  member: { id: string; name: string };
  /** Whether the club has an invite link the member could rejoin with. */
  inviteActive: boolean;
}

/**
 * Confirm removing someone. A club's invite link never expires, so this also
 * offers to turn it off, on by default: otherwise removal may not stick.
 */
export function RemoveMemberDialog({
  bookClubId,
  member,
  inviteActive,
}: RemoveMemberDialogProps) {
  const [open, setOpen] = useState(false);
  const [resetInvites, setResetInvites] = useState(true);
  const switchId = useId();
  const remove = useAction(removeMember, { onSuccess: () => setOpen(false) });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (remove.pending) return;
        setOpen(nextOpen);
        setResetInvites(true);
        remove.reset();
      }}
    >
      <DialogTrigger asChild>
        <button className="h-9 rounded-lg px-2 text-sm font-bold text-red-700 hover:bg-red-50">
          Remove
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Remove {member.name}?</DialogTitle>
          <DialogDescription>
            They&apos;ll lose access to the club&apos;s meetings and votes.
          </DialogDescription>
        </DialogHeader>

        {inviteActive && (
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor={switchId}>Turn off the invite link</Label>
              <p className="text-muted-foreground text-sm">
                Anyone who has it, including {member.name}, can use it to join.
                You can make a new one any time.
              </p>
            </div>
            <Switch
              id={switchId}
              checked={resetInvites}
              onCheckedChange={setResetInvites}
              disabled={remove.pending}
            />
          </div>
        )}

        {remove.error && <Alert variant="destructive">{remove.error}</Alert>}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={remove.pending}
          >
            Cancel
          </Button>
          <Button
            onClick={() =>
              remove.run({
                bookClubId,
                userId: member.id,
                resetInvites: inviteActive && resetInvites,
              })
            }
            disabled={remove.pending}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {remove.pending ? "Removing…" : "Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
