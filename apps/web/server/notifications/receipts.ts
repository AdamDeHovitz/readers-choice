import "server-only";
import type { Db } from "../db";
import { forgetDevices } from "./devices";
import {
  fetchReceipts,
  RECEIPTS_PER_REQUEST,
  type PushTicket,
} from "./expo-push";

/** Expo says to wait this long before asking, and forgets after a day. */
const READY_AFTER_MS = 15 * 60_000;
const GONE_AFTER_MS = 24 * 60 * 60_000;
/** Ids go in the URL of a delete, which has a length limit. */
const DELETE_BATCH = 100;

/** Remember messages to ask Expo about later. */
export async function saveTickets(
  db: Db,
  tickets: PushTicket[]
): Promise<void> {
  if (tickets.length === 0) return;
  const { error } = await db.from("push_receipts").insert(tickets);
  if (error) throw error;
}

/** Ask what became of earlier messages, and forget phones without the app. */
export async function checkReceipts(db: Db, now = new Date()): Promise<void> {
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const { data: tickets, error } = await db
    .from("push_receipts")
    .select("id, token")
    .lt("sent_at", ago(READY_AFTER_MS))
    .order("sent_at")
    .limit(RECEIPTS_PER_REQUEST);
  if (error) throw error;
  if (tickets.length === 0) return;

  const { answered, deadTokens } = await fetchReceipts(tickets);
  await forgetDevices(db, deadTokens);

  const receipts = () => db.from("push_receipts").delete();
  const deletes = [receipts().lt("sent_at", ago(GONE_AFTER_MS))];
  for (let i = 0; i < answered.length; i += DELETE_BATCH) {
    deletes.push(receipts().in("id", answered.slice(i, i + DELETE_BATCH)));
  }
  for (const result of await Promise.all(deletes)) {
    if (result.error) throw result.error;
  }
}
