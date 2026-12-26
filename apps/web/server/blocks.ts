import "server-only";
import { cache } from "react";
import type { BlockedPerson } from "@readers-choice/contract/moderation";
import type { Db } from "./db";
import type { Viewer } from "./viewer";

/**
 * People the viewer blocked. The viewer stops seeing what they write; they
 * aren't told, and keep their votes and membership.
 *
 * Every read that shows members' writing drops what these people wrote. Ask
 * for this alongside the read, so it doesn't cost a trip of its own. Cached
 * per request.
 */
export const getBlockedIds = cache(async function getBlockedIds({
  db,
  userId,
}: Pick<Viewer, "db" | "userId">): Promise<ReadonlySet<string>> {
  const { data, error } = await db
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", userId);
  if (error) throw error;
  return new Set(data.map((row) => row.blocked_id));
});

export async function getBlockedPeople({
  db,
  userId,
}: Viewer): Promise<BlockedPerson[]> {
  const { data, error } = await db
    .from("user_blocks")
    .select("users!user_blocks_blocked_id_fkey (id, name)")
    .eq("blocker_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => row.users);
}

export async function blockPerson(
  db: Db,
  blockerId: string,
  blockedId: string
): Promise<void> {
  const { error } = await db
    .from("user_blocks")
    .upsert(
      { blocker_id: blockerId, blocked_id: blockedId },
      { ignoreDuplicates: true }
    );
  if (error) throw error;
}

export async function unblockPerson(
  db: Db,
  blockerId: string,
  blockedId: string
): Promise<void> {
  const { error } = await db
    .from("user_blocks")
    .delete()
    .eq("blocker_id", blockerId)
    .eq("blocked_id", blockedId);
  if (error) throw error;
}
