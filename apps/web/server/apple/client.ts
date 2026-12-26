import "server-only";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { z } from "zod";
import { APPLE_APP_ID, APPLE_TEAM_ID } from "./ids";

/**
 * Talks to Apple's sign-in servers, for the app's sign-in and for ending the
 * link when an account is deleted. The website's sign-in goes through NextAuth
 * (auth.ts), which needs only the client secret from here.
 *
 * Needs APPLE_KEY_ID and APPLE_PRIVATE_KEY, the "Sign in with Apple" key from
 * the Apple developer site. Without them Apple sign-in is off everywhere.
 */

const ISSUER = "https://appleid.apple.com";
const KEYS = new URL(`${ISSUER}/auth/keys`);
const TIMEOUT_MS = 10_000;

/** Apple allows up to six months. */
const SECRET_SECONDS = 150 * 24 * 60 * 60;

let remoteKeys: JWTVerifyGetKey | undefined;

function signingKey(): { keyId: string; key: KeyObject } | null {
  const keyId = process.env.APPLE_KEY_ID?.trim();
  // Env editors often turn the file's line breaks into a literal \n.
  const pem = process.env.APPLE_PRIVATE_KEY?.replaceAll("\\n", "\n").trim();
  if (!keyId || !pem) return null;
  try {
    const key = createPrivateKey(pem);
    // Another kind of key would fail later, while signing.
    if (key.asymmetricKeyDetails?.namedCurve !== "prime256v1") {
      throw new Error("Not a P-256 key");
    }
    return { keyId, key };
  } catch {
    // Never log the cause: it could quote the key. Every page loads auth.ts,
    // so a bad key turns Apple sign-in off rather than breaking the site.
    console.error("APPLE_PRIVATE_KEY is not a valid private key");
    return null;
  }
}

const encode = (part: object) =>
  Buffer.from(JSON.stringify(part)).toString("base64url");

/**
 * The signed token Apple takes as our client secret, or null when Apple
 * sign-in isn't set up. Synchronous, because auth.ts needs it at startup.
 */
export function appleClientSecret(
  clientId: string,
  now = Date.now()
): string | null {
  const signing = signingKey();
  if (!signing) return null;
  const issuedAt = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: "ES256", kid: signing.keyId })}.${encode({
    iss: APPLE_TEAM_ID,
    iat: issuedAt,
    exp: issuedAt + SECRET_SECONDS,
    aud: ISSUER,
    sub: clientId,
  })}`;
  const signature = sign("sha256", Buffer.from(unsigned), {
    key: signing.key,
    dsaEncoding: "ieee-p1363",
  });
  return `${unsigned}.${signature.toString("base64url")}`;
}

function post(path: string, clientId: string, fields: Record<string, string>) {
  const secret = appleClientSecret(clientId);
  if (!secret) throw new Error("Apple sign-in is not set up");
  return fetch(`${ISSUER}${path}`, {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: secret,
      ...fields,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export interface AppleIdentity {
  appleId: string;
  /** Verified by Apple. May be a private relay address. */
  email: string | null;
  refreshToken: string;
}

/** Apple sends the flag as a boolean or as a string. */
export const isVerified = (flag: unknown) => flag === true || flag === "true";

/**
 * The name in the website's sign-in, or null. NextAuth adds what Apple posted
 * as `user`, untyped; it comes through the browser, so trust nothing in it.
 */
export function appleProfileName(profile: object): string | null {
  const parsed = postedUser.safeParse(profile);
  if (!parsed.success) return null;
  const { firstName, lastName } = parsed.data.user.name;
  return (
    [firstName, lastName].filter(Boolean).join(" ").trim().slice(0, 100) || null
  );
}

const postedUser = z.object({
  user: z.object({
    name: z.object({
      firstName: z.string().nullish(),
      lastName: z.string().nullish(),
    }),
  }),
});

/**
 * Trade the one-time code from the app's Apple sign-in for who the person is.
 * Null if Apple refuses the code. A code works once and only for our app, so
 * a stolen or replayed one is useless. `keys` is injectable for tests.
 */
export async function redeemAppCode(
  code: string,
  keys: JWTVerifyGetKey = (remoteKeys ??= createRemoteJWKSet(KEYS))
): Promise<AppleIdentity | null> {
  const response = await post("/auth/token", APPLE_APP_ID, {
    grant_type: "authorization_code",
    code,
  });
  const body: Record<string, unknown> = await response.json();
  if (!response.ok) {
    if (body.error === "invalid_grant") return null;
    throw new Error(`Apple refused the code exchange: ${String(body.error)}`);
  }
  if (typeof body.id_token !== "string") throw new Error("No Apple ID token");
  if (typeof body.refresh_token !== "string") {
    throw new Error("No Apple refresh token");
  }
  const { payload } = await jwtVerify(body.id_token, keys, {
    issuer: ISSUER,
    audience: APPLE_APP_ID,
    algorithms: ["RS256"],
    requiredClaims: ["sub"],
  });
  return {
    appleId: payload.sub!,
    email:
      typeof payload.email === "string" && isVerified(payload.email_verified)
        ? payload.email
        : null,
    refreshToken: body.refresh_token,
  };
}

/** End a person's link with our app. Succeeds if it had already ended. */
export async function revokeAppleToken(
  clientId: string,
  refreshToken: string
): Promise<void> {
  const response = await post("/auth/revoke", clientId, {
    token: refreshToken,
    token_type_hint: "refresh_token",
  });
  if (!response.ok) {
    throw new Error(`Apple refused to revoke a token (${response.status})`);
  }
}
