import { inviteCodeFrom } from "@readers-choice/core/invite-code";

/**
 * The invite link that opened the app, kept until its join screen shows.
 * Someone signed out sees the sign-in screen first, and would otherwise lose
 * it. In memory only: opening the link again brings it back.
 */
let code: string | null = null;
const listeners = new Set<() => void>();

function set(next: string | null) {
  if (next === code) return;
  code = next;
  for (const listener of listeners) listener();
}

export const pendingInvite = {
  get: () => code,
  remember: (next: string) => set(next),
  clear: () => set(null),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/**
 * Where a link that opened the app should lead. An invite is remembered on
 * the way to its join screen; any other link is left alone.
 */
export function routeForLink(link: string): string {
  const invite = inviteCodeFrom(link);
  if (!invite) return link;
  pendingInvite.remember(invite);
  return `/join/${invite}`;
}
