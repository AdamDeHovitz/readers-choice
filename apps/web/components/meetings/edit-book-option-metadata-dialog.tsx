"use client";

import { useState } from "react";
import { updateBookOption } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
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
import { PencilIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";

interface EditBookOptionMetadataDialogProps {
  bookOptionId: string;
  bookTitle: string;
  currentDescription: string | null;
  currentPageCount: number | null;
}

export function EditBookOptionMetadataDialog({
  bookOptionId,
  bookTitle,
  currentDescription,
  currentPageCount,
}: EditBookOptionMetadataDialogProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState(currentDescription || "");
  const [pageCount, setPageCount] = useState(
    currentPageCount ? String(currentPageCount) : ""
  );
  const {
    run: save,
    pending: isSaving,
    error,
    reset,
  } = useAction(updateBookOption, {
    onSuccess: () => setOpen(false),
  });

  function handleSave() {
    // The server validates the page count (positive whole number).
    void save({
      bookOptionId,
      description,
      pageCount: pageCount.trim() ? Number(pageCount) : null,
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSaving) return;
        setOpen(nextOpen);
        if (!nextOpen) return;
        setDescription(currentDescription ?? "");
        setPageCount(currentPageCount ? String(currentPageCount) : "");
        reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${bookTitle}`}
          title="Edit book details"
        >
          <PencilIcon aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit book details</DialogTitle>
          <DialogDescription>
            Update the nomination details for {bookTitle}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor={`page-count-${bookOptionId}`}>Page count</Label>
            <Input
              id={`page-count-${bookOptionId}`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={pageCount}
              onChange={(event) => setPageCount(event.target.value)}
              placeholder="Number of pages"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`description-${bookOptionId}`}>Description</Label>
            <Textarea
              id={`description-${bookOptionId}`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add a short description for this nomination."
              rows={8}
              className="resize-none"
            />
          </div>
        </div>

        {error && <Alert variant="destructive">{error}</Alert>}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
