import "server-only";
import type { Library } from "@readers-choice/core/libraries/overdrive";
import type { Viewer } from "./viewer";

/** The viewer's libraries, in their chosen order. */
export async function getMyLibraries({
  db,
  userId,
}: Viewer): Promise<Library[]> {
  const { data, error } = await db
    .from("user_libraries")
    .select("library_key, name")
    .eq("user_id", userId)
    .order("position");
  if (error) throw error;
  return data.map((row) => ({ key: row.library_key, name: row.name }));
}

export async function setMyLibraries(
  { db, userId }: Viewer,
  libraries: Library[]
): Promise<void> {
  const { error } = await db.rpc("set_user_libraries", {
    p_user_id: userId,
    p_libraries: libraries.map(({ key, name }) => ({ key, name })),
  });
  if (error) throw error;
}
