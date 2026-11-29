import { UserError } from "@readers-choice/core/user-error";
import { DEMO_VISITOR_ID } from "./ids";

export const DEMO_READ_ONLY_MESSAGE =
  "This is a demo, so changes aren't saved. Sign in with your own account to start a club.";

/**
 * Whether this is the shared demo account. It's the only demo account
 * anyone can sign in as (the sample members have no way in), so the id
 * alone decides, on every transport.
 */
export function isDemoVisitor(userId: string | null | undefined): boolean {
  return userId === DEMO_VISITOR_ID;
}

/**
 * The demo is read-only: everyone shares one account, so one visitor's
 * changes would show up for the next. Every write path calls this:
 * mutations in executeOperation, runAction, and OAuth consent.
 */
export function refuseDemoWrites(userId: string): void {
  if (isDemoVisitor(userId)) throw new UserError(DEMO_READ_ONLY_MESSAGE);
}
