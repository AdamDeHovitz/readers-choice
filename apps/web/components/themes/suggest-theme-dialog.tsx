"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { suggestTheme } from "@/app/actions/themes";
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
import { useAction } from "@/hooks/use-action";
import { ThemeFields } from "./theme-fields";

interface SuggestThemeDialogProps {
  bookClubId: string;
}

export function SuggestThemeDialog({ bookClubId }: SuggestThemeDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const {
    run: suggest,
    pending: isSubmitting,
    error,
    reset,
  } = useAction(suggestTheme, {
    onSuccess: () => {
      setOpen(false);
      resetDialog();
    },
  });

  function resetDialog() {
    setName("");
    setPitch("");
    reset();
  }

  function handleSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    void suggest({ bookClubId, name, pitch });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen);
        if (!newOpen) resetDialog();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden />
          Suggest a theme
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Suggest a theme</DialogTitle>
          <DialogDescription>A good pitch helps yours win.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <ThemeFields
            name={name}
            pitch={pitch}
            onName={setName}
            onPitch={setPitch}
          />

          {error && <Alert variant="destructive">{error}</Alert>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || isSubmitting}>
              {isSubmitting ? "Suggesting…" : "Suggest theme"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
