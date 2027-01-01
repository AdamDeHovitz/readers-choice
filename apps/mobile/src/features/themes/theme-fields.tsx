import {
  THEME_PITCH_COUNTER_AT,
  THEME_PITCH_MAX_LENGTH,
} from "@readers-choice/core/themes";
import { TextField } from "@/components/text-field";

/** A theme's name and pitch, for suggesting one and editing it. */
export function ThemeFields({
  name,
  pitch,
  onName,
  onPitch,
  autoFocus = false,
}: {
  name: string;
  pitch: string;
  onName: (name: string) => void;
  onPitch: (pitch: string) => void;
  /** Open the keyboard on the name. */
  autoFocus?: boolean;
}) {
  const remaining = THEME_PITCH_MAX_LENGTH - pitch.length;
  return (
    <>
      <TextField
        label="Theme"
        placeholder="e.g. Unreliable narrators"
        value={name}
        onChangeText={onName}
        autoFocus={autoFocus}
      />
      <TextField
        label="Your pitch"
        hint={
          remaining <= THEME_PITCH_COUNTER_AT
            ? `${remaining} left`
            : "(optional)"
        }
        placeholder="Why should the club read this? Name a book or two that would fit."
        value={pitch}
        onChangeText={onPitch}
        maxLength={THEME_PITCH_MAX_LENGTH}
        multiline
      />
    </>
  );
}
