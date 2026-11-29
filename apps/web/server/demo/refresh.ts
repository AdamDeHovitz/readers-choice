import "server-only";
import type { Db } from "../db";
import { buildDemoClub } from "./build";
import { demoCatalog } from "./catalog";

/** Rebuild the demo club for today, in one transaction. */
export async function refreshDemoClub(
  db: Db,
  now: Date = new Date()
): Promise<void> {
  const { error } = await db.rpc("replace_demo_club", {
    p_data: buildDemoClub(demoCatalog, now),
  });
  if (error) throw error;
}

/** The demo visitor's account, once the club has been built. */
export async function findDemoVisitor(db: Db, visitorId: string) {
  const { data, error } = await db
    .from("users")
    .select("id, email, name")
    .eq("id", visitorId)
    .eq("is_demo", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}
