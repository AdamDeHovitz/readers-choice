import "server-only";
import type { ActionResult } from "@readers-choice/contract/result";
import { CONTACT_EMAIL } from "@readers-choice/core/contact";
import { UserError } from "@readers-choice/core/user-error";

/**
 * Stable error codes raised by our database functions (see
 * supabase/migrations/*_atomic_voting_and_membership.sql and
 * *_add_club_join_policy_and_requests.sql).
 */
const DB_ERROR_MESSAGES: Record<string, string> = {
  meeting_not_found: "Meeting not found",
  book_option_not_found: "Book option not found",
  book_club_not_found: "Book club not found",
  voting_closed: "Voting has closed",
  not_member: "You are not a member of this book club",
  invalid_ballot: "Invalid ballot",
  invalid_voting_method: "Invalid voting method",
  invalid_rankings: "Invalid rankings",
  last_admin: "Cannot remove the last admin",
  already_member: "You are already a member of this book club",
  club_invite_only: "This book club is invite-only",
  account_suspended: `This account is suspended for breaking the community rules. Email ${CONTACT_EMAIL} if you think that's wrong.`,
  email_unverified:
    "Confirm your email address first: open the link we emailed you. To get a new one, sign in at readers-choice.dehovitz.com.",
  session_ended: "Your session has ended. Please sign in again.",
  account_not_found: "That account is gone",
  cannot_suspend_super_admin: "Super admins can't be suspended",
  join_request_cooldown: "You can't ask to join this book club again yet",
};

/**
 * Throw if a Supabase call failed: known database error codes become an
 * UserError with a user-facing message; anything else is rethrown as-is
 * (and so reported to the user only generically).
 */
export function throwIfDbError(
  error: { message?: string } | null | undefined
): void {
  if (!error) return;
  const message = error.message && DB_ERROR_MESSAGES[error.message];
  if (message) throw new UserError(message);
  throw error;
}

/** Whether a write failed because a row with the same unique key exists. */
export function isUniqueViolation(
  error: { code?: string } | null | undefined
): boolean {
  return error?.code === "23505";
}

export const UNAUTHORIZED = "Unauthorized";

/**
 * Run `body` and turn its outcome into an ActionResult.
 *
 * - `UserError`: fails with its (user-facing) message, code `refused`.
 * - Anything else: logged, and fails with `fallbackError` (code `internal`)
 *   so database or network internals never reach the client.
 */
export async function settle<T>(
  fallbackError: string,
  body: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { success: true, data: await body() };
  } catch (error) {
    if (error instanceof UserError) {
      return { success: false, error: error.message, code: "refused" };
    }
    console.error(`${fallbackError}:`, error);
    return { success: false, error: fallbackError, code: "internal" };
  }
}
