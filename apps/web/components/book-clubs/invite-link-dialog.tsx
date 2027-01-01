"use client";

import { useState, type ReactNode } from "react";
import { inviteUrl as inviteUrlFor } from "@readers-choice/core/invite-code";
import { createInviteLink, deactivateInviteLink } from "@/app/actions/invites";
import { useAction } from "@/hooks/use-action";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CopyLinkField } from "@/components/ui/copy-link-field";
import { Alert } from "@/components/ui/alert";
import { UserPlusIcon, XIcon } from "lucide-react";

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
  const create = useAction(createInviteLink, {
    refresh: false,
    onSuccess: ({ code }) => setInviteCode(code),
  });
  const deactivate = useAction(deactivateInviteLink, {
    refresh: false,
    onSuccess: () => setInviteCode(null),
  });
  const isLoading = create.pending || deactivate.pending;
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
    create.reset();
    void deactivate.run({ bookClubId, code: inviteCode });
  }

  function resetDialog() {
    setInviteCode(null);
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
          <DialogTitle>Invite Members to {bookClubName}</DialogTitle>
          <DialogDescription>
            Share this link with people you want to invite. Anyone with the link
            joins right away, without waiting for approval.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading && !inviteCode && (
            <div className="py-8 text-center">
              <p className="text-dark-600 text-sm">Generating invite link...</p>
            </div>
          )}
          {inviteCode && (
            <>
              <CopyLinkField
                id="invite-link"
                label="Invite Link"
                url={inviteUrl}
              />

              <div className="bg-sage-50 border-sage-600 rounded-lg border p-3">
                <p className="text-dark-900 text-sm">
                  This link never expires and can be used multiple times. You
                  can deactivate it at any time.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  onClick={handleDeactivate}
                  disabled={isLoading}
                  className="border-red-300 text-red-700 hover:bg-red-50"
                >
                  <XIcon className="mr-2 h-4 w-4" />
                  Deactivate Link
                </Button>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            </>
          )}

          {error && <Alert variant="destructive">{error}</Alert>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
