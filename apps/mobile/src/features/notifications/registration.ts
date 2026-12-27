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
  /** Counts sign-outs, to tell work for an earlier account from this one's. */
  let session = 0;
  /** Fetched once per sign-in: getting it asks Apple and Expo. */
  let pushToken: string | null = null;
  let running: { session: number; done: Promise<void> } | null = null;
  let stopping: Promise<void> = Promise.resolve();

  sessions.subscribe(() => {
    if (sessions.getState().status !== "signedOut") return;
    session++;
    pushToken = null;
    // The server may be out of reach, and this phone could be lent to someone.
    stopping = push.stopPushes().catch((error: unknown) => {
      console.warn("Couldn't stop notifications:", error);
    });
  });

  async function register(forSession: number) {
    // Or it could undo what this sets up.
    await stopping;
    if ((await push.getPermission()) !== "granted") return;
    const token = pushToken ?? (await push.getPushToken());
    if (session !== forSession) return;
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
      if (running?.session === session) return running.done;
      const current: NonNullable<typeof running> = {
        session,
        // One for an earlier account may still be going: let it finish first.
        done: (running?.done ?? Promise.resolve())
          .then(() => register(current.session))
          .catch((error: unknown) => {
            console.warn("Couldn't register for notifications:", error);
          })
          .finally(() => {
            if (running === current) running = null;
          }),
      };
      running = current;
      return current.done;
    },
  };
}
