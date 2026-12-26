import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckIcon } from "lucide-react";
import { loadPageData } from "@/app/_operations/page-data";
import { listReports } from "@/server/operations/moderation";
import { ReportList } from "@/components/moderation/report-list";
import { SuspendedAccounts } from "@/components/moderation/suspended-accounts";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, Section } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Reports" };

/** Super admins only; it doesn't exist for anyone else. */
export default async function ModerationPage() {
  const { reports, suspended } = await loadPageData(
    listReports,
    {},
    { onRefused: () => notFound() }
  );
  return (
    <>
      <PageHeader title="Reports" />
      {reports.length === 0 ? (
        <EmptyState icon={<CheckIcon />} title="No reports waiting" />
      ) : (
        <ReportList reports={reports} />
      )}
      {suspended.length > 0 && (
        <Section title="Suspended accounts" className="mt-8">
          <SuspendedAccounts accounts={suspended} />
        </Section>
      )}
    </>
  );
}
