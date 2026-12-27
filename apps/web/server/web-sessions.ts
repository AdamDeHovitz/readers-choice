import "server-only";
import { createAdminClient } from "./db";

/**
 * Ends website sessions early. The session is a signed cookie, so without
 * this one would last its full 30 days whatever happened to the account.
 *
 * `users.sessions_valid_after` ends every session started before it: after a
 * password reset, and when Google or Apple takes over an account whose
 * password nobody had proved was the owner's. To save a query on every
 * request, a session is only looked up when its last check is
 * `RECHECK_MS` old, so an ended one can last that much longer.
 */
const RECHECK_MS = 5 * 60 * 1000;

/** The claims a session starts with. */
export const newSessionClaims = (now = Date.now()) => ({
  signedInAt: now,
  checkedAt: now,
});

const time = (claim: unknown) => (typeof claim === "number" ? claim : 0);

/** The session's claims, checked again if it's time, or null if it's over. */
export async function recheckSession<T extends Record<string, unknown>>(
  token: T,
  now = Date.now()
): Promise<T | null> {
  if (typeof token.userId !== "string") return token;
  if (now - time(token.checkedAt) < RECHECK_MS) return token;

  const { data, error } = await createAdminClient()
    .from("users")
    .select("sessions_valid_after")
    .eq("id", token.userId)
    .maybeSingle();
  if (error) {
    // An outage shouldn't sign everyone out. The next request asks again.
    console.error("Couldn't check a session:", error);
    return token;
  }
  if (!data) return null; // The account is gone.
  const validAfter = data.sessions_valid_after;
  // Sessions from before this check existed have no signedInAt.
  if (validAfter && time(token.signedInAt) < Date.parse(validAfter)) {
    return null;
  }
  return { ...token, checkedAt: now };
}
