"use client";

import { useState } from "react";
import { PencilIcon } from "lucide-react";
import type { YearReviewAward } from "@readers-choice/contract/year-review";
import { updateYearReviewAward } from "@/app/actions/year-review";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";

/** An admin's controls for one award: show or hide it, edit title and note. */
export function AwardControls({
  award,
  bookClubId,
  year,
  inverse = false,
}: {
  award: YearReviewAward;
  bookClubId: string;
  year: number;
  /** On a rust surface: cream text and hover. */
  inverse?: boolean;
}) {
  const customTitle = award.title === award.defaultTitle ? null : award.title;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(customTitle ?? "");
  const [note, setNote] = useState(award.note ?? "");
  const toggle = useAction(updateYearReviewAward);
  const save = useAction(updateYearReviewAward, {
    onSuccess: () => setOpen(false),
  });

  return (
    <div className="flex shrink-0 flex-col items-end gap-2">
      <div className="flex items-center gap-1">
        <Label
          className={cn(
            "flex h-11 items-center gap-2 px-2 text-sm",
            inverse && "text-cream-50"
          )}
        >
          <Switch
            checked={!award.hidden}
            className={cn(
              inverse &&
                "data-[state=checked]:bg-rust-800 data-[state=unchecked]:bg-rust-300"
            )}
            disabled={toggle.pending}
            aria-label={`Show ${award.title} to members`}
            onCheckedChange={(shown) =>
              toggle.run({
                bookClubId,
                year,
                awardKey: award.key,
                hidden: !shown,
              })
            }
          />
          <span aria-hidden>Show</span>
        </Label>
        <Dialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (next) {
              setTitle(customTitle ?? "");
              setNote(award.note ?? "");
              save.reset();
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              className={cn(
                inverse && "text-cream-50 hover:bg-rust-700 hover:text-cream-50"
              )}
              size="icon"
              aria-label={`Edit ${award.title}`}
            >
              <PencilIcon aria-hidden />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Edit award</DialogTitle>
              <DialogDescription>
                Rename it or add a note. Leave a field empty to use the default.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void save.run({
                  bookClubId,
                  year,
                  awardKey: award.key,
                  title,
                  note,
                });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor={`${award.key}-title`}>Title</Label>
                <Input
                  id={`${award.key}-title`}
                  value={title}
                  maxLength={60}
                  placeholder={award.defaultTitle}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${award.key}-note`}>Note</Label>
                <Textarea
                  id={`${award.key}-note`}
                  value={note}
                  maxLength={280}
                  placeholder="e.g. Congratulations, and sorry about July."
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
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
                <Button type="submit" disabled={save.pending}>
                  {save.pending ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      {toggle.error && (
        <Alert variant="destructive" className="max-w-56">
          {toggle.error}
        </Alert>
      )}
    </div>
  );
}
