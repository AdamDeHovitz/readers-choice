"use client";

import { signIn } from "next-auth/react";
import type { ActionResult } from "@readers-choice/contract/result";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Signs in and opens `redirectTo`. Run it, like `signUp`, with `useAction`. */
export async function signInWithPassword(
  { email, password }: { email: string; password: string },
  redirectTo: string
): Promise<ActionResult<void>> {
  const result = await signIn("credentials", {
    email,
    password,
    redirectTo,
    redirect: false,
  });
  if (result.error || !result.ok) return refused("Invalid email or password");
  window.location.href = result.url ?? redirectTo;
  return { success: true, data: undefined };
}

/** Creates an account, then signs in to it. */
export async function signUp(
  account: { name: string; email: string; password: string },
  redirectTo: string
): Promise<ActionResult<void>> {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(account),
  });
  if (!response.ok) {
    const body: { error?: string } = await response.json();
    return refused(body.error ?? "Registration failed");
  }
  const signedIn = await signInWithPassword(account, redirectTo);
  return signedIn.success
    ? signedIn
    : refused("Account created but login failed. Please try logging in.");
}

function refused(error: string): ActionResult<void> {
  return { success: false, error, code: "refused" };
}

/** Reads a submitted form's text field. */
export function textField(form: HTMLFormElement, name: string): string {
  return String(new FormData(form).get(name) ?? "");
}

/** A labelled, required field of the sign-in and sign-up forms. */
export function AuthField({
  label,
  ...props
}: { label: string; id: string } & React.ComponentProps<typeof Input>) {
  return (
    <div>
      <label
        htmlFor={props.id}
        className="text-foreground mb-1.5 block text-sm font-bold"
      >
        {label}
      </label>
      <Input required {...props} />
    </div>
  );
}

/** The end of either form: what went wrong, submit, and a way to the other. */
export function AuthFormFooter({
  error,
  loading,
  submitLabel,
  loadingLabel,
  question,
  switchLabel,
  onSwitch,
}: {
  error: string | null;
  loading: boolean;
  submitLabel: string;
  loadingLabel: string;
  question: string;
  switchLabel: string;
  onSwitch: () => void;
}) {
  return (
    <>
      {error && <Alert variant="destructive">{error}</Alert>}

      <Button type="submit" disabled={loading} size="lg" className="w-full">
        {loading ? loadingLabel : submitLabel}
      </Button>

      <p className="text-muted-foreground text-center text-sm">
        {question}{" "}
        <button
          type="button"
          onClick={onSwitch}
          className="text-primary font-bold hover:underline"
        >
          {switchLabel}
        </button>
      </p>
    </>
  );
}
