"use client";

import { useState } from "react";
import { PencilIcon } from "lucide-react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import {
  answersLostByRenaming,
  renamingWarning,
} from "@readers-choice/core/themes";
import { editTheme } from "@/app/actions/themes";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { ThemeFields } from "./theme-fields";

/** Lets a member reword a theme they suggested (`canEdit`). */
export function EditThemeDialog({ theme }: { theme: ClubTheme }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const save = useAction(editTheme, { onSuccess: () => setOpen(false) });
  const lost = answersLostByRenaming(theme, name);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (save.pending) return;
        setOpen(nextOpen);
        if (!nextOpen) return;
        setName(theme.name);
        setPitch(theme.pitch ?? "");
        save.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground -mr-2 ml-auto"
          aria-label={`Edit ${theme.name}`}
          title="Edit theme"
        >
          <PencilIcon className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Edit theme</DialogTitle>
        </DialogHeader>

        <form
          onSubmit={(e: React.SubmitEvent) => {
            e.preventDefault();
            if (!name.trim()) return;
            void save.run({ themeId: theme.id, name, pitch });
          }}
          className="space-y-5"
        >
          <ThemeFields
            name={name}
            pitch={pitch}
            onName={setName}
            onPitch={setPitch}
          />
          <p aria-live="polite" className="text-dark-700 text-sm empty:hidden">
            {lost > 0 && renamingWarning(lost)}
          </p>

          {save.error && <Alert variant="destructive">{save.error}</Alert>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={save.pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || save.pending}>
              {save.pending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
