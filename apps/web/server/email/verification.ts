import "server-only";
import { UserError } from "@readers-choice/core/user-error";
import type { Db } from "../db";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";
import { hashToken } from "../tokens";
import { newEmailLink } from "./links";
import { verificationEmail } from "./messages";
import { sendEmail } from "./send";

/**
 * Someone who signs up with a password can look around, but the database
 * refuses them a club until they open the link we email (see the
 * add_email_verification migration).
 */

const RESEND_LIMIT: RateLimitRule = {
  scope: "verify-email:user",
  limit: 5,
  windowSeconds: 60 * 60,
};

export async function sendVerificationEmail(
  db: Db,
  account: { id: string; email: string }
): Promise<void> {
  const link = await newEmailLink(db, account.id, "verify_email");
  await sendEmail(verificationEmail(account.email, link));
}

export interface EmailStatus {
  email: string;
  isVerified: boolean;
}

/** Null if the account has been deleted. */
export async function getEmailStatus(
  db: Db,
  userId: string
): Promise<EmailStatus | null> {
  const { data, error } = await db
    .from("users")
    .select("email, email_unverified")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data && { email: data.email, isVerified: !data.email_unverified };
}

/** Does nothing if they've verified it meanwhile. */
export async function resendVerificationEmail(
  db: Db,
  userId: string
): Promise<void> {
  const status = await getEmailStatus(db, userId);
  if (!status || status.isVerified) return;
  if (!(await consumeRateLimit(db, RESEND_LIMIT, userId))) {
    throw new UserError(
      "We've sent several emails already. Check your spam folder, or try again in an hour."
    );
  }
  await sendVerificationEmail(db, { id: userId, email: status.email });
}

/** False if the link is unknown or expired. */
export async function verifyEmail(db: Db, token: string): Promise<boolean> {
  const { data, error } = await db.rpc("verify_email", {
    p_token_hash: hashToken(token),
  });
  if (error) throw error;
  return data;
}
