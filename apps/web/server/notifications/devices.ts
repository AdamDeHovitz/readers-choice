import "server-only";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from "@readers-choice/core/notifications";
import type { Db } from "../db";
import { throwIfDbError } from "../errors";
import { IDLE_DAYS } from "../mobile-sessions";
import { deleteBatches } from "./batches";

/** Which phones to notify (`push_devices`), and what people turned off. */

export interface PushDevice {
  token: string;
  /** Null if the phone's isn't known. */
  timeZone: string | null;
}

/** Remember the phone an app session is on, and that it's in use now. */
export async function registerDevice(
  db: Db,
  session: { userId: string; sessionId: string },
  { token, timeZone }: PushDevice
): Promise<void> {
  const { error } = await db.rpc("register_push_device", {
    p_session_id: session.sessionId,
    p_user_id: session.userId,
    p_token: token,
    ...(timeZone && { p_time_zone: timeZone }),
  });
  throwIfDbError(error);
}

/** Forget phones that no longer have the app. */
export async function forgetDevices(db: Db, tokens: string[]): Promise<void> {
  const results = await Promise.all(
    deleteBatches(tokens).map((batch) =>
      db.from("push_devices").delete().in("token", batch)
    )
  );
  for (const { error } of results) if (error) throw error;
}

/**
 * The phones of the people something concerns. The database leaves out the
 * person who did it (`actorId`), people who blocked them, people who turned
 * this category off, suspended and demo accounts, and lapsed sessions.
 */
export async function findDevices(
  db: Db,
  {
    userIds,
    category,
    actorId,
  }: { userIds: string[]; category: NotificationCategory; actorId?: string },
  now = new Date()
): Promise<PushDevice[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await db.rpc("push_recipients", {
    p_user_ids: userIds,
    p_category: category,
    p_active_since: new Date(
      now.getTime() - IDLE_DAYS * 86_400_000
    ).toISOString(),
    ...(actorId && { p_actor_id: actorId }),
  });
  if (error) throw error;
  return data.map((row) => ({ token: row.token, timeZone: row.time_zone }));
}

/**
 * Where the people with a phone to notify are now: the time zone of the one
 * they used last, or null if it isn't known. People without one are left out.
 */
export async function getLatestTimeZones(
  db: Db,
  userIds: string[]
): Promise<Map<string, string | null>> {
  if (userIds.length === 0) return new Map();
  const { data, error } = await db.rpc("latest_time_zones", {
    p_user_ids: userIds,
  });
  if (error) throw error;
  return new Map(data.map((row) => [row.user_id, row.time_zone]));
}

export async function getPreferences(
  db: Db,
  userId: string
): Promise<Record<NotificationCategory, boolean>> {
  const { data, error } = await db
    .from("notification_opt_outs")
    .select("category")
    .eq("user_id", userId);
  if (error) throw error;
  const off = new Set(data.map((row) => row.category));
  return Object.fromEntries(
    NOTIFICATION_CATEGORIES.map(({ category }) => [
      category,
      !off.has(category),
    ])
  ) as Record<NotificationCategory, boolean>;
}

export async function setPreference(
  db: Db,
  userId: string,
  category: NotificationCategory,
  enabled: boolean
): Promise<void> {
  const optOuts = db.from("notification_opt_outs");
  const { error } = enabled
    ? await optOuts.delete().eq("user_id", userId).eq("category", category)
    : await optOuts.upsert(
        { user_id: userId, category },
        { ignoreDuplicates: true }
      );
  if (error) throw error;
}
