import "server-only";
import type { Operation } from "../operation";
import * as account from "./account";
import * as books from "./books";
import * as calendar from "./calendar";
import * as clubs from "./clubs";
import * as connectedApps from "./connected-apps";
import * as invites from "./invites";
import * as libraries from "./libraries";
import * as meetings from "./meetings";
import * as moderation from "./moderation";
import * as notifications from "./notifications";
import * as rankings from "./rankings";
import * as themes from "./themes";
import * as yearReview from "./year-review";

/**
 * Every implemented operation, by domain, mirroring `contracts` in
 * contract/index.ts (a test keeps the two in step). Transports (server
 * actions, the HTTP API and the MCP server, app/_operations/) dispatch
 * through here.
 */
export const operations = {
  account,
  books,
  calendar,
  clubs,
  connectedApps,
  invites,
  libraries,
  meetings,
  moderation,
  notifications,
  rankings,
  themes,
  yearReview,
};

/**
 * What the MCP server doesn't offer as tools:
 * - account: deleting it is irreversible, and only the person may decide.
 * - connectedApps: an app connected over OAuth must not see or revoke
 *   connections, its own included.
 * - calendar: a feed's token is a password for the club's schedule, and
 *   resetting it breaks the calendars that use it.
 * - moderation: a person decides what to report, and what to remove.
 * - notifications: they're for the phone the mobile app is on.
 * - clubs.delete, meetings.delete and meetings.finalize: irreversible, and
 *   the AI driving them reads text any club member wrote (theme names,
 *   descriptions), which could tell it to.
 * - clubs.members: it has every member's email address, which they shared
 *   with their club, not with whichever AI apps its members connect.
 * - books.candidates: half of books.search, for the app to show sooner.
 */
const NOT_FOR_MCP = new Set<keyof typeof operations>([
  "account",
  "calendar",
  "connectedApps",
  "moderation",
  "notifications",
]);
const OPERATIONS_NOT_FOR_MCP = new Set([
  "books.candidates",
  "clubs.delete",
  "clubs.members",
  "meetings.delete",
  "meetings.finalize",
]);

const all = (domains: (keyof typeof operations)[]) =>
  domains.flatMap((domain) => Object.values(operations[domain]) as Operation[]);

const byName = new Map<string, Operation>(
  all(Object.keys(operations) as (keyof typeof operations)[]).map((op) => [
    op.contract.name,
    op,
  ])
);

/** Look up an operation by its contract name, e.g. "themes.suggest". */
export function findOperation(name: string): Operation | undefined {
  return byName.get(name);
}

/** The operations the MCP server offers as tools, in a stable order. */
export const mcpOperations: readonly Operation[] = all(
  (Object.keys(operations) as (keyof typeof operations)[]).filter(
    (domain) => !NOT_FOR_MCP.has(domain)
  )
)
  .filter((op) => !OPERATIONS_NOT_FOR_MCP.has(op.contract.name))
  .sort((a, b) => a.contract.name.localeCompare(b.contract.name));
