import { routeForLink } from "@/features/invites/pending-invite";

/**
 * Expo Router calls this with every link that opens the app: invite links
 * from the website (`associatedDomains` in app.config.ts) and readerschoice://.
 */
export function redirectSystemPath({ path }: { path: string }): string {
  return routeForLink(path);
}
