import { z } from "zod";
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
} from "@readers-choice/core/moderation";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { rowId } from "./schemas";

/** Reporting what breaks the community rules, and what super admins do next. */

const reportTarget = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("club"), bookClubId: rowId }),
  z.object({ kind: z.literal("theme"), themeId: rowId }),
  /** The note on a nomination. Members aren't told who wrote it. */
  z.object({ kind: z.literal("nomination"), bookOptionId: rowId }),
  /** The host's note on a meeting. */
  z.object({ kind: z.literal("meeting"), meetingId: rowId }),
  /** Someone in the club, or asking to join it. */
  z.object({ kind: z.literal("person"), bookClubId: rowId, userId: rowId }),
]);
export type ReportTarget = z.output<typeof reportTarget>;

const reason = z.enum(REPORT_REASONS.map(({ value }) => value));

export const report = defineContract({
  name: "moderation.report",
  kind: "mutation",
  description:
    "Report something that breaks the community rules to the people who run the site.",
  input: z.object({
    target: reportTarget,
    reason,
    details: z
      .string()
      .trim()
      .max(
        REPORT_DETAILS_MAX,
        `Details must be ${REPORT_DETAILS_MAX} characters or less`
      )
      .optional(),
  }),
  output: z.void(),
});

const person = z.object({ id: z.string(), name: z.string() });

const openReport = z.object({
  id: z.string(),
  createdAt: z.string(),
  kind: z.enum(["club", "theme", "nomination", "meeting", "person"]),
  /** The text as it was when it was reported. */
  content: z.string(),
  reason,
  details: z.string().nullable(),
  reporter: person.nullable(),
  /** Who wrote it, if they still have an account. */
  reportedUser: person
    .extend({ avatarUrl: z.string().nullable(), isSuspended: z.boolean() })
    .nullable(),
  club: person.nullable(),
});
export type OpenReport = z.output<typeof openReport>;

export const listReports = defineContract({
  name: "moderation.reports",
  kind: "query",
  description:
    "List the reports waiting for an answer, and suspended accounts (super admins only).",
  input: z.object({}),
  output: z.object({
    reports: z.array(openReport),
    /** With the email, since the name may have been removed. */
    suspended: z.array(person.extend({ email: z.string() })),
  }),
  cacheKey: () => keys.reports(),
});

export const resolveReport = defineContract({
  name: "moderation.resolve",
  kind: "mutation",
  description:
    "Answer a report: dismiss it, or remove what it's about (super admins only).",
  input: z.object({
    reportId: rowId,
    resolution: z.enum(["dismissed", "removed"]),
  }),
  output: z.void(),
});

export const blockPerson = defineContract({
  name: "moderation.block",
  kind: "mutation",
  description:
    "Stop seeing what someone in the club, or asking to join it, writes. They aren't told.",
  input: z.object({ bookClubId: rowId, userId: rowId }),
  output: z.void(),
});

export const unblockPerson = defineContract({
  name: "moderation.unblock",
  kind: "mutation",
  description: "See what someone writes again.",
  input: z.object({ userId: rowId }),
  output: z.void(),
});

export type BlockedPerson = z.output<typeof person>;

export const listBlockedPeople = defineContract({
  name: "moderation.blocked",
  kind: "query",
  description: "List the people the user blocked, most recent first.",
  input: z.object({}),
  output: z.object({ people: z.array(person) }),
  cacheKey: () => keys.blockedPeople(),
});

export const suspendAccount = defineContract({
  name: "moderation.suspend",
  kind: "mutation",
  description:
    "Shut someone out: they leave their clubs, are signed out of the app, and can't join or create a club (super admins only).",
  input: z.object({ userId: rowId }),
  output: z.void(),
});

export const restoreAccount = defineContract({
  name: "moderation.restore",
  kind: "mutation",
  description:
    "End a suspension. It doesn't put them back in their clubs (super admins only).",
  input: z.object({ userId: rowId }),
  output: z.void(),
});
