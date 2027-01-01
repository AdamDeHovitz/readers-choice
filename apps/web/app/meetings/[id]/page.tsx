import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookOpenIcon } from "lucide-react";
import { MeetingHeader } from "@/components/meetings/meeting-header";
import {
  FinalizedSection,
  ResultsSection,
  VotingSection,
} from "@/components/meetings/meeting-options";
import { NominationForm } from "@/components/nominations/nomination-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";
import {
  getMeetingPhase,
  noNominationsNote,
} from "@readers-choice/core/meeting-schedule";
import { loadPageData } from "@/app/_operations/page-data";
import { getMyLibraries } from "@/server/libraries";
import { getMeetingDetails } from "@/server/meetings";
import { getViewer } from "@/server/viewer";
import { getMeeting } from "@/server/operations/meetings";
import { calculateMeetingResults } from "@/server/voting";

interface MeetingPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: MeetingPageProps): Promise<Metadata> {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  // Cached for the request, so it costs no query of its own. It's null for
  // anyone who can't see the meeting.
  const meeting = viewer && (await getMeetingDetails(viewer, id));
  return { title: meeting?.theme?.name ?? "Meeting" };
}

export default async function MeetingPage({ params }: MeetingPageProps) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  if (!viewer) {
    redirect("/login");
  }

  // Only shown while voting is open, but started now so the ballot needn't
  // wait. A failure matters only if they're shown, where they're awaited.
  const myLibraries = getMyLibraries(viewer);
  myLibraries.catch(() => {});

  const meeting = await loadPageData(
    getMeeting,
    { meetingId: id },
    { onRefused: () => redirect("/dashboard") }
  );

  // Same deadline rules the server actions enforce.
  const phase = getMeetingPhase(meeting);
  const hasNominations = meeting.nominations.length > 0;
  const closedEmpty =
    !hasNominations &&
    (phase === "voting" || phase === "awaiting_finalization");

  // Once voting closes, show results until an admin finalizes.
  const results =
    phase === "awaiting_finalization" && hasNominations
      ? await calculateMeetingResults(viewer.db, id, viewer.userId)
      : null;

  return (
    <div className="space-y-8">
      <MeetingHeader meeting={meeting} phase={phase} />

      {phase === "nominating" && (
        <Section
          title="Nominate a book"
          description="Search for a book and optionally add a note about why you picked it."
        >
          <NominationForm
            meetingId={meeting.id}
            existingNominations={meeting.nominations}
          />
        </Section>
      )}
      {phase === "voting" && hasNominations && (
        <VotingSection meeting={meeting} libraries={myLibraries} />
      )}
      {closedEmpty && (
        <EmptyState
          icon={<BookOpenIcon />}
          {...noNominationsNote(meeting.canManage)}
        />
      )}
      {results && <ResultsSection meeting={meeting} results={results} />}
      {phase === "finalized" && <FinalizedSection meeting={meeting} />}
    </div>
  );
}
