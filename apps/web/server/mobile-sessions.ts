import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { jwtVerify, SignJWT } from "jose";
import type { Session } from "@readers-choice/contract/auth";
import { UserError } from "@readers-choice/core/user-error";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";
import { derivedKey, hashToken, newOpaqueToken } from "./tokens";

/**
 * Mobile app sessions (#75): a short-lived signed access token, and a
 * refresh token whose SHA-256 hash is stored in `mobile_sessions`.
 *
 * - Refreshing replaces the refresh token (rotation) and keeps the session
 *   alive; a session expires after `IDLE_DAYS` without a refresh.
 * - The token just replaced still works until its replacement is used, since
 *   the phone may never have received that: the connection dropped, or iOS
 *   ended the app. Using it issues another replacement, and the one nobody
 *   confirmed stops working.
 * - Any other token we once issued means two holders, one of them maybe a
 *   thief, so presenting it revokes the session. After a theft, one of the
 *   two always ends up with such a token. Tokens name their session and carry
 *   our signature, so we recognize them without storing every one.
 * - Access tokens aren't checked against the table, so revoking a session
 *   takes effect when its current access token expires.
 */

const ACCESS_TOKEN_SECONDS = 15 * 60;
/** Raising it? delete_expired_credentials (SQL) must wait longer first. */
export const IDLE_DAYS = 90;
const ISSUER = "readers-choice";
const AUDIENCE = "readers-choice-mobile";

const SIGNED_OUT = "Your session has ended. Please sign in again.";

// A key of its own rather than the raw AUTH_SECRET NextAuth uses. Changing it
// made access tokens issued before then fail once; the app refreshes and
// retries on `unauthenticated`, so nobody is signed out.
const signingKey = () => derivedKey("mobile-access-token");

const signature = (payload: string) =>
  createHmac("sha256", derivedKey("mobile-refresh-token"))
    .update(payload)
    .digest("base64url");

/** `<session id>.<secret>.<signature of both>`. The app treats it as opaque. */
function newRefreshToken(sessionId: string): string {
  const payload = `${sessionId}.${newOpaqueToken()}`;
  return `${payload}.${signature(payload)}`;
}

/**
 * The session a refresh token was issued for, whether or not it still works.
 * Null if we didn't issue it, or issued it before tokens were signed.
 */
function issuedFor(refreshToken: string): string | null {
  const end = refreshToken.lastIndexOf(".");
  if (end < 0) return null;
  const payload = refreshToken.slice(0, end);
  const given = Buffer.from(refreshToken.slice(end + 1));
  const expected = Buffer.from(signature(payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  return payload.slice(0, payload.indexOf("."));
}

/** Matches the session whose current or just-replaced token has this hash. */
const holds = (hash: string) =>
  `refresh_token_hash.eq.${hash},previous_token_hash.eq.${hash}`;

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

async function signAccessToken(
  user: SessionUser,
  sessionId: string,
  now: Date
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const expiresAt = new Date((issuedAt + ACCESS_TOKEN_SECONDS) * 1000);
  const token = await new SignJWT({ name: user.name, sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(signingKey());
  return { token, expiresAt };
}

async function sessionFor(
  user: SessionUser,
  sessionId: string,
  refreshToken: string,
  now: Date
): Promise<Session> {
  const access = await signAccessToken(user, sessionId, now);
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken,
    user,
  };
}

/** Start a session for a user who just proved who they are. */
export async function startSession(
  db: Db,
  user: SessionUser,
  deviceName: string | undefined,
  now = new Date()
): Promise<Session> {
  const id = randomUUID();
  const refreshToken = newRefreshToken(id);
  const { error } = await db.from("mobile_sessions").insert({
    id,
    user_id: user.id,
    refresh_token_hash: hashToken(refreshToken),
    device_name: deviceName || null,
    created_at: now.toISOString(),
    last_used_at: now.toISOString(),
  });
  if (error) {
    // Refused if the account is suspended.
    throwIfDbError(error);
    throw error;
  }
  return sessionFor(user, id, refreshToken, now);
}

/** Swap a refresh token for a new session; throws a UserError if it's dead. */
export async function refreshSession(
  db: Db,
  refreshToken: string,
  now = new Date()
): Promise<Session> {
  const presented = hashToken(refreshToken);
  const idleCutoff = new Date(now.getTime() - IDLE_DAYS * 86_400_000);
  const sessionId = issuedFor(refreshToken);

  // Tokens from before they named their session have to be looked up.
  const session = sessionId
    ? { id: sessionId }
    : await findSession(db, presented);
  if (!session) throw new UserError(SIGNED_OUT);
  const replacement = newRefreshToken(session.id);

  // One statement, so of two refreshes at once the last one's token works.
  const { data: rotated, error } = await db
    .from("mobile_sessions")
    .update({
      refresh_token_hash: hashToken(replacement),
      previous_token_hash: presented,
      last_used_at: now.toISOString(),
      rotated_at: now.toISOString(),
    })
    .eq("id", session.id)
    .or(holds(presented))
    .is("revoked_at", null)
    .gt("last_used_at", idleCutoff.toISOString())
    .select("users!inner (id, name, email)")
    .maybeSingle();
  if (error) throw error;
  if (rotated) return sessionFor(rotated.users, session.id, replacement, now);

  // Ours, but replaced before. (Does nothing if the session is already over.)
  const { error: revokeError } = await db
    .from("mobile_sessions")
    .update({ revoked_at: now.toISOString() })
    .eq("id", session.id)
    .is("revoked_at", null);
  if (revokeError) throw revokeError;
  throw new UserError(SIGNED_OUT);
}

async function findSession(db: Db, tokenHash: string) {
  const { data, error } = await db
    .from("mobile_sessions")
    .select("id")
    .or(holds(tokenHash))
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Sign a device out. Unknown tokens are ignored, so it's idempotent. */
export async function endSession(
  db: Db,
  refreshToken: string,
  now = new Date()
): Promise<void> {
  const sessionId = issuedFor(refreshToken);
  const ended = db
    .from("mobile_sessions")
    .update({ revoked_at: now.toISOString() })
    .is("revoked_at", null);
  const { error } = await (sessionId
    ? ended.eq("id", sessionId)
    : ended.or(holds(hashToken(refreshToken))));
  if (error) throw error;
}

export interface AccessTokenClaims {
  userId: string;
  name: string;
  sessionId: string;
}

/** The claims of a valid, unexpired access token, or null. */
export async function verifyAccessToken(
  token: string
): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }
    return { userId: payload.sub, name: payload.name, sessionId: payload.sid };
  } catch {
    return null;
  }
}
