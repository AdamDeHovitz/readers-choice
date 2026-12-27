"use client";

import { useState } from "react";
import Link from "next/link";
import { verifyEmail } from "@/app/actions/email-links";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";

/** A button, because mail scanners open links but don't press anything. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { run, pending, error } = useAction(verifyEmail, {
    refresh: false,
    onSuccess: () => setDone(true),
  });

  if (done) {
    return (
      <div className="space-y-6 text-center">
        <p role="status">
          Your email is confirmed. You can join and start book clubs now.
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href="/dashboard">Continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          {error} Sign in to get a new one.{" "}
          <Link href="/login" className="font-bold underline">
            Sign in
          </Link>
        </Alert>
      )}
      <Button
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() => void run(token)}
      >
        {pending ? "Confirming..." : "Confirm email"}
      </Button>
    </div>
  );
}
