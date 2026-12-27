import { z } from "zod";
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  utf8Length,
} from "@readers-choice/core/credentials";

/**
 * Mobile sign-in (#75). Not operations: these run before there's a viewer,
 * at fixed routes under /api/v1/auth/. Each returns an ActionResult; the
 * token responses carry `Session`.
 *
 * The app sends `Authorization: Bearer <accessToken>` to /api/v1/<operation>.
 * When an operation returns `unauthenticated`, call refresh, then retry once.
 * Refresh one request at a time: each refresh replaces the refresh token, and
 * replaying a replaced token more than a minute later signs the device out.
 */

const deviceName = z.string().trim().max(100).optional();

export const passwordSignIn = z.object({
  email: z.string().trim().min(1, "Email is required"),
  password: z.string().min(1, "Password is required"),
  deviceName,
});

const newPassword = z
  .string("Password is required")
  .min(
    MIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
  )
  .refine((password) => utf8Length(password) <= MAX_PASSWORD_BYTES, {
    error: "Password is too long",
  });

const fullEmail = z
  .string("Email is required")
  .trim()
  .min(1, "Email is required")
  .pipe(z.email("Enter a full email address, like you@example.com"));

/**
 * A new account with a password. The website's form posts the same fields to
 * /api/auth/register; the app's endpoint also signs the new member in.
 */
export const register = z.object({
  name: z.string("Name is required").trim().min(1, "Name is required"),
  // There's no email change, so a typo here locks them out.
  email: fullEmail,
  password: newPassword,
  deviceName,
});

/** Asks for an email with a reset link. The answer never says if one was sent. */
export const forgotPassword = z.object({ email: fullEmail });

/** The website's form behind that link. */
export const resetPassword = z.object({
  token: z.string().min(1),
  password: newPassword,
});

/** An ID token from native Google Sign-In. */
export const googleSignIn = z.object({
  idToken: z.string().min(1),
  deviceName,
});

/**
 * The one-time code from native Sign in with Apple. Apple gives the app the
 * person's name only the first time, so the app passes it on.
 */
export const appleSignIn = z.object({
  authorizationCode: z.string().min(1),
  name: z.string().trim().max(100).optional(),
  deviceName,
});

export const refreshSession = z.object({ refreshToken: z.string().min(1) });

export const signOut = z.object({ refreshToken: z.string().min(1) });

export type PasswordSignIn = z.input<typeof passwordSignIn>;
export type Register = z.input<typeof register>;
export type GoogleSignIn = z.input<typeof googleSignIn>;
export type AppleSignIn = z.input<typeof appleSignIn>;
export type ForgotPassword = z.input<typeof forgotPassword>;
export type RefreshSession = z.input<typeof refreshSession>;
export type SignOut = z.input<typeof signOut>;

export interface Session {
  /** Send as `Authorization: Bearer …`. Expires in minutes. */
  accessToken: string;
  /** ISO timestamp. Refresh shortly before this. */
  accessTokenExpiresAt: string;
  /** Store in the device keychain. Replaced on every refresh. */
  refreshToken: string;
  user: { id: string; name: string; email: string };
}

/** Paths, relative to the site origin. */
export const authPaths = {
  password: "/api/v1/auth/password",
  register: "/api/v1/auth/register",
  forgotPassword: "/api/v1/auth/forgot-password",
  google: "/api/v1/auth/google",
  apple: "/api/v1/auth/apple",
  refresh: "/api/v1/auth/refresh",
  signOut: "/api/v1/auth/sign-out",
} as const;
