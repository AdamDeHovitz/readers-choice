import "server-only";
import type { z } from "zod";
import * as auth from "@readers-choice/contract/auth";
import type { ActionResult, ErrorCode } from "@readers-choice/contract/result";
import { UserError } from "@readers-choice/core/user-error";
import { createAdminClient, type Db } from "@/server/db";
import { signInWithApple } from "@/server/apple/accounts";
import { appleClientSecret, redeemAppCode } from "@/server/apple/client";
import { APPLE_APP_ID } from "@/server/apple/ids";
import { corsJson } from "./cors";
import { requestPasswordReset } from "@/server/email/password-reset";
import { settle } from "@/server/errors";
import { verifyGoogleIdToken } from "@/server/google-id-token";
import * as sessions from "@/server/mobile-sessions";
import { checkPasswordSignIn } from "@/server/password-sign-in";
import {
  consumeRateLimit,
  getClientIp,
  type RateLimitRule,
} from "@/server/rate-limit";
import {
  REGISTER_IP_LIMIT,
  registerAccount,
  REGISTRATION_REJECTED,
} from "@/server/registration";
import { findAccountByEmail, upsertGoogleAccount } from "@/server/users";

/**
 * The mobile app's sign-in endpoints, POST /api/v1/auth/*. Each takes a JSON
 * body checked against its schema in packages/contract/auth.ts and returns
 * an ActionResult, with the HTTP status following the error code as for
 * operations. No cookies are read or set.
 */

const STATUS: Record<ErrorCode, number> = {
  unauthenticated: 401,
  invalid_input: 400,
  refused: 401,
  internal: 500,
  unavailable: 503,
  bad_request: 400,
  rate_limited: 429,
};

const reply = <T>(result: ActionResult<T>) =>
  corsJson(result, result.success ? 200 : STATUS[result.code]);

const fail = (code: ErrorCode, error: string) =>
  reply({ success: false, error, code });

const TOO_MANY = "Too many attempts. Please try again later.";
const BAD_CREDENTIALS = "Incorrect email or password";

/** Thrown by an endpoint that hit a rate limit after reading its input. */
class RateLimited extends Error {}
const GOOGLE_REJECTED = "Google sign-in failed. Please try again.";
const APPLE_REJECTED = "Apple sign-in failed. Please try again.";

const rule = (scope: string, limit: number): RateLimitRule => ({
  scope,
  limit,
  windowSeconds: 15 * 60,
});

interface AuthEndpoint<S extends z.ZodType, T> {
  schema: S;
  /** Rate-limited per client IP before the body is read. */
  ipLimit: RateLimitRule;
  fallbackError: string;
  run(db: Db, input: z.output<S>): Promise<T>;
}

function endpoint<S extends z.ZodType, T>(def: AuthEndpoint<S, T>) {
  return async function POST(request: Request): Promise<Response> {
    const db = createAdminClient();
    if (
      !(await consumeRateLimit(db, def.ipLimit, getClientIp(request.headers)))
    ) {
      return fail("rate_limited", TOO_MANY);
    }
    if (
      !/^application\/json\b/i.test(request.headers.get("content-type") ?? "")
    ) {
      return fail("bad_request", "Send the input as application/json");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail("bad_request", "Request body is not valid JSON");
    }
    const parsed = def.schema.safeParse(body);
    if (!parsed.success) {
      return fail(
        "invalid_input",
        parsed.error.issues[0]?.message ?? "Invalid input"
      );
    }

    try {
      return reply({ success: true, data: await def.run(db, parsed.data) });
    } catch (error) {
      if (error instanceof RateLimited) return fail("rate_limited", TOO_MANY);
      // UserError → refused with its message; anything else is logged.
      return reply(
        await settle(def.fallbackError, () => Promise.reject(error))
      );
    }
  };
}

export const passwordSignIn = endpoint({
  schema: auth.passwordSignIn,
  ipLimit: rule("mobile-signin:ip", 20),
  fallbackError: "Sign-in failed. Please try again.",
  async run(db, { email, password, deviceName }) {
    const result = await checkPasswordSignIn(db, email, password);
    if (result.kind === "rate_limited") throw new RateLimited();
    // Same message whether the account is missing, Google-only or the
    // password is wrong, so the endpoint doesn't reveal who has an account.
    if (result.kind === "bad_credentials") {
      throw new UserError(BAD_CREDENTIALS);
    }
    const { account } = result;
    return sessions.startSession(
      db,
      { id: account.id, name: account.name, email: account.email },
      deviceName
    );
  },
});

/** Create an account, and sign the new member in on this device. */
export const register = endpoint({
  schema: auth.register,
  ipLimit: REGISTER_IP_LIMIT,
  fallbackError: "Couldn't create your account. Please try again.",
  async run(db, { name, email, password, deviceName }) {
    const result = await registerAccount(db, { name, email, password });
    if (result.kind === "rate_limited") throw new RateLimited();
    if (result.kind === "rejected") throw new UserError(REGISTRATION_REJECTED);
    try {
      return await sessions.startSession(db, result.account, deviceName);
    } catch (error) {
      // Trying again would only say the email is taken.
      console.error("Sign-in after registering failed:", error);
      throw new UserError(
        "Your account was created, but signing in failed. Go back and sign in."
      );
    }
  },
});

/** Succeeds whether or not there's an account. */
export const forgotPassword = endpoint({
  schema: auth.forgotPassword,
  ipLimit: rule("mobile-forgot:ip", 20),
  fallbackError: "Couldn't send the email. Please try again.",
  async run(db, { email }) {
    if (!(await requestPasswordReset(db, email))) throw new RateLimited();
  },
});

export const googleSignIn = endpoint({
  schema: auth.googleSignIn,
  ipLimit: rule("mobile-google:ip", 30),
  fallbackError: GOOGLE_REJECTED,
  async run(db, { idToken, deviceName }) {
    const profile = await verifyGoogleIdToken(idToken);
    if (!profile) throw new UserError(GOOGLE_REJECTED);
    // The same account linking as the web's Google sign-in (auth.ts).
    await upsertGoogleAccount(db, profile);
    const account = await findAccountByEmail(db, profile.email);
    if (!account) throw new Error("Google account missing after upsert");
    return sessions.startSession(
      db,
      { id: account.id, name: account.name, email: account.email },
      deviceName
    );
  },
});

export const appleSignIn = endpoint({
  schema: auth.appleSignIn,
  ipLimit: rule("mobile-apple:ip", 30),
  fallbackError: APPLE_REJECTED,
  async run(db, { authorizationCode, name, deviceName }) {
    if (!appleClientSecret(APPLE_APP_ID)) {
      throw new UserError("Apple sign-in isn't available yet.");
    }
    const identity = await redeemAppCode(authorizationCode);
    if (!identity) throw new UserError(APPLE_REJECTED);
    // The same account linking as the web's Apple sign-in (auth.ts).
    const account = await signInWithApple(db, {
      ...identity,
      name: name ?? null,
      clientId: APPLE_APP_ID,
    });
    return sessions.startSession(db, account, deviceName);
  },
});

export const refresh = endpoint({
  schema: auth.refreshSession,
  ipLimit: rule("mobile-refresh:ip", 120),
  fallbackError: "Couldn't refresh your session. Please try again.",
  run: (db, { refreshToken }) => sessions.refreshSession(db, refreshToken),
});

export const signOut = endpoint({
  schema: auth.signOut,
  ipLimit: rule("mobile-signout:ip", 60),
  fallbackError: "Sign-out failed. Please try again.",
  run: (db, { refreshToken }) => sessions.endSession(db, refreshToken),
});
