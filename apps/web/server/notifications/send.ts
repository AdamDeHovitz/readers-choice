import "server-only";
import { NOTIFICATION_KINDS } from "@readers-choice/core/notifications";
import type { Db } from "../db";
import { findDevices, forgetDevices } from "./devices";
import type { Notification } from "./events";
import { sendPushMessages } from "./expo-push";
import { saveTickets } from "./receipts";

/**
 * Send a notification to every phone of the people it concerns, except those
 * `findDevices` leaves out. `actorId` is whoever caused it, if anyone did.
 */
export async function sendNotification(
  db: Db,
  { kind, userIds, title, body, data }: Notification,
  actorId?: string
): Promise<void> {
  const devices = await findDevices(db, {
    userIds,
    category: NOTIFICATION_KINDS[kind],
    actorId,
  });
  if (devices.length === 0) return;
  const { deadTokens, tickets } = await sendPushMessages(
    devices.map(({ token, timeZone }) => ({
      to: token,
      title,
      body: body(timeZone),
      data,
    }))
  );
  await Promise.all([forgetDevices(db, deadTokens), saveTickets(db, tickets)]);
}
