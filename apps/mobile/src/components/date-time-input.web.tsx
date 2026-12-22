import type { DateTimeInputProps } from "./date-time-input";

/** The browser's own picker: the native one doesn't exist on the web build. */
export function DateTimeInput({
  label,
  value,
  onChange,
  disabled,
}: DateTimeInputProps) {
  return (
    <input
      type="datetime-local"
      aria-label={label}
      value={value}
      disabled={disabled}
      // Clearing it fires a blank value; the field's own Clear button does that.
      onChange={(event) => {
        if (event.target.value) onChange(event.target.value);
      }}
    />
  );
}
