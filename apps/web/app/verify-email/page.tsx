import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/auth-frame";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = { title: "Confirm your email" };

/** Opened from the email we send at sign-up. */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const token = String((await searchParams).token ?? "");
  return (
    <AuthFrame
      title="Confirm your email"
      description="Only if you signed up for Readers' Choice yourself. If you didn't, close this page."
    >
      <VerifyEmailForm token={token} />
    </AuthFrame>
  );
}
