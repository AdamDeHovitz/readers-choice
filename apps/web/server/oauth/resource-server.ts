import "server-only";
import { parseScope, type OAuthScope } from "@readers-choice/core/oauth";
import { createAdminClient } from "../db";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";
import type { Viewer } from "../viewer";
import { verifyAccessToken } from "./access-tokens";
import type { OAuthUrls } from "./config";
import { findLiveGrant } from "./grants";

/**
 * Requests one connection may make: one a second, with room for bursts. Per
 * connection, not per address, because the users of a hosted AI app share its
 * addresses.
 */
export const MCP_LIMIT: RateLimitRule = {
  scope: "mcp:grant",
  limit: 300,
  windowSeconds: 5 * 60,
};

/** Who an MCP request acts for, once its access token checks out. */
export interface McpCaller {
  viewer: Viewer;
  clientId: string;
  scopes: OAuthScope[];
  expiresAt: number;
  /** The connection is over MCP_LIMIT: refuse the request. */
  rateLimited: boolean;
}

/**
 * Check an MCP access token: signature, issuer, audience (this deployment's
 * MCP URL) and expiry, then that its grant is still live, so revoking a
 * connection in Settings takes effect on the next request. Null when any
 * check fails.
 */
export async function authenticateMcpToken(
  token: string,
  urls: OAuthUrls,
  now = new Date()
): Promise<McpCaller | null> {
  const claims = await verifyAccessToken(token, urls);
  if (!claims) return null;
  const db = createAdminClient();
  // Only a token we signed gets this far, so nobody else can use up the limit.
  const [live, allowed] = await Promise.all([
    findLiveGrant(db, claims, now),
    consumeRateLimit(db, MCP_LIMIT, claims.grantId),
  ]);
  if (!live || live.grant.resource !== urls.resource) return null;

  // The token may carry less than the grant (a narrowed refresh), never more.
  const granted = parseScope(live.grant.scope);
  const scopes = parseScope(claims.scope).filter((s) => granted.includes(s));
  return {
    viewer: { userId: claims.userId, name: live.userName, db },
    clientId: claims.clientId,
    scopes,
    expiresAt: claims.expiresAt,
    rateLimited: !allowed,
  };
}
