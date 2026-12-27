import "server-only";
import { headers } from "next/headers";
import type { Db } from "../db";
import { siteOrigin } from "../oauth/config";
import { hashToken, newOpaqueToken } from "../tokens";

/** The links we email, each with a token that proves it reached the inbox. */
const LINKS = {
  verify_email: { path: "/verify-email", hours: 72 },
  reset_password: { path: "/reset-password", hours: 1 },
} as const;

export type LinkPurpose = keyof typeof LINKS;

export async function newEmailLink(
  db: Db,
  userId: string,
  purpose: LinkPurpose
): Promise<string> {
  const { path, hours } = LINKS[purpose];
  const origin = siteOrigin(await headers());
  const token = newOpaqueToken();
  const now = Date.now();

  // Nothing else clears out old ones.
  const { error: cleanupError } = await db
    .from("email_tokens")
    .delete()
    .lt("expires_at", new Date(now).toISOString());
  if (cleanupError) throw cleanupError;

  const { error } = await db.from("email_tokens").insert({
    token_hash: hashToken(token),
    user_id: userId,
    purpose,
    expires_at: new Date(now + hours * 3_600_000).toISOString(),
  });
  if (error) throw error;
  return `${origin}${path}?token=${token}`;
}

/** Whether a link would still work. Using it checks again. */
export async function isLiveToken(
  db: Db,
  token: string,
  purpose: LinkPurpose
): Promise<boolean> {
  const { data, error } = await db
    .from("email_tokens")
    .select("user_id")
    .eq("token_hash", hashToken(token))
    .eq("purpose", purpose)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}
