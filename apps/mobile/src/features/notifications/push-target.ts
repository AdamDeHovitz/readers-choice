import { keys, type InvalidationKey } from "@readers-choice/contract/keys";
import { pushData } from "@readers-choice/contract/push-data";

/** The screen a notification is about, and the cached data it makes stale. */
export interface PushTarget {
  screen:
    | { pathname: "/meetings/[id]"; params: { id: string } }
    | { pathname: "/clubs/[id]/members"; params: { id: string } }
    | { pathname: "/clubs/[id]"; params: { id: string } };
  stale: InvalidationKey[];
}

/** Read a notification's data. A kind newer than this app opens its
 * meeting, or else its club. */
export function pushTarget(data: unknown): PushTarget | null {
  const parsed = pushData.safeParse(data);
  if (!parsed.success) return null;
  const { kind, bookClubId, meetingId } = parsed.data;
  // Being let in changes which clubs the reader has, and what Browse says.
  const stale = [keys.club(bookClubId), keys.myClubs(), keys.clubDirectory()];
  if (meetingId) {
    return {
      screen: { pathname: "/meetings/[id]", params: { id: meetingId } },
      stale: [...stale, keys.meeting(meetingId)],
    };
  }
  return {
    screen: {
      pathname:
        kind === "joinRequested" ? "/clubs/[id]/members" : "/clubs/[id]",
      params: { id: bookClubId },
    },
    stale,
  };
}
