"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { setVotingMethod } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";

interface VotingMethodToggleProps {
  meetingId: string;
  currentMethod: "approval" | "ranked" | null;
}

/**
 * Switches the reader's ballot between approval and ranked choice. Switching
 * clears votes cast the other way (server/voting.ts), immediately and
 * without a confirmation step.
 */
export function VotingMethodToggle({
  meetingId,
  currentMethod,
}: VotingMethodToggleProps) {
  const [isRanked, setIsRanked] = useState(currentMethod === "ranked");
  // Refreshing swaps in the ballot UI for the new method.
  const {
    run: switchMethod,
    pending: isSwitching,
    error,
  } = useAction(setVotingMethod, {
    onSuccess: (_, { method }) => setIsRanked(method === "ranked"),
  });

  return (
    <div>
      <div className="flex items-center gap-2">
        <Switch
          id="voting-method"
          checked={isRanked}
          onCheckedChange={(checked) =>
            switchMethod({
              meetingId,
              method: checked ? "ranked" : "approval",
            })
          }
          disabled={isSwitching}
        />
        <Label
          htmlFor="voting-method"
          className="text-dark-700 cursor-pointer text-sm"
        >
          {isSwitching ? "Switching…" : "Ranked Choice"}
        </Label>
      </div>

      {error && (
        <p role="alert" className="text-destructive mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
