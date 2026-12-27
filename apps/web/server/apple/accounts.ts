import "server-only";
import { normalizeEmail } from "@readers-choice/core/credentials";
import { UserError } from "@readers-choice/core/user-error";
import { presentableName } from "../content-filter";
import type { Db } from "../db";
import { dropUnverifiedAccess, findAccountByEmail } from "../users";
import { revokeAppleToken } from "./client";

const REFUSALS = {
  apple_email: "Apple didn't share an email address for you.",
  apple_linked: "This email is already linked to a different Apple account.",
};

/** The login page has its own words for each reason (login-errors.ts). */
export class AppleSignInRefused extends UserError {
  constructor(readonly reason: keyof typeof REFUSALS) {
    super(REFUSALS[reason]);
  }
}

export interface AppleSignIn {
  appleId: string;
  /** Verified, or null when Apple didn't send one. */
  email: string | null;
  /** Apple sends it only the first time someone signs in. */
  name: string | null;
  clientId: string;
  refreshToken: string | null;
}

export interface AppleAccount {
  id: string;
  name: string;
  email: string;
}

export async function findAccountByAppleId(
  db: Db,
  appleId: string
): Promise<AppleAccount | null> {
  const { data, error } = await db
    .from("users")
    .select("id, name, email")
    .eq("apple_id", appleId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * The account for an Apple sign-in, creating or linking one if needed.
 *
 * Apple's id decides, not the email: someone can change the address on their
 * Apple account. The email only matters the first time, when it links to an
 * existing account under the same rules as Google (upsertGoogleAccount).
 * Someone who hides their email gets a new account with a relay address.
 */
export async function signInWithApple(
  db: Db,
  signIn: AppleSignIn
): Promise<AppleAccount> {
  const account =
    (await findAccountByAppleId(db, signIn.appleId)) ??
    (await linkOrCreate(db, signIn));
  if (signIn.refreshToken) {
    const { error } = await db.from("apple_tokens").upsert({
      user_id: account.id,
      client_id: signIn.clientId,
      refresh_token: signIn.refreshToken,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }
  return account;
}

async function linkOrCreate(
  db: Db,
  { appleId, email: rawEmail, name }: AppleSignIn
): Promise<AppleAccount> {
  if (!rawEmail) {
    throw new AppleSignInRefused("apple_email");
  }
  const email = normalizeEmail(rawEmail);
  const existing = await findAccountByEmail(db, email);

  if (!existing) {
    const { data, error } = await db
      .from("users")
      .insert({
        email,
        name: presentableName(name) ?? "Reader",
        apple_id: appleId,
      })
      .select("id, name, email")
      .single();
    if (error) throw error;
    return data;
  }

  if (existing.appleId) {
    throw new AppleSignInRefused("apple_linked");
  }
  // Google already proved who owns the address; a password doesn't.
  if (!existing.googleId) await dropUnverifiedAccess(db, existing.id);
  const { error } = await db
    .from("users")
    .update({ apple_id: appleId, email_unverified: false })
    .eq("id", existing.id);
  if (error) throw error;
  return { id: existing.id, name: existing.name, email: existing.email };
}

export interface AppleToken {
  client_id: string;
  refresh_token: string;
}

/** Read these before deleting an account, which deletes them too. */
export async function appleTokens(
  db: Db,
  userId: string
): Promise<AppleToken[]> {
  const { data, error } = await db
    .from("apple_tokens")
    .select("client_id, refresh_token")
    .eq("user_id", userId);
  if (error) throw error;
  return data;
}

/**
 * Tell Apple a deleted account's sign-in is over. A failure is only logged:
 * the account is already gone, and the person can still end the link
 * themselves in their Apple account settings.
 */
export async function revokeAppleTokens(tokens: AppleToken[]): Promise<void> {
  await Promise.all(
    tokens.map(async ({ client_id, refresh_token }) => {
      try {
        await revokeAppleToken(client_id, refresh_token);
      } catch (error) {
        console.error("Couldn't revoke an Apple token:", error);
      }
    })
  );
}
