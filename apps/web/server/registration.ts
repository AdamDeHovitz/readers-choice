import "server-only";
import { normalizeEmail } from "@readers-choice/core/credentials";
import { refuseObjectionable } from "./content-filter";
import type { Db } from "./db";
import { canSendEmail, sendAfterResponse } from "./email/send";
import { sendVerificationEmail } from "./email/verification";
import { isUniqueViolation } from "./errors";
import { hashPassword } from "./password";
import { consumeRateLimit, type RateLimitRule } from "./rate-limit";
import { findAccountByEmail } from "./users";

/**
 * New accounts with a password, shared by the website (/api/auth/register)
 * and the mobile app (/api/v1/auth/register), so both have the same limits.
 * Each gets an email with a link to verify the address (./email/verification).
 */

/** Each endpoint applies this before it reads the request. */
export const REGISTER_IP_LIMIT: RateLimitRule = {
  scope: "register:ip",
  limit: 10,
  windowSeconds: 15 * 60,
};

const EMAIL_LIMIT: RateLimitRule = {
  scope: "register:email",
  limit: 5,
  windowSeconds: 60 * 60,
};

// Deliberately the same message whether or not the email is already in use.
export const REGISTRATION_REJECTED =
  "Could not register with these details. If you already have an account, try signing in.";

export type Registration =
  | { kind: "ok"; account: { id: string; name: string; email: string } }
  | { kind: "rate_limited" }
  | { kind: "rejected" };

/**
 * Takes fields already checked against `register` in packages/contract/auth.ts.
 * Throws a UserError for a name we don't allow.
 */
export async function registerAccount(
  db: Db,
  fields: { name: string; email: string; password: string }
): Promise<Registration> {
  refuseObjectionable("public", fields.name);
  const email = normalizeEmail(fields.email);
  if (!(await consumeRateLimit(db, EMAIL_LIMIT, email))) {
    return { kind: "rate_limited" };
  }

  // .invalid is a reserved domain with no inboxes. The demo club's accounts
  // use it (server/demo/ids.ts), and taking one would break the demo.
  if (email.endsWith(".invalid") || (await findAccountByEmail(db, email))) {
    return { kind: "rejected" };
  }

  // Without a way to email them, they could never verify it.
  const mustVerify = canSendEmail();
  const { data, error } = await db
    .from("users")
    .insert({
      email,
      name: fields.name,
      password_hash: await hashPassword(fields.password),
      google_id: null,
      email_unverified: mustVerify,
    })
    .select("id, name, email")
    .single();
  // Unique violation: a concurrent request registered the same email.
  if (error && isUniqueViolation(error)) return { kind: "rejected" };
  if (error) throw error;
  if (mustVerify) sendAfterResponse(() => sendVerificationEmail(db, data));
  return { kind: "ok", account: data };
}
