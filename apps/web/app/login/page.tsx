import type { Metadata } from "next";
import { isLocalPath } from "@readers-choice/core/local-path";
import { appleSignInAvailable } from "@/auth";
import { loginErrorMessage } from "@/components/auth/login-errors";
import { LoginForm } from "@/components/auth/login-form";
import { appBanner } from "@/lib/app-banner";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string | string[];
    error?: string | string[];
  }>;
}

function getSafeCallbackUrl(
  callbackUrl: string | string[] | undefined
): string {
  const value = Array.isArray(callbackUrl) ? callbackUrl[0] : callbackUrl;
  return isLocalPath(value) ? value : "/dashboard";
}

/** Invites send signed-out visitors here, so the banner keeps the invite. */
export async function generateMetadata({
  searchParams,
}: LoginPageProps): Promise<Metadata> {
  const { callbackUrl } = await searchParams;
  return {
    title: "Sign in",
    itunes: appBanner(getSafeCallbackUrl(callbackUrl)),
  };
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);

  return (
    <LoginForm
      callbackUrl={callbackUrl}
      apple={appleSignInAvailable}
      error={loginErrorMessage(params.error)}
    />
  );
}
