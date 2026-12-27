import "server-only";
import type { Db } from "../db";
import { deleteBatches } from "./batches";
import { forgetDevices } from "./devices";
import {
  fetchReceipts,
  RECEIPTS_PER_REQUEST,
  type PushTicket,
} from "./expo-push";

/** Expo says to wait this long before asking, and forgets after a day. */
const READY_AFTER_MS = 15 * 60_000;
const GONE_AFTER_MS = 24 * 60 * 60_000;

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
  // First, or they'd pile up for as long as Expo refuses the rest.
  const expired = await db
    .from("push_receipts")
    .delete()
    .lt("sent_at", ago(GONE_AFTER_MS));
  if (expired.error) throw expired.error;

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

  const results = await Promise.all(
    deleteBatches(answered).map((batch) =>
      db.from("push_receipts").delete().in("id", batch)
    )
  );
  for (const result of results) if (result.error) throw result.error;
}
