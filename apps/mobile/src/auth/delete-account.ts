import { deleteAccount as contract } from "@readers-choice/contract/account";
import type { ActionResult } from "@readers-choice/contract/result";
import type { SessionManager } from "./session";

/**
 * Delete the signed-in person's account, then sign this device out. If the
 * answer is lost, the account may be gone with the device still signed in:
 * trying again succeeds, and the next token refresh signs it out anyway.
 */
export async function deleteAccount(
  sessions: SessionManager
): Promise<ActionResult> {
  const result = await sessions.call(contract, {});
  if (result.success) await sessions.signOut();
  return result;
}
