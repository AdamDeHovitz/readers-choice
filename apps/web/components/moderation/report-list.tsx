"use client";

import Image from "next/image";
import type { OpenReport } from "@readers-choice/contract/moderation";
import { REPORT_REASONS } from "@readers-choice/core/moderation";
import { resolveReport } from "@/app/actions/moderation";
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
  return (
    <div className="space-y-3">
      {resolve.error && <Alert variant="destructive">{resolve.error}</Alert>}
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
            <p className="text-dark-500 text-xs">
              {report.club ? `In ${report.club.name}` : "Club deleted"}
              {report.reportedUser && ` · by ${report.reportedUser.name}`}
              {` · reported by ${report.reporter?.name ?? "someone who left"} on `}
              <LocalDate iso={report.createdAt} format="date" />
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={resolve.pending}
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
                disabled={resolve.pending}
                onClick={() =>
                  void resolve.run({
                    reportId: report.id,
                    resolution: "dismissed",
                  })
                }
              >
                Dismiss
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
