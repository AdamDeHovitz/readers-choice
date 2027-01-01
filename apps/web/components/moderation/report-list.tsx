"use client";

import Image from "next/image";
import type { OpenReport } from "@readers-choice/contract/moderation";
import { REPORT_REASONS } from "@readers-choice/core/moderation";
import { resolveReport, suspendAccount } from "@/app/actions/moderation";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LocalDate } from "@/components/ui/local-date";

const KINDS: Record<OpenReport["kind"], string> = {
  club: "Club name or description",
  theme: "Theme",
  nomination: "Nomination note",
  meeting: "Host's note on a meeting",
  person: "Person",
};

const REASONS = new Map<string, string>(
  REPORT_REASONS.map(({ value, label }) => [value, label])
);

/** What removing does, which for a person is more than the text. */
function removal({ kind }: OpenReport) {
  return kind === "person"
    ? {
        label: "Reset name and picture",
        question:
          'Call them "Reader" in every club, and remove their picture and join requests\' notes?',
      }
    : { label: "Remove the text", question: "Remove this text for everyone?" };
}

/** Reports waiting for a super admin, oldest first. */
export function ReportList({ reports }: { reports: OpenReport[] }) {
  const resolve = useAction(resolveReport);
  const suspend = useAction(suspendAccount);
  const busy = resolve.pending || suspend.pending;
  const error = resolve.error ?? suspend.error;

  // Suspend first: removing closes the report, and this button with it.
  async function removeAndSuspend(report: OpenReport) {
    if (!report.reportedUser) return;
    const { success } = await suspend.run({ userId: report.reportedUser.id });
    if (success) {
      await resolve.run({ reportId: report.id, resolution: "removed" });
    }
  }
  return (
    <div className="space-y-3">
      {error && <Alert variant="destructive">{error}</Alert>}
      <ul className="space-y-3">
        {reports.map((report) => (
          <li
            key={report.id}
            className="bg-card border-border space-y-3 rounded-2xl border p-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{REASONS.get(report.reason)}</Badge>
              <h2 className="font-bold">{KINDS[report.kind]}</h2>
            </div>
            {report.kind === "person" && report.reportedUser?.avatarUrl && (
              <Image
                src={report.reportedUser.avatarUrl}
                alt="Their picture"
                width={64}
                height={64}
                className="size-16 rounded-full"
              />
            )}
            <blockquote className="border-sage-600/40 border-l-2 pl-3 break-words whitespace-pre-wrap">
              {report.content}
            </blockquote>
            {report.details && (
              <p className="text-sm break-words whitespace-pre-wrap">
                <span className="font-bold">They added:</span> {report.details}
              </p>
            )}
            <p className="text-subtle-foreground text-xs">
              {report.club ? `In ${report.club.name}` : "Club deleted"}
              {report.reportedUser && ` · by ${report.reportedUser.name}`}
              {` · reported by ${report.reporter?.name ?? "someone who left"} on `}
              <LocalDate iso={report.createdAt} format="date" />
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy}
                className="bg-red-600 text-white hover:bg-red-700"
                onClick={() => {
                  if (!confirm(removal(report).question)) return;
                  void resolve.run({
                    reportId: report.id,
                    resolution: "removed",
                  });
                }}
              >
                {removal(report).label}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void resolve.run({
                    reportId: report.id,
                    resolution: "dismissed",
                  })
                }
              >
                Dismiss
              </Button>
              {report.reportedUser && !report.reportedUser.isSuspended && (
                <SuspendButton
                  name={report.reportedUser.name}
                  disabled={busy}
                  onSuspend={() => void removeAndSuspend(report)}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SuspendButton({
  name,
  disabled,
  onSuspend,
}: {
  name: string;
  disabled: boolean;
  onSuspend: () => void;
}) {
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled}
      className="border-red-300 text-red-700 hover:border-red-400 hover:bg-red-50 hover:text-red-800"
      onClick={() => {
        const sure = confirm(
          `Suspend ${name}?\n\nThis also removes what was reported. They leave every club and can't join or create one. Their notes are erased, clubs where they're the only member are deleted, and invite links to their clubs stop working. Restoring them later undoes none of that.`
        );
        if (sure) onSuspend();
      }}
    >
      Remove and suspend account
    </Button>
  );
}
