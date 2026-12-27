"use client";

import { useState } from "react";
import { resendVerification } from "@/app/actions/account";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";

/** For someone who signed up with a password and hasn't opened our email. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [sent, setSent] = useState(false);
  const { run, pending, error } = useAction(resendVerification, {
    onSuccess: () => setSent(true),
  });

  let label = "Resend email";
  if (pending) label = "Sending...";
  else if (sent) label = "Email sent";

  return (
    <section
      aria-label="Confirm your email"
      className="bg-sage-100 mb-6 space-y-3 rounded-2xl p-4"
    >
      <p className="text-sm">
        <strong>Confirm your email to join or start a club.</strong> Open the
        link we sent to <span className="wrap-anywhere">{email}</span>. Wrong
        address? Delete this account in Settings, then sign up again.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <Button
        size="sm"
        variant="outline"
        disabled={pending || sent}
        onClick={() => void run({})}
      >
        {label}
      </Button>
    </section>
  );
}
