/** The link that admits whoever opens it. `origin` has no trailing slash. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}/join/${code}`;
}

/** The code in an invite link or its path, or null if it isn't one. */
export function inviteCodeFrom(link: string): string | null {
  const code = /(?:^|\/)join\/([^/?#]+)/.exec(link)?.[1];
  return isWellFormedInviteCode(code) ? code : null;
}

/**
 * Cheap shape check before hitting the database. Accepts both new codes
 * (server/invite-code.ts) and the older 8-character lowercase alphanumeric
 * codes.
 */
export function isWellFormedInviteCode(code: unknown): code is string {
  return typeof code === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(code);
}
