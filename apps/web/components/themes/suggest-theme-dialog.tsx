"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { THEME_PITCH_MAX_LENGTH } from "@readers-choice/core/themes";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";

interface SuggestThemeDialogProps {
  bookClubId: string;
}

/** Show the pitch's character count once it gets this close to the limit. */
const COUNTER_THRESHOLD = 60;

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    suggest({ bookClubId, name, pitch });
  }

  const remaining = THEME_PITCH_MAX_LENGTH - pitch.length;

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
          <DialogDescription>
            Members upvote the themes they&apos;d like to read next. A good
            pitch helps yours win.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="theme-name">Theme</Label>
            <Input
              id="theme-name"
              type="text"
              placeholder="e.g. Unreliable narrators"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="theme-pitch">
                Your pitch{" "}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </Label>
              {remaining <= COUNTER_THRESHOLD && (
                <span
                  aria-live="polite"
                  className={cn(
                    "text-xs tabular-nums",
                    remaining <= 0 ? "text-destructive" : "text-dark-500"
                  )}
                >
                  {remaining} left
                </span>
              )}
            </div>
            <Textarea
              id="theme-pitch"
              placeholder="Why should the club read this? Name a book or two that would fit."
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              maxLength={THEME_PITCH_MAX_LENGTH}
              rows={3}
            />
          </div>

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
