"use client";

import { useState } from "react";
import Link from "next/link";
import { chooseNewPassword } from "@/app/actions/email-links";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { AuthField, textField } from "./password-form";

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { run, pending, error } = useAction(chooseNewPassword, {
    refresh: false,
    onSuccess: () => setDone(true),
  });

  if (done) {
    return (
      <div className="space-y-6 text-center">
        <p role="status">
          Your password is changed, and other devices are being signed out. That
          can take a few minutes.
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run({
          token,
          password: textField(event.currentTarget, "password"),
        });
      }}
      className="space-y-4"
    >
      <AuthField
        label="New password"
        id="new-password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        placeholder="At least 8 characters"
      />
      {error && <Alert variant="destructive">{error}</Alert>}
      <Button type="submit" disabled={pending} size="lg" className="w-full">
        {pending ? "Saving..." : "Save password"}
      </Button>
    </form>
  );
}
