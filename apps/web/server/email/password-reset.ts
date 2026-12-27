import "server-only";
import { headers } from "next/headers";
import { normalizeEmail } from "@readers-choice/core/credentials";
import type { Db } from "../db";
import { hashPassword } from "../password";
import {
  consumeRateLimit,
  getClientIp,
  type RateLimitRule,
} from "../rate-limit";
import { hashToken } from "../tokens";
import { findAccountByEmail } from "../users";
import { isLiveToken, newEmailLink } from "./links";
import { passwordResetEmail } from "./messages";
import { sendAfterResponse, sendEmail } from "./send";

/** Password reset, shared by the website's form and the mobile app. */

const IP_LIMIT: RateLimitRule = {
  scope: "password-reset:ip",
  limit: 10,
  windowSeconds: 15 * 60,
};

const EMAIL_LIMIT: RateLimitRule = {
  scope: "password-reset:email",
  limit: 3,
  windowSeconds: 60 * 60,
};

/**
 * Email a reset link if there's an account. The caller can't tell whether
 * there is: the lookup and the email happen after the response, so neither
 * its content nor its timing gives it away. Returns false if rate limited.
 *
 * Works for Google and Apple accounts too, which gain a password.
 */
export async function requestPasswordReset(
  db: Db,
  rawEmail: string
): Promise<boolean> {
  const email = normalizeEmail(rawEmail);
  const ip = getClientIp(await headers());
  if (!(await consumeRateLimit(db, IP_LIMIT, ip))) return false;
  if (!(await consumeRateLimit(db, EMAIL_LIMIT, email))) return false;

  sendAfterResponse(() => sendResetLink(db, email));
  return true;
}

async function sendResetLink(db: Db, email: string): Promise<void> {
  // The demo's accounts, which nobody may take over (server/demo/ids.ts).
  if (email.endsWith(".invalid")) return;
  const account = await findAccountByEmail(db, email);
  if (!account) return;
  const link = await newEmailLink(db, account.id, "reset_password");
  await sendEmail(passwordResetEmail(account.email, link));
}

/** False if the link is unknown, used or expired. */
export async function resetPassword(
  db: Db,
  token: string,
  password: string
): Promise<boolean> {
  // Hashing is slow on purpose, so don't do it for a made-up token.
  if (!(await isLiveToken(db, token, "reset_password"))) return false;
  const { data, error } = await db.rpc("reset_password", {
    p_token_hash: hashToken(token),
    p_password_hash: await hashPassword(password),
  });
  if (error) throw error;
  return data;
}
