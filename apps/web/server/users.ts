import "server-only";
import { normalizeEmail } from "@readers-choice/core/credentials";
import { UserError } from "@readers-choice/core/user-error";
import { presentableName } from "./content-filter";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";

/** SQLSTATE when Postgres cancels one of two transactions stuck on each other. */
const DEADLOCK_DETECTED = "40P01";

export interface Account {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  googleId: string | null;
  appleId: string | null;
  passwordHash: string | null;
  /** A super admin took away their name and picture. */
  profileRemoved: boolean;
}

/** Look up a user by email (normalized), or null if there's no account. */
export async function findAccountByEmail(
  db: Db,
  email: string
): Promise<Account | null> {
  const { data, error } = await db
    .from("users")
    .select(
      "id, email, name, avatar_url, google_id, apple_id, password_hash, profile_removed_at"
    )
    .eq("email", normalizeEmail(email))
    .maybeSingle();
  if (error) throw error;
  return data
    ? {
        id: data.id,
        email: data.email,
        name: data.name,
        avatarUrl: data.avatar_url,
        googleId: data.google_id,
        appleId: data.apple_id,
        passwordHash: data.password_hash,
        profileRemoved: Boolean(data.profile_removed_at),
      }
    : null;
}

/**
 * Our id for the user NextAuth just signed in, or null if they have no
 * account. Password and demo sign-ins already looked the account up, so its
 * id is on `user`. For Google, `user.id` is a random id NextAuth made up, so
 * find the account by email.
 */
export async function signedInUserId(
  db: Db,
  user: { id?: string; email?: string | null },
  signIn: { type: string } | null | undefined
): Promise<string | null> {
  if (signIn?.type === "credentials" && user.id) return user.id;
  if (!user.email) return null;
  return (await findAccountByEmail(db, user.email))?.id ?? null;
}

/**
 * Create or update the account for a Google sign-in.
 *
 * On the first Google sign-in for an account created with a password, Google
 * has now proven ownership of the email, but the password was set without
 * verification and may belong to someone who pre-registered this address.
 * Drop it, and end every mobile session and connected app that password
 * could have started, so only the verified owner keeps access.
 *
 * An account already linked to a different Google account (a recycled
 * address, say) is refused rather than handed over.
 */
export async function upsertGoogleAccount(
  db: Db,
  profile: {
    email: string;
    name: string;
    image: string | null;
    googleId: string;
  }
): Promise<void> {
  const email = normalizeEmail(profile.email);
  const existing = await findAccountByEmail(db, email);

  if (!existing) {
    const { error } = await db.from("users").insert({
      email,
      name: presentableName(profile.name) ?? "Reader",
      avatar_url: profile.image,
      google_id: profile.googleId,
    });
    if (error) throw error;
    return;
  }

  if (existing.googleId && existing.googleId !== profile.googleId) {
    throw new UserError(
      "This email is already linked to a different Google account."
    );
  }
  // Apple may already have proved the same thing.
  if (!existing.googleId && !existing.appleId) {
    // Linking comes last: if a step fails, the next sign-in does them all.
    await dropUnverifiedAccess(db, existing.id);
  }

  const name = presentableName(profile.name);
  const { error } = await db
    .from("users")
    .update({
      ...(!existing.profileRemoved && {
        ...(name && { name }),
        avatar_url: profile.image,
      }),
      google_id: profile.googleId,
      email_unverified: false,
    })
    .eq("id", existing.id);
  if (error) throw error;
}

/**
 * Take away a password nobody proved was the email owner's, and the app
 * sessions, website sessions and connected apps it could have started. For
 * the first Google or Apple sign-in to an account.
 */
export async function dropUnverifiedAccess(
  db: Db,
  userId: string
): Promise<void> {
  // Password first, so no sign-in that begins after this can use it. (One
  // whose password is being checked at this very moment still could.)
  const { error } = await db
    .from("users")
    .update({
      password_hash: null,
      sessions_valid_after: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) throw error;
  // An approval still on its way to an app would start a new connection.
  const { error: codesError } = await db
    .from("oauth_authorization_codes")
    .delete()
    .eq("user_id", userId);
  if (codesError) throw codesError;
  await revokeAppAccess(db, userId);
}

/** End all of a user's mobile sessions and connected-app grants. */
async function revokeAppAccess(db: Db, userId: string): Promise<void> {
  const now = new Date().toISOString();
  for (const table of ["mobile_sessions", "oauth_grants"] as const) {
    const { error } = await db
      .from(table)
      .update({ revoked_at: now })
      .eq("user_id", userId)
      .is("revoked_at", null);
    if (error) throw error;
  }
}

/**
 * Delete a user and their personal data, atomically. See the delete_account
 * migration for what goes, what stays without their name, and who takes over
 * their clubs.
 */
export async function deleteAccount(db: Db, userId: string): Promise<void> {
  const attempt = () => db.rpc("delete_account", { p_user_id: userId });
  let { error } = await attempt();
  // It locks the account and every club they're in, so it can collide with,
  // say, an admin approving their join request. Postgres undoes one side.
  if (error?.code === DEADLOCK_DETECTED) ({ error } = await attempt());
  if (error) throw error;
}

/**
 * Shut someone out, atomically: they leave their clubs, their notes go, and
 * the app and connected apps sign out. From then on the database refuses them
 * a club or an app session. Website sign-in still works, so they can delete
 * their account.
 */
export async function suspendAccount(db: Db, userId: string): Promise<void> {
  const attempt = () => db.rpc("suspend_account", { p_user_id: userId });
  let { error } = await attempt();
  if (error?.code === DEADLOCK_DETECTED) ({ error } = await attempt());
  throwIfDbError(error);
}

export async function restoreAccount(db: Db, userId: string): Promise<void> {
  const { error } = await db
    .from("users")
    .update({ suspended_at: null })
    .eq("id", userId);
  if (error) throw error;
}

export async function getSuspendedAccounts(
  db: Db
): Promise<{ id: string; name: string; email: string }[]> {
  const { data, error } = await db
    .from("users")
    .select("id, name, email")
    .not("suspended_at", "is", null)
    .order("suspended_at", { ascending: false });
  if (error) throw error;
  return data;
}
