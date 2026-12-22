"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./button";

/**
 * Submits the form it's in. While the form's action runs, it shows
 * `pendingText` and can't be pressed again.
 */
export function SubmitButton({
  children,
  pendingText,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "type" | "asChild"> & {
  pendingText: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending || props.disabled}>
      {pending ? pendingText : children}
    </Button>
  );
}
