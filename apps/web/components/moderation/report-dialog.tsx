"use client";

import { useId, useState } from "react";
import { FlagIcon } from "lucide-react";
import type { ReportTarget } from "@readers-choice/contract/moderation";
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  REPORT_THANKS,
  type ReportReason,
} from "@readers-choice/core/moderation";
import { report } from "@/app/actions/moderation";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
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
import { Textarea } from "@/components/ui/textarea";

/** A quiet button that reports `target`, once a reason is picked. */
export function ReportDialog({
  target,
  what,
  label = "Report",
  className,
}: {
  target: ReportTarget;
  /** What's reported, for the title: "this theme", a person's name. */
  what: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const send = useAction(report, {
    refresh: false,
    onSuccess: () => setSent(true),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (send.pending) return;
        setOpen(nextOpen);
        if (!nextOpen) return;
        setSent(false);
        setReason(null);
        setDetails("");
        send.reset();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${what}`}
          className={cn(
            "text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-bold",
            className
          )}
        >
          <FlagIcon className="size-3.5" aria-hidden />
          {label}
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Report {what}</DialogTitle>
          <DialogDescription>
            {sent ? REPORT_THANKS : "What's wrong with it?"}
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </DialogFooter>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (reason) void send.run({ target, reason, details });
            }}
          >
            <fieldset className="space-y-1">
              <legend className="sr-only">Reason</legend>
              {REPORT_REASONS.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-11 items-center gap-3"
                >
                  <input
                    type="radio"
                    name={`${id}-reason`}
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => setReason(option.value)}
                    className="accent-rust-600 size-5"
                  />
                  {option.label}
                </label>
              ))}
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor={`${id}-details`}>
                Anything else we should know? (optional)
              </Label>
              <Textarea
                id={`${id}-details`}
                value={details}
                maxLength={REPORT_DETAILS_MAX}
                onChange={(event) => setDetails(event.target.value)}
              />
            </div>
            {send.error && <Alert variant="destructive">{send.error}</Alert>}
            <DialogFooter>
              <Button type="submit" disabled={!reason || send.pending}>
                {send.pending ? "Sending…" : "Send report"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
