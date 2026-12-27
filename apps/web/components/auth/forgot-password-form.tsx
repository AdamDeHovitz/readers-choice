"use client";

import { useState } from "react";
import { sendPasswordReset } from "@/app/actions/email-links";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { AuthField, textField } from "./password-form";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { run, pending, error } = useAction(sendPasswordReset, {
    refresh: false,
    onSuccess: (_, { email }) => setSentTo(email),
  });

  if (sentTo) {
    return (
      <p role="status">
        If there&apos;s an account for <strong>{sentTo}</strong>, we&apos;ve
        emailed it a link. It works for an hour. Check your spam folder if you
        don&apos;t see it.
      </p>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run({ email: textField(event.currentTarget, "email") });
      }}
      className="space-y-4"
    >
      <AuthField
        label="Email"
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
      />
      {error && <Alert variant="destructive">{error}</Alert>}
      <Button type="submit" disabled={pending} size="lg" className="w-full">
        {pending ? "Sending..." : "Email me a link"}
      </Button>
    </form>
  );
}
