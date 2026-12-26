import "server-only";
import { createAdminClient } from "../db";
import {
  AppleSignInRefused,
  findAccountByAppleId,
  signInWithApple,
} from "./accounts";
import { isVerified } from "./client";
import { APPLE_SERVICES_ID } from "./ids";

/** What auth.ts's NextAuth callbacks do for a sign-in with Apple. */

/** True to let them in, or the page that says why not. */
export async function admitAppleSignIn(
  user: { email?: string | null; name?: string | null },
  account: { providerAccountId: string; refresh_token?: string },
  profile: { email_verified?: unknown } | undefined
): Promise<true | string> {
  try {
    await signInWithApple(createAdminClient(), {
      appleId: account.providerAccountId,
      email: isVerified(profile?.email_verified) ? (user.email ?? null) : null,
      name: user.name ?? null,
      clientId: APPLE_SERVICES_ID,
      refreshToken: account.refresh_token ?? null,
    });
    return true;
  } catch (error) {
    if (error instanceof AppleSignInRefused) {
      return `/login?error=${error.reason}`;
    }
    console.error("Error during Apple sign in:", error);
    return "/login?error=apple";
  }
}

/**
 * Who the session is for. Apple sends the name only once and the email not
 * always, so both come from our account.
 */
export async function appleSessionClaims(
  appleId: string
): Promise<{ userId: string; name: string; email: string } | null> {
  const found = await findAccountByAppleId(createAdminClient(), appleId);
  return found && { userId: found.id, name: found.name, email: found.email };
}
