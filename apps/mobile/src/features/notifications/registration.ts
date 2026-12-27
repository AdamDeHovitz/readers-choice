import { registerPushDevice } from "@readers-choice/contract/notifications";
import type { SessionManager } from "@/auth/session";
import type { PermissionState } from "./push.types";

interface Push {
  getPermission(): Promise<PermissionState>;
  getPushToken(): Promise<string>;
  stopPushes(): Promise<void>;
}

/**
 * Tells the server which phone this session is on. The server forgets it when
 * the session ends, so each sign-in registers again.
 */
export function createPushRegistration(
  sessions: Pick<SessionManager, "call" | "getState" | "subscribe">,
  push: Push,
  timeZone: () => string | undefined
) {
  /** Fetched once per sign-in: getting it asks Apple and Expo. */
  let pushToken: string | null = null;
  let running: Promise<void> | null = null;

  sessions.subscribe(() => {
    if (sessions.getState().status !== "signedOut") return;
    pushToken = null;
    // The server may be out of reach, and this phone could be lent to someone.
    push.stopPushes().catch((error: unknown) => {
      console.warn("Couldn't stop notifications:", error);
    });
  });

  async function register() {
    if ((await push.getPermission()) !== "granted") return;
    const token = pushToken ?? (await push.getPushToken());
    if (sessions.getState().status !== "signedIn") return;
    pushToken = token;
    const result = await sessions.call(registerPushDevice, {
      pushToken: token,
      timeZone: timeZone() ?? null,
    });
    if (!result.success) throw new Error(result.error);
  }

  return {
    /**
     * Register, if the reader allows notifications. Call it whenever the app
     * opens: that keeps the time zone right and says which phone they use. A
     * failure, like being offline, is only logged; the next call tries again.
     */
    sync(): Promise<void> {
      running ??= register()
        .catch((error: unknown) => {
          console.warn("Couldn't register for notifications:", error);
        })
        .finally(() => {
          running = null;
        });
      return running;
    },
  };
}
