import "server-only";
import { after } from "next/server";
import type { Viewer } from "../viewer";
import { describeEvent, type NotificationEvent } from "./events";
import { sendNotification } from "./send";

export type { NotificationEvent } from "./events";

/**
 * Tell people's phones what the viewer just did, once the response has gone
 * out. Failures are logged: they never reach the viewer or undo their change.
 */
export function notifyAfterResponse(
  { db, userId }: Pick<Viewer, "db" | "userId">,
  events: NotificationEvent[]
): void {
  after(async () => {
    for (const event of events) {
      try {
        const notification = await describeEvent(db, userId, event);
        if (notification) await sendNotification(db, notification, userId);
      } catch (error) {
        console.error(`Notifying about ${event.kind} failed:`, error);
      }
    }
  });
}
