import { useId } from "react";
import {
  THEME_PITCH_COUNTER_AT,
  THEME_PITCH_MAX_LENGTH,
} from "@readers-choice/core/themes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** A theme's name and pitch, for suggesting one and editing it. */
export function ThemeFields({
  name,
  pitch,
  onName,
  onPitch,
}: {
  name: string;
  pitch: string;
  onName: (name: string) => void;
  onPitch: (pitch: string) => void;
}) {
  const id = useId();
  const remaining = THEME_PITCH_MAX_LENGTH - pitch.length;
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>Theme</Label>
        <Input
          id={`${id}-name`}
          type="text"
          placeholder="e.g. Unreliable narrators"
          value={name}
          onChange={(e) => onName(e.target.value)}
          autoComplete="off"
          required
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor={`${id}-pitch`}>
            Your pitch{" "}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </Label>
          {remaining <= THEME_PITCH_COUNTER_AT && (
            <span
              aria-live="polite"
              className={cn(
                "text-xs tabular-nums",
                remaining <= 0 ? "text-destructive" : "text-subtle-foreground"
              )}
            >
              {remaining} left
            </span>
          )}
        </div>
        <Textarea
          id={`${id}-pitch`}
          placeholder="Why should the club read this? Name a book or two that would fit."
          value={pitch}
          onChange={(e) => onPitch(e.target.value)}
          maxLength={THEME_PITCH_MAX_LENGTH}
          rows={3}
        />
      </div>
    </>
  );
}
