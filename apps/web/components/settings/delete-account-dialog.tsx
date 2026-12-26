"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Trash2Icon } from "lucide-react";
import { deleteAccount } from "@/app/actions/account";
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

/** Deletes the signed-in person's account, then signs this browser out. */
export function DeleteAccountDialog() {
  const [open, setOpen] = useState(false);
  // Once deleted, all that's left is to sign out, which can fail by itself.
  const [deleted, setDeleted] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const { run, pending, error, reset } = useAction(deleteAccount, {
    refresh: false,
    onSuccess: () => {
      setDeleted(true);
      void finish();
    },
  });
  const busy = pending || deleted;

  async function finish() {
    setSignOutFailed(false);
    try {
      await signOut({ redirectTo: "/" });
    } catch (cause) {
      console.error(cause);
      setSignOutFailed(true);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (busy) return;
        setOpen(nextOpen);
        reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="border-red-300 text-red-700 hover:border-red-400 hover:bg-red-50 hover:text-red-800"
        >
          <Trash2Icon aria-hidden />
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-red-700">
            Delete your account?
          </DialogTitle>
          <DialogDescription>This can&apos;t be undone.</DialogDescription>
        </DialogHeader>

        <ul className="text-dark-600 ml-5 list-disc space-y-1 text-sm">
          <li>
            Your profile, votes, rankings and nomination notes are deleted.
          </li>
          <li>
            Books and themes you added stay in your clubs, without your name.
          </li>
          <li>
            If you&apos;re a club&apos;s only admin, the member who joined first
            takes over. A club with no other members is deleted.
          </li>
        </ul>

        {error && <Alert variant="destructive">{error}</Alert>}
        {signOutFailed && (
          <Alert variant="destructive">
            Your account is deleted, but we couldn&apos;t sign you out. Check
            your connection and try again.
          </Alert>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void (signOutFailed ? finish() : run({}))}
            disabled={busy && !signOutFailed}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {signOutFailed
              ? "Sign out"
              : busy
                ? "Deleting…"
                : "Delete my account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
