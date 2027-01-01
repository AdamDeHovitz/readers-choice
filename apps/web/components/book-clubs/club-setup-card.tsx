"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import type { ClubSetup, ClubSetupStep } from "@readers-choice/core/club-setup";
import { CreateMeetingDialog } from "@/components/meetings/create-meeting-dialog";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { InviteLinkDialog } from "./invite-link-dialog";

/**
 * What a new club's admins have left to do, on its home until it's running.
 * Each step opens where it's done.
 */
export function ClubSetupCard({
  bookClubId,
  bookClubName,
  setup: { steps, meetingId },
}: {
  bookClubId: string;
  bookClubName: string;
  setup: ClubSetup;
}) {
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">Set up your club</h2>
        <p className="text-muted-foreground text-sm">
          {done} of {steps.length} done
        </p>
      </div>
      <Card className="gap-0 overflow-hidden py-0">
        <ol className="divide-border divide-y">
          {steps.map((step) => (
            <li key={step.key}>
              {step.state === "ready" ? (
                <ReadyStep
                  step={step}
                  bookClubId={bookClubId}
                  bookClubName={bookClubName}
                  meetingId={meetingId}
                />
              ) : (
                <div className={ROW}>
                  <StepText step={step} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}

const ROW = "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left";
const PRESSABLE = cn(ROW, "hover:bg-muted transition-colors");

function ReadyStep({
  step,
  bookClubId,
  bookClubName,
  meetingId,
}: {
  step: ClubSetupStep;
  bookClubId: string;
  bookClubName: string;
  meetingId: string | null;
}) {
  switch (step.key) {
    case "invite":
      return (
        <InviteLinkDialog
          bookClubId={bookClubId}
          bookClubName={bookClubName}
          trigger={<StepButton step={step} />}
        />
      );
    case "schedule":
      return (
        <CreateMeetingDialog
          bookClubId={bookClubId}
          // The step is there because the club has none.
          pastMeetings={[]}
          trigger={<StepButton step={step} />}
        />
      );
    case "nominate":
      return (
        <Link href={`/meetings/${meetingId}`} className={PRESSABLE}>
          <StepText step={step} />
        </Link>
      );
  }
}

/** Passes on what the dialog's trigger needs: its ref, press and state. */
function StepButton({
  step,
  ...props
}: { step: ClubSetupStep } & ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={PRESSABLE}>
      <StepText step={step} />
    </button>
  );
}

function StepText({ step: { label, detail, state } }: { step: ClubSetupStep }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
          state === "done" && "border-sage-600 bg-sage-600 text-dark-900",
          state === "ready" && "border-primary",
          state === "waiting" && "border-border"
        )}
      >
        {state === "done" && <CheckIcon className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block font-bold",
            state !== "ready" && "text-muted-foreground"
          )}
        >
          {label}
          {state === "done" && <span className="sr-only">, done</span>}
        </span>
        <span className="text-muted-foreground block text-sm">{detail}</span>
      </span>
      {state === "ready" && (
        <ChevronRightIcon
          aria-hidden
          className="text-muted-foreground size-5 shrink-0"
        />
      )}
    </>
  );
}
