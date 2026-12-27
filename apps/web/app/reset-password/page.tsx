import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/server/db";
import { isLiveToken } from "@/server/email/links";

export const metadata: Metadata = { title: "Choose a new password" };

/** Opened from the email that Forgot password sends. */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = String((await searchParams).token ?? "");
  if (!(await isLiveToken(createAdminClient(), token, "reset_password"))) {
    return (
      <AuthFrame
        title="Link expired"
        description="Reset links work once, for an hour."
      >
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">Get a new link</Link>
        </Button>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Choose a new password">
      <ResetPasswordForm token={token} />
    </AuthFrame>
  );
}
