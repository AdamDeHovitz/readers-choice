"use client";

import { useState, type ReactNode } from "react";
import { inviteUrl as inviteUrlFor } from "@readers-choice/core/invite-code";
import { createInviteLink, deactivateInviteLink } from "@/app/actions/invites";
import { useAction } from "@/hooks/use-action";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CopyLinkField } from "@/components/ui/copy-link-field";
import { Alert } from "@/components/ui/alert";
import { UserPlusIcon } from "lucide-react";

interface InviteLinkDialogProps {
  bookClubId: string;
  bookClubName: string;
  /** What opens it, instead of an "Invite members" button. */
  trigger?: ReactNode;
}

export function InviteLinkDialog({
  bookClubId,
  bookClubName,
  trigger,
}: InviteLinkDialogProps) {
  const [open, setOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [turnedOff, setTurnedOff] = useState(false);
  const create = useAction(createInviteLink, {
    refresh: false,
    onSuccess: ({ code }) => {
      setInviteCode(code);
      setTurnedOff(false);
    },
  });
  const deactivate = useAction(deactivateInviteLink, {
    refresh: false,
    onSuccess: () => {
      setInviteCode(null);
      setTurnedOff(true);
    },
  });
  const isLoading = create.pending || deactivate.pending;
  const linkIsOff = turnedOff && !create.pending;
  const error = create.error ?? deactivate.error;

  const inviteUrl =
    typeof window !== "undefined" && inviteCode
      ? inviteUrlFor(window.location.origin, inviteCode)
      : "";

  function handleCreateLink() {
    deactivate.reset();
    void create.run({ bookClubId });
  }

  function handleDeactivate() {
    if (!inviteCode) return;
    if (
      !confirm(
        "Turn off this link? It stops working for everyone you've sent it to."
      )
    ) {
      return;
    }
    create.reset();
    void deactivate.run({ bookClubId, code: inviteCode });
  }

  function resetDialog() {
    setInviteCode(null);
    setTurnedOff(false);
    create.reset();
    deactivate.reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen);
        // Opening loads the club's existing link (or creates one).
        if (newOpen) handleCreateLink();
        else resetDialog();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <UserPlusIcon aria-hidden />
            Invite members
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Invite people to {bookClubName}</DialogTitle>
          <DialogDescription aria-live="polite">
            {linkIsOff
              ? "The link is off, and no longer works for anyone you sent it to."
              : "Anyone with this link joins right away, without waiting for approval. It doesn't expire."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading && !inviteCode && (
            <div className="py-8 text-center">
              <p className="text-dark-600 text-sm">Getting the link…</p>
            </div>
          )}
          {inviteCode && (
            <>
              <CopyLinkField
                id="invite-link"
                label="Invite link"
                url={inviteUrl}
              />

              <DialogFooter className="sm:justify-between">
                <Button
                  variant="destructiveOutline"
                  onClick={handleDeactivate}
                  disabled={isLoading}
                >
                  {deactivate.pending ? "Turning off…" : "Turn off this link"}
                </Button>
                <Button onClick={() => setOpen(false)}>Done</Button>
              </DialogFooter>
            </>
          )}
          {linkIsOff && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Done
              </Button>
              <Button onClick={handleCreateLink}>Make a new link</Button>
            </DialogFooter>
          )}

          {error && <Alert variant="destructive">{error}</Alert>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
